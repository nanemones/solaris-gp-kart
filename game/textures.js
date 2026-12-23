// Solaris GP: Apex — Offline Procedural PBR CanvasTexture Generator

const THREE = window.THREE;
const mkC = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const toTex = (c, { rx = 1, ry = 1, srgb = true, clamp = false } = {}) => {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.repeat.set(rx, ry); if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; t.needsUpdate = true; return t;
};
const rng32 = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export function createRoadTexture(biomeId) {
  const [c, x] = mkC(512, 512), r = rng32(101 + biomeId * 37);
  const p = [
    { a: '#353c4d', b: '#2b3140', e: '#fff', ac: '#ff3b30', d: '#ffd24c', w: 'rgba(14,17,24,0.34)', wet: null },
    { a: '#1b2238', b: '#141a2d', e: '#00f2ff', ac: '#ff3dc8', d: '#ff52d9', w: 'rgba(65,195,255,0.12)', wet: ['#00f2ff', '#ff3dc8'] },
    { a: '#313d54', b: '#273247', e: '#e8fbff', ac: '#4effc8', d: '#78ffe0', w: 'rgba(195,235,255,0.15)', wet: ['#78ffe0', '#80d8ff'] },
    { a: '#32282d', b: '#261f24', e: '#ff9636', ac: '#ffd24c', d: '#ffc14d', w: 'rgba(255,120,30,0.12)', wet: ['#ff6a1a', '#ffd24c'] },
  ][biomeId % 4];
  const g = x.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, p.a); g.addColorStop(0.24, p.b); g.addColorStop(0.5, p.a); g.addColorStop(0.76, p.b); g.addColorStop(1, p.a);
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  x.fillStyle = p.w; for (const [rx, rw] of [[96, 50], [182, 42], [288, 42], [366, 50]]) x.fillRect(rx, 0, rw, 512);
  for (let i = 0; i < 4500; i++) { x.fillStyle = r() > 0.45 ? 'rgba(255,248,235,0.085)' : 'rgba(8,10,16,0.15)'; const s = 1 + r() * 2; x.fillRect(r() * 512, r() * 512, s, s); }
  if (p.wet) for (let i = 0; i < 28; i++) { x.fillStyle = `${p.wet[i % 2]}25`; x.fillRect(44 + r() * 424, r() * 512, 3 + r() * 7, 46 + r() * 140); }
  x.fillStyle = p.e; x.fillRect(12, 0, 18, 512); x.fillRect(482, 0, 18, 512);
  x.fillStyle = p.ac; x.fillRect(34, 0, 6, 512); x.fillRect(472, 0, 6, 512);
  x.fillStyle = p.d; for (let y = 20; y < 512; y += 128) x.fillRect(249, y, 14, 76);
  return toTex(c);
}

export function createRoadRoughnessTexture(id) {
  const [c, x] = mkC(256, 256), r = rng32(404 + id * 19), b = id === 1 ? 58 : id === 2 ? 108 : 165;
  x.fillStyle = `rgb(${b},${b},${b})`; x.fillRect(0, 0, 256, 256);
  if (id === 1 || id === 2) for (let i = 0; i < 22; i++) {
    const px = r() * 256, py = r() * 256, rad = 16 + r() * 42, g = x.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, id === 1 ? 'rgba(12,12,12,0.92)' : 'rgba(50,50,50,0.68)'); g.addColorStop(1, 'rgba(128,128,128,0)');
    x.fillStyle = g; x.beginPath(); x.ellipse(px, py, rad * 0.65, rad, 0, 0, 6.28); x.fill();
  }
  for (let i = 0; i < 1500; i++) { const v = Math.max(18, Math.min(242, b + (r() - 0.5) * 58)) | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * 256, r() * 256, 2, 2); }
  return toTex(c, { srgb: false });
}

export function createCurbTexture(id) {
  const [c, x] = mkC(128, 256), [c1, c2] = [['#ff2e2e', '#fff'], ['#00f2ff', '#ff2fc8'], ['#4effc8', '#fff'], ['#ff6a00', '#ffe066']][id % 4];
  for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? c2 : c1; x.fillRect(0, i * 64, 128, 64); x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(0, i * 64 + 58, 128, 6); }
  x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(0, 0, 14, 256); return toTex(c);
}

export function createFinishLineTexture() {
  const [c, x] = mkC(512, 128);
  for (let r = 0; r < 4; r++) for (let col = 0; col < 16; col++) { x.fillStyle = (r + col) % 2 ? '#121622' : '#fff'; x.fillRect(col * 32, r * 32, 32, 32); }
  x.fillStyle = '#ffd23f'; x.fillRect(0, 0, 512, 10); x.fillRect(0, 118, 512, 10); return toTex(c, { clamp: true });
}

export function createGantryBannerTexture(title, sub, acc) {
  const [c, x] = mkC(1024, 256), bg = x.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#091024'); bg.addColorStop(0.5, '#152246'); bg.addColorStop(1, '#091024'); x.fillStyle = bg; x.fillRect(0, 0, 1024, 256);
  x.fillStyle = acc || '#ff9f1c';
  for (let i = 0; i < 6; i++) for (const bx of [20, 860]) { x.beginPath(); x.moveTo(bx + i * 24, 0); x.lineTo(bx + 16 + i * 24, 0); x.lineTo(bx - 8 + i * 24, 256); x.lineTo(bx - 24 + i * 24, 256); x.fill(); }
  const tr = x.createLinearGradient(0, 0, 1024, 0); tr.addColorStop(0, '#00f2ff'); tr.addColorStop(0.5, '#ffd24c'); tr.addColorStop(1, '#ff3dc8');
  x.fillStyle = tr; x.fillRect(0, 0, 1024, 14); x.fillRect(0, 242, 1024, 14);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 108px "Impact","Arial Black",sans-serif';
  x.shadowColor = acc || '#ff9f1c'; x.shadowBlur = 22; x.fillStyle = '#fff'; x.fillText(title, 512, 108);
  x.shadowBlur = 10; x.shadowColor = '#00f2ff'; x.font = '800 36px "Trebuchet MS",sans-serif'; x.fillStyle = '#ffe082'; x.fillText(`★  ${sub.toUpperCase()}  ★`, 512, 198);
  return toTex(c, { clamp: true });
}

export function createHologramSignTexture(text, c1, c2) {
  const [c, x] = mkC(512, 128); x.fillStyle = '#091024'; x.fillRect(0, 0, 512, 128);
  const b = x.createLinearGradient(0, 0, 512, 0); b.addColorStop(0, c1); b.addColorStop(0.5, c2); b.addColorStop(1, c1);
  x.fillStyle = b; x.fillRect(0, 0, 512, 12); x.fillRect(0, 116, 512, 12);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 68px "Impact","Arial Black",sans-serif';
  x.fillStyle = c1; x.shadowColor = c2; x.shadowBlur = 16; x.fillText(text, 256, 66); return toTex(c, { clamp: true });
}

export function createKartLiveryTexture(p, s, a, num) {
  const [c, x] = mkC(256, 256); x.fillStyle = p; x.fillRect(0, 0, 256, 256);
  x.fillStyle = s; x.fillRect(94, 0, 68, 256); x.fillStyle = a; x.fillRect(82, 0, 8, 256); x.fillRect(166, 0, 8, 256);
  x.beginPath(); x.arc(128, 134, 34, 0, 6.28); x.fillStyle = '#fff'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#111622'; x.stroke();
  x.fillStyle = '#111622'; x.font = '900 38px "Impact","Arial Black",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(num || '01'), 128, 136);
  return toTex(c, { clamp: true });
}

export function createContactShadowTexture() {
  const [c, x] = mkC(128, 128), g = x.createRadialGradient(64, 64, 14, 64, 64, 60);
  g.addColorStop(0, 'rgba(2,5,12,0.78)'); g.addColorStop(0.58, 'rgba(4,8,18,0.42)'); g.addColorStop(1, 'rgba(4,8,18,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return toTex(c, { clamp: true, srgb: false });
}

export function createBuildingWindowTexture(c1 = '#00f2ff', c2 = '#ff3dc8') {
  const [c, x] = mkC(256, 512), r = rng32(2077); x.fillStyle = '#090e1c'; x.fillRect(0, 0, 256, 512);
  for (let row = 0; row < 24; row++) {
    const lit = r() > 0.16;
    for (let col = 0; col < 8; col++) {
      const p = r();
      x.fillStyle = (!lit || p < 0.34) ? '#121a2f' : p < 0.62 ? c1 : p < 0.8 ? '#ffe9a8' : p < 0.93 ? c2 : '#fff';
      x.fillRect(col * 32 + 5, row * 21.3 + 4, 22, 13);
    }
  }
  return toTex(c);
}

export function createGrandstandCrowdTexture() {
  const [c, x] = mkC(256, 128), r = rng32(555), cols = ['#ff5555', '#ffd24c', '#00e5ff', '#ff66cc', '#fff', '#6bff95', '#ff944d'];
  x.fillStyle = '#1c2438'; x.fillRect(0, 0, 256, 128);
  for (let row = 0; row < 6; row++) {
    x.fillStyle = '#2d3752'; x.fillRect(0, row * 21 + 14, 256, 7);
    for (let col = 0; col < 24; col++) if (r() > 0.15) { x.fillStyle = cols[(r() * 7) | 0]; x.beginPath(); x.arc(col * 10.6 + 5, row * 21 + 9, 4.2, 0, 6.28); x.fill(); }
  }
  return toTex(c, { rx: 2, ry: 1 });
}

export function createSnowGroundTexture() {
  const [c, x] = mkC(256, 256), r = rng32(314), g = x.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#c8dff4'); g.addColorStop(0.5, '#e6f4ff'); g.addColorStop(1, '#b6d2ed'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) { x.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(130,175,220,0.24)'; x.fillRect(r() * 256, r() * 256, 3 + r() * 6, 2 + r() * 3); }
  return toTex(c, { rx: 24, ry: 24 });
}

export function createSparkTexture() {
  const [c, x] = mkC(128, 128), g = x.createRadialGradient(64, 64, 2, 64, 64, 58);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.28, 'rgba(255,248,210,0.92)'); g.addColorStop(0.58, 'rgba(255,195,95,0.34)'); g.addColorStop(1, 'rgba(255,140,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return toTex(c, { clamp: true });
}

export function createQuestionMarkTexture() {
  const [c, x] = mkC(256, 256), g = x.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#00f2ff'); g.addColorStop(0.5, '#9d4edd'); g.addColorStop(1, '#ff3dc8'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#fff'; x.lineWidth = 14; x.strokeRect(12, 12, 232, 232);
  x.fillStyle = '#fff'; x.shadowColor = '#ffe66d'; x.shadowBlur = 18; x.font = '900 172px "Impact","Arial Black",sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 128, 138); return toTex(c, { clamp: true });
}

export function createSkyDomeTexture(id) {
  const [c, x] = mkC(1024, 512), g = x.createLinearGradient(0, 0, 0, 512);
  const stops = [
    [[0, '#10265e'], [0.28, '#285aa8'], [0.46, '#e86f4c'], [0.55, '#ffba52'], [0.62, '#ffe8a3'], [0.72, '#1f7ba3'], [1, '#0a3a5c']],
    [[0, '#030510'], [0.32, '#0b1030'], [0.48, '#291452'], [0.56, '#61196e'], [0.63, '#10264a'], [1, '#040712']],
    [[0, '#040c1f'], [0.28, '#0b2048'], [0.47, '#164b74'], [0.56, '#398db0'], [0.64, '#a6d6f0'], [1, '#183252']],
    [[0, '#0f0612'], [0.28, '#300c1e'], [0.46, '#8c1d1d'], [0.55, '#eb601c'], [0.62, '#ffb63d'], [0.72, '#3d0c09'], [1, '#140404']],
  ][id % 4];
  for (const [p, col] of stops) g.addColorStop(p, col); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  if (id !== 0) { const r = rng32(808 + id * 91); for (let i = 0; i < 340; i++) { x.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`; x.beginPath(); x.arc(r() * 1024, r() * 230, 0.6 + r() * 1.4, 0, 6.28); x.fill(); } }
  return toTex(c, { clamp: true });
}
