// Solaris GP: Apex — Procedural Offline PBR CanvasTexture Generator
// Synthesizes crisp high-contrast road edge markings, bold raised apex kerbs,
// shortcut beacon banners, gantry signs, racing livery decals, and spark sprites.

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

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// High-contrast asphalt road texture with bold painted track edges & tire-wear apex lines
export function createRoadTexture(biomeId) {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = mulberry32(101 + biomeId * 37);

  const themes = [
    {
      base: '#313746',
      centerTint: '#262b38',
      edgeLine: '#ffffff',
      innerAccent: '#ff4b3e',
      centerDash: '#ffd24c',
      wear: 'rgba(15, 18, 26, 0.30)',
      speckLight: 'rgba(255, 245, 225, 0.08)',
      speckDark: 'rgba(10, 12, 18, 0.14)',
    },
    {
      base: '#161b2c',
      centerTint: '#101524',
      edgeLine: '#00f2ff',
      innerAccent: '#ff3dc8',
      centerDash: '#ff52d9',
      wear: 'rgba(90, 215, 255, 0.09)',
      speckLight: 'rgba(150, 235, 255, 0.10)',
      speckDark: 'rgba(5, 7, 14, 0.24)',
    },
    {
      base: '#2b3548',
      centerTint: '#222b3d',
      edgeLine: '#e6faff',
      innerAccent: '#4effc8',
      centerDash: '#72ffd6',
      wear: 'rgba(200, 238, 255, 0.14)',
      speckLight: 'rgba(225, 248, 255, 0.12)',
      speckDark: 'rgba(12, 16, 26, 0.15)',
    },
    {
      base: '#251f23',
      centerTint: '#1c171b',
      edgeLine: '#ff9436',
      innerAccent: '#ffd24c',
      centerDash: '#ffbe4d',
      wear: 'rgba(255, 120, 35, 0.08)',
      speckLight: 'rgba(255, 195, 135, 0.09)',
      speckDark: 'rgba(8, 6, 8, 0.24)',
    },
  ];

  const t = themes[biomeId % themes.length];

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, t.base);
  grad.addColorStop(0.22, t.centerTint);
  grad.addColorStop(0.5, t.base);
  grad.addColorStop(0.78, t.centerTint);
  grad.addColorStop(1, t.base);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle dual racing-line rubber grooves
  ctx.fillStyle = t.wear;
  ctx.fillRect(102, 0, 48, 512);
  ctx.fillRect(184, 0, 44, 512);
  ctx.fillRect(284, 0, 44, 512);
  ctx.fillRect(362, 0, 48, 512);

  for (let i = 0; i < 6000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const s = 1 + rand() * 2.1;
    ctx.fillStyle = rand() > 0.45 ? t.speckLight : t.speckDark;
    ctx.fillRect(x, y, s, s);
  }

  // BOLD high-contrast double track boundary lines (unmistakable road edges even at thumbnail scale!)
  ctx.fillStyle = t.edgeLine;
  ctx.fillRect(14, 0, 18, 512);
  ctx.fillRect(480, 0, 18, 512);

  ctx.fillStyle = t.innerAccent;
  ctx.fillRect(36, 0, 6, 512);
  ctx.fillRect(470, 0, 6, 512);

  // Crisp center lane dashes
  ctx.fillStyle = t.centerDash;
  for (let y = 20; y < 512; y += 128) {
    ctx.fillRect(249, y, 14, 76);
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true });
}

export function createRoadRoughnessTexture(biomeId) {
  const { canvas, ctx } = makeCanvas(256, 256);
  const rand = mulberry32(404 + biomeId * 19);
  const baseVal = biomeId === 1 ? 65 : biomeId === 2 ? 115 : 180;
  ctx.fillStyle = `rgb(${baseVal},${baseVal},${baseVal})`;
  ctx.fillRect(0, 0, 256, 256);

  if (biomeId === 1 || biomeId === 2) {
    for (let i = 0; i < 24; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const rx = 12 + rand() * 34;
      const ry = 20 + rand() * 58;
      const g = ctx.createRadialGradient(x, y, 2, x, y, Math.max(rx, ry));
      g.addColorStop(0, biomeId === 1 ? 'rgba(16,16,16,0.9)' : 'rgba(55,55,55,0.65)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < 2000; i++) {
    const v = Math.max(20, Math.min(245, baseVal + (rand() - 0.5) * 60)) | 0;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }

  return finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: false });
}

export function createCurbTexture(biomeId) {
  const { canvas, ctx } = makeCanvas(128, 256);
  const palettes = [
    ['#ff2e2e', '#ffffff'],
    ['#00f2ff', '#ff2fc8'],
    ['#4effc8', '#ffffff'],
    ['#ff6a00', '#ffe066'],
  ];
  const [c1, c2] = palettes[biomeId % palettes.length];

  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(0, i * 64, 128, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, i * 64 + 58, 128, 6);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, 0, 14, 256);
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
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#121622';
      ctx.fillRect(c * cw, r * ch, cw, ch);
    }
  }
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);
  return finalizeTexture(canvas, { clamp: true, srgb: true });
}

export function createGantryBannerTexture(trackName, accentHex) {
  const { canvas, ctx } = makeCanvas(1024, 256);
  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#091024');
  bg.addColorStop(0.5, '#142042');
  bg.addColorStop(1, '#091024');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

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

  const trim = ctx.createLinearGradient(0, 0, 1024, 0);
  trim.addColorStop(0, '#00f2ff');
  trim.addColorStop(0.5, '#ffd24c');
  trim.addColorStop(1, '#ff3dc8');
  ctx.fillStyle = trim;
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 242, 1024, 14);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 108px "Impact", "Arial Black", sans-serif';
  ctx.shadowColor = accentHex || '#ff9f1c';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SOLARIS GP', 512, 108);

  ctx.shadowBlur = 10;
  ctx.shadowColor = '#00f2ff';
  ctx.font = '800 36px "Trebuchet MS", "Arial", sans-serif';
  ctx.fillStyle = '#ffe082';
  ctx.fillText(`★  ${trackName.toUpperCase()}  ★`, 512, 198);

  return finalizeTexture(canvas, { clamp: true, srgb: true });
}

export function createShortcutSignTexture() {
  const { canvas, ctx } = makeCanvas(512, 128);
  ctx.fillStyle = '#0a1226';
  ctx.fillRect(0, 0, 512, 128);

  const border = ctx.createLinearGradient(0, 0, 512, 0);
  border.addColorStop(0, '#ffd24c');
  border.addColorStop(0.5, '#00f2ff');
  border.addColorStop(1, '#ffd24c');
  ctx.fillStyle = border;
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 116, 512, 12);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 68px "Impact", "Arial Black", sans-serif';
  ctx.fillStyle = '#ffd24c';
  ctx.shadowColor = '#ff8800';
  ctx.shadowBlur = 14;
  ctx.fillText('» SHORTCUT »', 256, 66);

  return finalizeTexture(canvas, { clamp: true, srgb: true });
}

export function createKartLiveryTexture(primaryHex, secondaryHex, accentHex, numberStr) {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 256);

  // Twin racing stripes + contrasting pinlines
  ctx.fillStyle = secondaryHex;
  ctx.fillRect(94, 0, 68, 256);
  ctx.fillStyle = accentHex;
  ctx.fillRect(82, 0, 8, 256);
  ctx.fillRect(166, 0, 8, 256);

  // Racing number roundel
  ctx.beginPath();
  ctx.arc(128, 134, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#111622';
  ctx.stroke();

  ctx.fillStyle = '#111622';
  ctx.font = '900 38px "Impact", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(numberStr || '01'), 128, 136);

  return finalizeTexture(canvas, { clamp: true, srgb: true });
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

  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(130, 175, 220, 0.25)';
    ctx.fillRect(rand() * 512, rand() * 512, 3 + rand() * 8, 2 + rand() * 4);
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
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 58);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.28, 'rgba(255, 248, 210, 0.92)');
  grad.addColorStop(0.58, 'rgba(255, 195, 95, 0.35)');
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
  ctx.font = '900 172px "Impact", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 128, 138);

  return finalizeTexture(canvas, { clamp: true, srgb: true });
}

export function createSkyDomeTexture(biomeId) {
  const { canvas, ctx } = makeCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);

  if (biomeId === 0) {
    grad.addColorStop(0.0, '#10265e');
    grad.addColorStop(0.28, '#285aa8');
    grad.addColorStop(0.46, '#e86f4c');
    grad.addColorStop(0.55, '#ffba52');
    grad.addColorStop(0.62, '#ffe8a3');
    grad.addColorStop(0.72, '#1f7ba3');
    grad.addColorStop(1.0, '#0a3a5c');
  } else if (biomeId === 1) {
    grad.addColorStop(0.0, '#030510');
    grad.addColorStop(0.32, '#0b1030');
    grad.addColorStop(0.48, '#291452');
    grad.addColorStop(0.56, '#61196e');
    grad.addColorStop(0.63, '#10264a');
    grad.addColorStop(1.0, '#040712');
  } else if (biomeId === 2) {
    grad.addColorStop(0.0, '#040c1f');
    grad.addColorStop(0.28, '#0b2048');
    grad.addColorStop(0.47, '#164b74');
    grad.addColorStop(0.56, '#398db0');
    grad.addColorStop(0.64, '#a6d6f0');
    grad.addColorStop(1.0, '#183252');
  } else {
    grad.addColorStop(0.0, '#0f0612');
    grad.addColorStop(0.28, '#300c1e');
    grad.addColorStop(0.46, '#8c1d1d');
    grad.addColorStop(0.55, '#eb601c');
    grad.addColorStop(0.62, '#ffb63d');
    grad.addColorStop(0.72, '#3d0c09');
    grad.addColorStop(1.0, '#140404');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  const rand = mulberry32(808 + biomeId * 91);
  if (biomeId !== 0) {
    for (let i = 0; i < 360; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.65})`;
      ctx.beginPath();
      ctx.arc(rand() * 1024, rand() * 230, 0.6 + rand() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(canvas, { clamp: true, srgb: true });
}
