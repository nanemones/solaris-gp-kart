// Solaris GP: Overdrive — Procedural Offline PBR CanvasTexture Generator
// Zero external assets or network requests; every texture is synthesized on offscreen Canvas.

const THREE = window.THREE;

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, clamp = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb && THREE.SRGBColorSpace) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// Seeded deterministic PRNG for crisp reproducible surface grain
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRoadTexture(biomeId) {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = mulberry32(101 + biomeId * 37);

  const themes = [
    // 0: Sunset Marina Viaduct — warm sun-baked coastal asphalt
    {
      base: '#2e3340',
      centerTint: '#252a36',
      edgeLine: '#fff3d6',
      centerDash: '#ffd25a',
      wear: 'rgba(18, 20, 28, 0.28)',
      speckLight: 'rgba(255, 240, 220, 0.08)',
      speckDark: 'rgba(10, 12, 18, 0.14)',
      neonStrip: null,
    },
    // 1: Neon Rain Expressway — slick midnight wet carbon asphalt with cyan/magenta edge rails
    {
      base: '#151926',
      centerTint: '#111522',
      edgeLine: '#00f2ff',
      centerDash: '#ff3dc8',
      wear: 'rgba(100, 210, 255, 0.08)',
      speckLight: 'rgba(140, 230, 255, 0.10)',
      speckDark: 'rgba(5, 7, 14, 0.24)',
      neonStrip: ['#00f2ff', '#ff3dc8'],
    },
    // 2: Alpine Aurora Pass — cold slate tarmac with frost shoulders
    {
      base: '#2b3344',
      centerTint: '#232a3a',
      edgeLine: '#c8f4ff',
      centerDash: '#72ffd6',
      wear: 'rgba(200, 238, 255, 0.14)',
      speckLight: 'rgba(220, 248, 255, 0.12)',
      speckDark: 'rgba(12, 16, 26, 0.15)',
      neonStrip: ['#72ffd6', '#88d4ff'],
    },
    // 3: Caldera Magma Run — dark volcanic basalt tarmac with ember edge glow
    {
      base: '#231e21',
      centerTint: '#1b171a',
      edgeLine: '#ff7b29',
      centerDash: '#ffb84d',
      wear: 'rgba(255, 110, 30, 0.08)',
      speckLight: 'rgba(255, 190, 130, 0.09)',
      speckDark: 'rgba(8, 6, 8, 0.25)',
      neonStrip: ['#ff6a1a', '#ffaa2b'],
    },
  ];

  const t = themes[biomeId % themes.length];

  // Horizontal gradient across road width
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, t.base);
  grad.addColorStop(0.22, t.centerTint);
  grad.addColorStop(0.5, t.base);
  grad.addColorStop(0.78, t.centerTint);
  grad.addColorStop(1, t.base);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle tire-wear racing groove tracks
  ctx.fillStyle = t.wear;
  ctx.fillRect(102, 0, 48, 512);
  ctx.fillRect(184, 0, 44, 512);
  ctx.fillRect(284, 0, 44, 512);
  ctx.fillRect(362, 0, 48, 512);

  // Fine asphalt mineral grain
  for (let i = 0; i < 6500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const s = 1 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.45 ? t.speckLight : t.speckDark;
    ctx.fillRect(x, y, s, s);
  }

  // Wet longitudinal sheen streaks for Neon Rain & Alpine
  if (biomeId === 1 || biomeId === 2) {
    for (let i = 0; i < 36; i++) {
      const x = 32 + rand() * 448;
      const y = rand() * 512;
      const w = 2 + rand() * 6;
      const h = 40 + rand() * 140;
      ctx.fillStyle = biomeId === 1 ? 'rgba(90, 200, 255, 0.055)' : 'rgba(210, 245, 255, 0.07)';
      ctx.fillRect(x, y, w, h);
    }
  }

  // Crisp outer lane boundary lines
  ctx.fillStyle = t.edgeLine;
  ctx.fillRect(20, 0, 12, 512);
  ctx.fillRect(480, 0, 12, 512);

  if (t.neonStrip) {
    ctx.fillStyle = t.neonStrip[0];
    ctx.fillRect(6, 0, 7, 512);
    ctx.fillStyle = t.neonStrip[1];
    ctx.fillRect(499, 0, 7, 512);
  }

  // Crisp center lane dashes
  ctx.fillStyle = t.centerDash;
  for (let y = 24; y < 512; y += 128) {
    ctx.fillRect(250, y, 12, 74);
  }

  // Subtle shoulder lane dots
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let y = 40; y < 512; y += 128) {
    ctx.fillRect(136, y, 5, 42);
    ctx.fillRect(371, y, 5, 42);
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true });
}

export function createRoadRoughnessTexture(biomeId) {
  const { canvas, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(404 + biomeId * 19);
  const baseVal = biomeId === 1 ? 75 : biomeId === 2 ? 120 : 185;
  ctx.fillStyle = `rgb(${baseVal},${baseVal},${baseVal})`;
  ctx.fillRect(0, 0, 256, 256);

  // Puddle specular patches for Neon Rain, frost patches for Alpine
  if (biomeId === 1 || biomeId === 2) {
    for (let i = 0; i < 24; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const rx = 12 + rand() * 34;
      const ry = 20 + rand() * 58;
      const g = ctx.createRadialGradient(x, y, 2, x, y, Math.max(rx, ry));
      g.addColorStop(0, biomeId === 1 ? 'rgba(20,20,20,0.85)' : 'rgba(60,60,60,0.65)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 2200; i++) {
    const v = Math.max(20, Math.min(245, baseVal + (rand() - 0.5) * 65)) | 0;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: false });
}

export function createCurbTexture(biomeId) {
  const { canvas, ctx } = makeCanvas(128, 256);
  const palettes = [
    ['#ff3b3b', '#f8fafc'], // Sunset Marina: classic GP red/white
    ['#00e5ff', '#ff2fc8'], // Neon Rain: electric cyan/magenta
    ['#54d6ff', '#eef8ff'], // Alpine Aurora: glacier blue/snow white
    ['#ff6a00', '#2b2428'], // Caldera Magma: molten orange/obsidian
  ];
  const [c1, c2] = palettes[biomeId % palettes.length];

  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(0, i * 64, 128, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, i * 64 + 58, 128, 6);
  }
  // Highlight bevel on inner edge
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 0, 12, 256);
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true });
}

export function createFinishLineTexture() {
  const { canvas, ctx } = makeCanvas(512, 128);
  const cols = 16;
  const rows = 4;
  const cw = 512 / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#141824';
      ctx.fillRect(c * cw, r * ch, cw, ch);
    }
  }
  ctx.fillStyle = '#ffbe2e';
  ctx.fillRect(0, 0, 512, 8);
  ctx.fillRect(0, 120, 512, 8);
  return finalizeTexture(canvas, { clamp: true, srgb: true });
}

export function createGantryBannerTexture(trackName, accentHex) {
  const { canvas, ctx } = makeCanvas(1024, 256);

  // Deep carbon background with angled racing stripes
  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#0a1022');
  bg.addColorStop(0.5, '#131d3a');
  bg.addColorStop(1, '#0a1022');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Diagonal checkered accent wings
  ctx.save();
  ctx.fillStyle = accentHex || '#ff9f1c';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(20 + i * 24, 0);
    ctx.lineTo(36 + i * 24, 0);
    ctx.lineTo(12 + i * 24, 256);
    ctx.lineTo(-4 + i * 24, 256);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(860 + i * 24, 0);
    ctx.lineTo(876 + i * 24, 0);
    ctx.lineTo(852 + i * 24, 256);
    ctx.lineTo(836 + i * 24, 256);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Top & bottom LED trim bars
  const trim = ctx.createLinearGradient(0, 0, 1024, 0);
  trim.addColorStop(0, '#00f2ff');
  trim.addColorStop(0.5, '#ffd147');
  trim.addColorStop(1, '#ff4d94');
  ctx.fillStyle = trim;
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 242, 1024, 14);

  // Main SOLARIS GP lettering
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 108px "Impact", "Arial Black", sans-serif';
  ctx.shadowColor = accentHex || '#ff9f1c';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SOLARIS GP', 512, 108);

  // Circuit subtitle
  ctx.shadowBlur = 10;
  ctx.shadowColor = '#00f2ff';
  ctx.font = '800 36px "Trebuchet MS", "Arial", sans-serif';
  ctx.fillStyle = '#ffe082';
  ctx.fillText(`★  ${trackName.toUpperCase()}  ★`, 512, 198);

  return finalizeTexture(canvas, { clamp: true, srgb: true });
}

export function createBoostPadTexture() {
  const { canvas, ctx } = makeCanvas(256, 512);

  // Translucent dark cyber plate
  ctx.fillStyle = '#071426';
  ctx.fillRect(0, 0, 256, 512);

  // Glowing side rails
  const rail = ctx.createLinearGradient(0, 0, 0, 512);
  rail.addColorStop(0, '#00f2ff');
  rail.addColorStop(0.5, '#ffd24c');
  rail.addColorStop(1, '#00f2ff');
  ctx.fillStyle = rail;
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(238, 0, 18, 512);

  // Stacked glowing chevrons pointing forward (-Y in UV)
  for (let i = 0; i < 4; i++) {
    const y = 48 + i * 116;
    const grad = ctx.createLinearGradient(0, y, 0, y + 76);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, i % 2 === 0 ? '#00f2ff' : '#ffd24c');
    grad.addColorStop(1, i % 2 === 0 ? '#0077ff' : '#ff6b00');

    ctx.fillStyle = grad;
    ctx.shadowColor = i % 2 === 0 ? '#00f2ff' : '#ffaa00';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.lineTo(222, y + 54);
    ctx.lineTo(222, y + 86);
    ctx.lineTo(128, y + 34);
    ctx.lineTo(34, y + 86);
    ctx.lineTo(34, y + 54);
    ctx.closePath();
    ctx.fill();
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true });
}

export function createKartLiveryTexture(primaryHex, secondaryHex, accentHex, numberStr) {
  const { canvas, ctx } = makeCanvas(256, 256);

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 256);

  // Metallic center racing stripes
  ctx.fillStyle = secondaryHex;
  ctx.fillRect(96, 0, 64, 256);

  ctx.fillStyle = accentHex;
  ctx.fillRect(86, 0, 8, 256);
  ctx.fillRect(162, 0, 8, 256);

  // Carbon vent accents
  ctx.fillStyle = 'rgba(10, 14, 24, 0.45)';
  for (let y = 18; y < 86; y += 16) {
    ctx.fillRect(24, y, 42, 8);
    ctx.fillRect(190, y, 42, 8);
  }

  // Roundel with racing number
  ctx.beginPath();
  ctx.arc(128, 132, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#111622';
  ctx.stroke();

  ctx.fillStyle = '#111622';
  ctx.font = '900 38px "Impact", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(numberStr || '1'), 128, 134);

  return finalizeTexture(canvas, { clamp: true, srgb: true });
}

export function createWaterTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = mulberry32(777);

  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0a6d9c');
  grad.addColorStop(0.5, '#0f92b8');
  grad.addColorStop(1, '#085b86');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Shimmering turquoise waves & sunlit highlights
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 16 + rand() * 68;
    const h = 2 + rand() * 5;
    ctx.fillStyle = rand() > 0.72 ? 'rgba(255, 240, 195, 0.28)' : 'rgba(110, 235, 255, 0.22)';
    ctx.fillRect(x, y, w, h);
  }
  return finalizeTexture(canvas, { repeatX: 28, repeatY: 28, srgb: true });
}

export function createLavaTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = mulberry32(999);

  ctx.fillStyle = '#240806';
  ctx.fillRect(0, 0, 512, 512);

  // Glowing molten rivers
  for (let i = 0; i < 65; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 18 + rand() * 62;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255, 242, 130, 0.95)');
    g.addColorStop(0.35, 'rgba(255, 115, 15, 0.85)');
    g.addColorStop(0.75, 'rgba(180, 25, 5, 0.5)');
    g.addColorStop(1, 'rgba(36, 8, 6, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dark basalt cooling crust veins
  ctx.strokeStyle = 'rgba(26, 12, 14, 0.72)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 28; i++) {
    ctx.beginPath();
    const sx = rand() * 512;
    const sy = rand() * 512;
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + (rand() - 0.5) * 140, sy + (rand() - 0.5) * 140, sx + (rand() - 0.5) * 200, sy + (rand() - 0.5) * 200);
    ctx.stroke();
  }

  return finalizeTexture(canvas, { repeatX: 18, repeatY: 18, srgb: true });
}

export function createSnowGroundTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = mulberry32(314);
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, '#c8dff4');
  g.addColorStop(0.5, '#e2f1ff');
  g.addColorStop(1, '#b6d1ec');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(130, 175, 220, 0.25)';
    ctx.fillRect(x, y, 3 + rand() * 8, 2 + rand() * 4);
  }
  return finalizeTexture(canvas, { repeatX: 24, repeatY: 24, srgb: true });
}

export function createBuildingWindowTexture(accent1 = '#00f2ff', accent2 = '#ff3dc8') {
  const { canvas, ctx } = makeCanvas(256, 512);
  const rand = mulberry32(2077);

  ctx.fillStyle = '#090e1c';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 8;
  const rows = 24;
  const cw = 256 / cols;
  const ch = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const floorLit = rand() > 0.18;
    for (let c = 0; c < cols; c++) {
      if (!floorLit || rand() < 0.36) {
        ctx.fillStyle = '#121a2f';
      } else {
        const pick = rand();
        if (pick < 0.45) ctx.fillStyle = accent1;
        else if (pick < 0.72) ctx.fillStyle = '#ffe9a8';
        else if (pick < 0.9) ctx.fillStyle = accent2;
        else ctx.fillStyle = '#ffffff';
      }
      ctx.fillRect(c * cw + 5, r * ch + 4, cw - 10, ch - 8);
    }
  }
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true });
}

export function createGrandstandCrowdTexture() {
  const { canvas, ctx } = makeCanvas(256, 128);
  const rand = mulberry32(555);
  ctx.fillStyle = '#1c2438';
  ctx.fillRect(0, 0, 256, 128);

  const colors = ['#ff5555', '#ffd24c', '#00e5ff', '#ff66cc', '#ffffff', '#6bff95', '#ff944d'];
  for (let row = 0; row < 6; row++) {
    ctx.fillStyle = '#2d3752';
    ctx.fillRect(0, row * 21 + 14, 256, 7);
    for (let col = 0; col < 24; col++) {
      if (rand() > 0.15) {
        ctx.fillStyle = colors[(rand() * colors.length) | 0];
        ctx.beginPath();
        ctx.arc(col * 10.6 + 5, row * 21 + 9, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  return finalizeTexture(canvas, { repeatX: 2, repeatY: 1, srgb: true });
}

export function createSparkTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.25, 'rgba(255, 245, 200, 0.92)');
  grad.addColorStop(0.55, 'rgba(255, 190, 90, 0.35)');
  grad.addColorStop(1, 'rgba(255, 140, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return finalizeTexture(canvas, { clamp: true, srgb: true });
}

export function createQuestionMarkTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#00f2ff');
  grad.addColorStop(0.5, '#9d4edd');
  grad.addColorStop(1, '#ff3dc8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 232, 232);

  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffe66d';
  ctx.shadowBlur = 18;
  ctx.font = '900 170px "Impact", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 128, 138);

  return finalizeTexture(canvas, { clamp: true, srgb: true });
}

export function createSkyDomeTexture(biomeId) {
  const { canvas, ctx } = makeCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);

  if (biomeId === 0) {
    // Sunset Marina Viaduct — vivid golden hour coastal sunset
    grad.addColorStop(0.0, '#102458');
    grad.addColorStop(0.28, '#26539c');
    grad.addColorStop(0.46, '#e66c4c');
    grad.addColorStop(0.55, '#ffb74d');
    grad.addColorStop(0.62, '#ffe599');
    grad.addColorStop(0.72, '#1f7ba3');
    grad.addColorStop(1.0, '#0a3a5c');
  } else if (biomeId === 1) {
    // Neon Rain Expressway — electric cyberpunk twilight
    grad.addColorStop(0.0, '#030510');
    grad.addColorStop(0.32, '#0b1030');
    grad.addColorStop(0.48, '#27134d');
    grad.addColorStop(0.56, '#5c1868');
    grad.addColorStop(0.63, '#10264a');
    grad.addColorStop(1.0, '#040712');
  } else if (biomeId === 2) {
    // Alpine Aurora Pass — crisp polar night sky with emerald & violet aurora
    grad.addColorStop(0.0, '#040c1f');
    grad.addColorStop(0.28, '#0b1f44');
    grad.addColorStop(0.47, '#16466d');
    grad.addColorStop(0.56, '#3988a8');
    grad.addColorStop(0.64, '#a6d6f0');
    grad.addColorStop(1.0, '#183252');
  } else {
    // Caldera Magma Run — fiery obsidian volcanic sky
    grad.addColorStop(0.0, '#0f0612');
    grad.addColorStop(0.28, '#300c1e');
    grad.addColorStop(0.46, '#871c1c');
    grad.addColorStop(0.55, '#e85d1a');
    grad.addColorStop(0.62, '#ffb338');
    grad.addColorStop(0.72, '#3d0c09');
    grad.addColorStop(1.0, '#140404');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  const rand = mulberry32(808 + biomeId * 91);

  // Stars for night / aurora / caldera skies
  if (biomeId === 1 || biomeId === 2 || biomeId === 3) {
    for (let i = 0; i < 380; i++) {
      const x = rand() * 1024;
      const y = rand() * 230;
      const r = 0.6 + rand() * 1.5;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.65})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Painted aurora ribbons directly in sky dome for Alpine Aurora Pass
  if (biomeId === 2) {
    for (let band = 0; band < 4; band++) {
      ctx.save();
      const baseY = 95 + band * 34;
      const g = ctx.createLinearGradient(0, baseY - 50, 0, baseY + 55);
      g.addColorStop(0, 'rgba(120, 60, 255, 0)');
      g.addColorStop(0.35, band % 2 === 0 ? 'rgba(40, 255, 195, 0.45)' : 'rgba(155, 95, 255, 0.38)');
      g.addColorStop(0.7, band % 2 === 0 ? 'rgba(90, 255, 160, 0.25)' : 'rgba(60, 220, 255, 0.25)');
      g.addColorStop(1, 'rgba(0, 255, 180, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 60);
      for (let x = 0; x <= 1024; x += 32) {
        const wave = Math.sin(x * 0.014 + band * 1.7) * 26 + Math.cos(x * 0.025 - band) * 14;
        ctx.lineTo(x, baseY + wave - 44);
      }
      ctx.lineTo(1024, baseY + 60);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Warm painted sunset clouds for Sunset Marina
  if (biomeId === 0) {
    for (let i = 0; i < 26; i++) {
      const cx = rand() * 1024;
      const cy = 120 + rand() * 130;
      const rx = 45 + rand() * 90;
      const ry = 10 + rand() * 20;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      cg.addColorStop(0, 'rgba(255, 232, 180, 0.48)');
      cg.addColorStop(0.6, 'rgba(255, 150, 110, 0.22)');
      cg.addColorStop(1, 'rgba(255, 120, 90, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(canvas, { clamp: true, srgb: true });
}
