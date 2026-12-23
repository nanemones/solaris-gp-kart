// Solaris GP: Apex — Sculpted 3D Biome Landmarks (Villas, Cable Bridges, Holo Billboards, Magma Falls & Chalets)

import { createAuroraSkyShader } from './shaders.js';
import { createHologramSignTexture } from './textures.js';
import { ROAD_HALF, ROAD_WIDTH, sampleTrack } from './tracks.js';

const THREE = window.THREE;
const rng32 = (seed) => {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const addM = (p, geom, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(geom, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  p.add(m);
  return m;
};
const addHalo = (p, tex, col, x, y, z, sz, op = 0.65) => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.position.set(x, y, z); sp.scale.set(sz, sz, 1); p.add(sp); return sp;
};

export function buildBiomeSkyFeatures(worldGroup, def, sparkTex, animatedShaders) {
  if (def.id === 0) {
    const sg = new THREE.Group(); sg.position.set(20, 68, -460);
    addM(sg, new THREE.SphereGeometry(40, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfff7d1, fog: false }));
    addHalo(sg, sparkTex, 0xffa838, 0, 0, 0, 290, 0.78);
    addHalo(sg, sparkTex, 0xffe49e, 0, 0, 0, 145, 0.62);
    worldGroup.add(sg);
    const rand = rng32(101), cMat = new THREE.MeshBasicMaterial({ color: 0xffe5c8, transparent: true, opacity: 0.48, fog: false });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, d = 340 + rand() * 140, cg = new THREE.Group();
      cg.position.set(Math.cos(a) * d, 76 + rand() * 68, Math.sin(a) * d);
      for (let p = 0; p < 3; p++) addM(cg, new THREE.SphereGeometry(14 + rand() * 12, 10, 8), cMat, (p - 1) * 18, (rand() - 0.5) * 5, (rand() - 0.5) * 9).scale.set(1.9, 0.48, 1.1);
      worldGroup.add(cg);
    }
  } else if (def.id === 2) {
    for (const cfg of [{ y: 62, r: 265, h: 74, cA: 0x22ffbd, cB: 0x3ef0ff, ph: 0.2 }, { y: 86, r: 310, h: 80, cA: 0x4effc8, cB: 0x9b5cff, ph: 1.7 }]) {
      const segs = 72, g = new THREE.PlaneGeometry(cfg.r * 3.1, cfg.h, segs, 1), pos = g.attributes.position;
      for (let i = 0; i <= segs; i++) {
        const f = i / segs, ang = -Math.PI * 1.05 + f * Math.PI * 1.45, w = Math.sin(f * 9 + cfg.ph) * 24;
        const x = Math.cos(ang) * (cfg.r + w), z = Math.sin(ang) * (cfg.r + w) - 55;
        pos.setXYZ(i, x, cfg.y + cfg.h * 0.5, z); pos.setXYZ(i + segs + 1, x, cfg.y - cfg.h * 0.5, z);
      }
      g.computeVertexNormals();
      const mat = createAuroraSkyShader(cfg.cA, cfg.cB); animatedShaders.push(mat);
      worldGroup.add(new THREE.Mesh(g, mat));
    }
    addM(worldGroup, new THREE.SphereGeometry(22, 20, 20), new THREE.MeshBasicMaterial({ color: 0xeafaff, fog: false }), 112, 108, -380);
    addHalo(worldGroup, sparkTex, 0x80e8ff, 112, 108, -380, 120, 0.45);
  } else if (def.id === 3) {
    addM(worldGroup, new THREE.CylinderGeometry(36, 178, 215, 11), new THREE.MeshStandardMaterial({ color: 0x241418, roughness: 0.92, flatShading: true }), -150, 74, -430);
    addHalo(worldGroup, sparkTex, 0xff5a12, -150, 188, -430, 240, 0.85);
  }
}

export function buildBiomeLandmarks(worldGroup, track, { sparkTex, crowdTex, windowTex }) {
  const id = track.def.id, N = track.sampleCount, samples = track.samples, rand = rng32(300 + id * 71);
  const std = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

  if (id === 0) {
    // 1. Stepped Stadium Grandstands
    const concM = std(0xede7de, 0.52), stepM = std(0x1e2a42, 0.65), roofM = std(0xff581c, 0.35, { metalness: 0.22 }), steelM = std(0x263248, 0.35, { metalness: 0.7 });
    const crowdM = new THREE.MeshStandardMaterial({ map: crowdTex, roughness: 0.72 });
    for (const sVal of [-26, -3, 20]) {
      const f = sampleTrack(track, (sVal + track.totalLength) % track.totalLength), g = new THREE.Group();
      g.position.copy(f.pos).addScaledVector(f.right, -(ROAD_HALF + 7.2));
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate()));
      addM(g, new THREE.BoxGeometry(10, 2.2, 19.6), concM, -2.2, -0.3, 0);
      for (let st = 0; st < 4; st++) addM(g, new THREE.BoxGeometry(2, 1.05, 19.2), stepM, 1.4 - st * 1.9, 1.3 + st * 1.05, 0);
      const cf = addM(g, new THREE.PlaneGeometry(19, 5.2), crowdM, -1.3, 3.25, 0);
      cf.rotation.order = 'YXZ'; cf.rotation.set(-0.52, Math.PI * 0.5, 0);
      for (const zc of [-8.2, 0, 8.2]) addM(g, new THREE.CylinderGeometry(0.24, 0.28, 7.6, 8), steelM, -5.8, 4.6, zc);
      addM(g, new THREE.BoxGeometry(9.6, 0.42, 20), roofM, -1.8, 8.2, 0, 0, 0, -0.14);
      addM(g, new THREE.BoxGeometry(0.45, 0.55, 20.1), concM, 2.9, 7.55, 0);
      worldGroup.add(g);
    }

    // 2. Cable-Stayed Suspension Bridge Towers + Golden Cables
    const twM = std(0xf4f0e8, 0.35, { metalness: 0.25 }), cabM = new THREE.LineBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.85 });
    for (const frac of [0.16, 0.27, 0.72]) {
      const f = sampleTrack(track, frac * track.totalLength), tg = new THREE.Group();
      tg.position.copy(f.pos); tg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate()));
      for (const sx of [-ROAD_HALF - 1.6, ROAD_HALF + 1.6]) {
        addM(tg, new THREE.BoxGeometry(1.5, 34, 1.8), twM, sx, 14, 0);
        const pts = [];
        for (let c = 1; c <= 4; c++) pts.push(new THREE.Vector3(sx, 28 - c * 2.5, 0), new THREE.Vector3(sx, 0.8, c * 8), new THREE.Vector3(sx, 28 - c * 2.5, 0), new THREE.Vector3(sx, 0.8, -c * 8));
        tg.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), cabM));
      }
      addM(tg, new THREE.BoxGeometry(ROAD_WIDTH + 4.4, 1.4, 1.4), twM, 0, 24, 0);
      worldGroup.add(tg);
    }

    // 3. Terraced Mediterranean Cliff Villas + Coastal Lighthouse
    const wallM = std(0xfff8ee, 0.55), terraM = std(0xd1522b, 0.6), cliffM = std(0x9c8267, 0.88, { flatShading: true }), winM = new THREE.MeshBasicMaterial({ color: 0xffd875 });
    for (const [vx, vz, rot] of [[-52, -110, 0.4], [-68, -155, 0.6], [76, -150, -0.5]]) {
      const vg = new THREE.Group(); vg.position.set(vx, track.def.groundY, vz); vg.rotation.y = rot;
      addM(vg, new THREE.DodecahedronGeometry(16, 1), cliffM, 0, 4, 0).scale.set(1.5, 0.85, 1.3);
      for (let t = 0; t < 2; t++) {
        const w = 11 - t * 3, d = 9 - t * 2, ty = 12 + t * 5.2;
        addM(vg, new THREE.BoxGeometry(w, 6.2, d), wallM, t * 2.5, ty, -t * 1.8);
        addM(vg, new THREE.ConeGeometry(w * 0.78, 3.2, 4), terraM, t * 2.5, ty + 4.6, -t * 1.8, 0, Math.PI * 0.25, 0);
        addM(vg, new THREE.PlaneGeometry(w * 0.68, 1.8), winM, t * 2.5, ty + 0.6, -t * 1.8 + d * 0.51);
      }
      worldGroup.add(vg);
    }

    const lh = new THREE.Group(); lh.position.set(-34, track.def.groundY, -134);
    addM(lh, new THREE.DodecahedronGeometry(13, 1), cliffM, 0, 4, 0).scale.set(1.3, 0.7, 1.2);
    [0xef233c, 0xffffff, 0xef233c, 0xffffff, 0xef233c].forEach((c, i) => addM(lh, new THREE.CylinderGeometry(3.7 - i * 0.32, 4.05 - i * 0.32, 6.2, 16), std(c, 0.42), 0, 10.5 + i * 6.2, 0));
    addM(lh, new THREE.CylinderGeometry(2.3, 2.3, 3.2, 14), new THREE.MeshBasicMaterial({ color: 0xfff4ad }), 0, 42.2, 0);
    addM(lh, new THREE.ConeGeometry(3, 3.4, 14), std(0xd90429, 0.4), 0, 45.4, 0);
    addHalo(lh, sparkTex, 0xffe48f, 0, 42.2, 0, 26, 0.78);
    worldGroup.add(lh);

    // 4. Curved 8-Frond Drooping Palms & Multi-Part Yachts
    const trM = std(0x8a5b38, 0.85), frM = std(0x1ea84c, 0.48, { side: THREE.DoubleSide });
    const buildPalm = (x, y, z, sc = 1) => {
      const pg = new THREE.Group(); pg.position.set(x, y, z); pg.scale.setScalar(sc);
      const lean = (rand() - 0.5) * 0.34;
      for (let t = 0; t < 5; t++) addM(pg, new THREE.CylinderGeometry(0.3 - t * 0.035, 0.42 - t * 0.035, 2.4, 7), trM, t * lean * 0.85, 1.2 + t * 2.2, 0, 0, 0, -lean * (t + 1) * 0.22);
      const crown = new THREE.Group(); crown.position.set(4 * lean * 0.85, 11.4, 0);
      for (let f = 0; f < 8; f++) {
        const fg = new THREE.Group(); fg.rotation.y = (f / 8) * Math.PI * 2;
        addM(fg, new THREE.BoxGeometry(0.65, 0.12, 3.2), frM, 0, 0.35, 1.5, -0.22);
        addM(fg, new THREE.ConeGeometry(0.55, 3, 4), frM, 0, -0.25, 4.1, 1.95).scale.set(1, 1, 0.18);
        crown.add(fg);
      }
      pg.add(crown); worldGroup.add(pg);
    };
    for (const [px, py, pz] of [[ROAD_HALF + 7.4, 1.8, 6], [ROAD_HALF + 8.6, 1.8, -32], [ROAD_HALF + 9.2, 2, -90], [-(ROAD_HALF + 8.6), 1.8, -68]]) buildPalm(px, py, pz, 1.15);
    for (let i = 44; i < N - 36; i += 20) {
      const s = samples[i], p = s.pos.clone().addScaledVector(s.right, (i % 40 === 0 ? -1 : 1) * (ROAD_HALF + 9 + rand() * 8));
      buildPalm(p.x, track.def.groundY + 0.8, p.z, 1.15 + rand() * 0.3);
    }

    const hM = std(0xffffff, 0.24), cabM2 = std(0x16243b, 0.15, { metalness: 0.8 }), sM = std(0xfff8eb, 0.45, { side: THREE.DoubleSide });
    for (const [yx, yz] of [[34, -48], [52, -104], [30, -142], [74, -152], [-50, -82], [95, -55]]) {
      const yg = new THREE.Group(); yg.position.set(yx, track.def.groundY + 0.6, yz); yg.rotation.y = rand() * 6.28;
      addM(yg, new THREE.BoxGeometry(3.6, 1.4, 10.4), hM);
      addM(yg, new THREE.ConeGeometry(2.2, 3.8, 4), hM, 0, 0, -6.8, -Math.PI * 0.5, Math.PI * 0.25);
      addM(yg, new THREE.BoxGeometry(2.4, 1.1, 4.2), cabM2, 0, 1.2, 0.8);
      addM(yg, new THREE.CylinderGeometry(0.1, 0.14, 13.5, 6), hM, 0, 7.2, -0.5);
      addM(yg, new THREE.ConeGeometry(3.6, 11.2, 3), sM, 0, 7.2, 1.2).scale.set(0.14, 1, 1);
      addM(yg, new THREE.ConeGeometry(2.2, 9.2, 3), sM, 0, 6.2, -2.4).scale.set(0.12, 1, 1);
      worldGroup.add(yg);
    }
  } else if (id === 1) {
    // === BIOME 1: NEON RAIN EXPRESSWAY ===
    const frM = std(0x101628, 0.24, { metalness: 0.78 }), cM = new THREE.MeshBasicMaterial({ color: 0x00f2ff }), pM = new THREE.MeshBasicMaterial({ color: 0xff3dc8 });
    const hTex = [createHologramSignTexture('APEX GP', '#00f2ff', '#ff3dc8'), createHologramSignTexture('SOLAR', '#ffd24c', '#ff3dc8'), createHologramSignTexture('DRIFT', '#ff3dc8', '#00f2ff')];
    for (let i = 16; i < N - 14; i += 16) {
      const s = samples[i], ag = new THREE.Group(), isC = (i / 16) % 2 === 0, gM = isC ? cM : pM, w = ROAD_WIDTH + 3.4, h = 10.6;
      ag.position.copy(s.pos); ag.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(s.right, s.up, s.tangent.clone().negate()));
      for (const side of [-1, 1]) {
        addM(ag, new THREE.BoxGeometry(0.75, h, 0.9), frM, side * w * 0.5, h * 0.5, 0);
        addM(ag, new THREE.BoxGeometry(0.24, h - 0.6, 1.02), gM, side * (w * 0.5 - 0.35), h * 0.5, 0);
      }
      addM(ag, new THREE.BoxGeometry(w + 0.8, 0.85, 0.9), frM, 0, h, 0);
      addM(ag, new THREE.BoxGeometry(w - 0.8, 0.28, 1.05), gM, 0, h - 0.36, 0);
      addHalo(ag, sparkTex, isC ? 0x00f2ff : 0xff3dc8, 0, h - 0.5, 0, 12, 0.34);
      worldGroup.add(ag);
    }

    const bM = new THREE.MeshStandardMaterial({ map: windowTex, emissiveMap: windowTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.98, roughness: 0.32, metalness: 0.58 });
    let hIdx = 0;
    for (let i = 0; i < N; i += 10) {
      const s = samples[i];
      for (const side of [-1, 1]) {
        if (rand() < 0.24) continue;
        const p = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF + 18 + rand() * 36));
        if (samples.some((sp, j) => j % 16 === 0 && sp.pos.distanceTo(p) < ROAD_HALF + 12)) continue;
        const w = 13 + rand() * 14, d = 13 + rand() * 14, h = 48 + rand() * 115, isC = rand() > 0.5;
        addM(worldGroup, new THREE.BoxGeometry(w, h, d), bM, p.x, track.def.groundY + h * 0.5, p.z);
        addM(worldGroup, new THREE.BoxGeometry(w + 0.6, 1.1, d + 0.6), isC ? cM : pM, p.x, track.def.groundY + h + 0.5, p.z);
        addM(worldGroup, new THREE.CylinderGeometry(0.12, 0.38, 16, 6), frM, p.x, track.def.groundY + h + 8.5, p.z);
        addHalo(worldGroup, sparkTex, isC ? 0x00f2ff : 0xff2a6d, p.x, track.def.groundY + h + 16.5, p.z, 7.5, 0.72);
        if (hIdx % 2 === 0) {
          const signY = s.pos.y + 16 + (hIdx % 3) * 5, toT = new THREE.Vector3().subVectors(s.pos, p).setY(0).normalize();
          const sign = addM(worldGroup, new THREE.PlaneGeometry(16, 4.4), new THREE.MeshBasicMaterial({ map: hTex[(hIdx / 2) % 3 | 0], transparent: true, opacity: 0.96, side: THREE.DoubleSide }), p.x + toT.x * w * 0.56, signY, p.z + toT.z * d * 0.56);
          sign.lookAt(s.pos.x, signY, s.pos.z);
        }
        hIdx++;
      }
    }
  } else if (id === 2) {
    // === BIOME 2: ALPINE AURORA PASS ===
    const rkM = std(0x384b6b, 0.82, { flatShading: true }), snM = std(0xf0f9ff, 0.42, { flatShading: true });
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2, d = 235 + rand() * 145, mg = new THREE.Group();
      mg.position.set(75 + Math.cos(a) * d, track.def.groundY, Math.sin(a) * d);
      for (let sub = 0; sub < 3; sub++) {
        const h = (sub ? 68 : 115) + rand() * 72, r = (sub ? 34 : 54) + rand() * 28, ox = sub === 0 ? 0 : (sub === 1 ? -28 : 28), oz = sub ? (rand() - 0.5) * 28 : 0;
        addM(mg, new THREE.ConeGeometry(r, h, 7), rkM, ox, h * 0.48, oz);
        addM(mg, new THREE.ConeGeometry(r * 0.48, h * 0.45, 7), snM, ox, h * 0.77, oz);
      }
      worldGroup.add(mg);
    }

    const timM = std(0x6b4226, 0.8), cwM = new THREE.MeshBasicMaterial({ color: 0xffd269 });
    for (const [sOff, side] of [[-18, -1], [14, -1], [-12, 1]]) {
      const f = sampleTrack(track, (sOff + track.totalLength) % track.totalLength), cg = new THREE.Group();
      cg.position.copy(f.pos).addScaledVector(f.right, side * (ROAD_HALF + 10.5));
      cg.position.y = Math.max(track.def.groundY, f.pos.y - 4.2);
      cg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate()));
      addM(cg, new THREE.BoxGeometry(9.2, 6.2, 11.5), timM, 0, 3.1, 0);
      addM(cg, new THREE.ConeGeometry(8.6, 4.8, 4), snM, 0, 8.4, 0, 0, Math.PI * 0.25);
      for (const wz of [-2.8, 2.8]) {
        addM(cg, new THREE.PlaneGeometry(2.6, 2), cwM, -side * 4.65, 3.6, wz, 0, side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
        addHalo(cg, sparkTex, 0xffc65c, -side * 5.4, 3.6, wz, 5.5, 0.45);
      }
      addM(cg, new THREE.PlaneGeometry(4.4, 2.2), cwM, 0, 3.6, 5.82);
      addHalo(cg, sparkTex, 0xffc65c, 0, 3.6, 6.4, 6.2, 0.5);
      worldGroup.add(cg);
    }

    const trM = std(0x4b3424, 0.9), piM = std(0x165a47, 0.68, { flatShading: true });
    for (let i = 22; i < N - 22; i += 8) {
      const s = samples[i], p = s.pos.clone().addScaledVector(s.right, (i % 16 === 0 ? -1 : 1) * (ROAD_HALF + 8 + rand() * 14)), tg = new THREE.Group();
      tg.position.set(p.x, Math.max(track.def.groundY, s.pos.y - 3.5), p.z); tg.scale.setScalar(0.88 + rand() * 0.6);
      addM(tg, new THREE.CylinderGeometry(0.45, 0.6, 3.2, 6), trM, 0, 1.6, 0);
      for (let t = 0; t < 3; t++) {
        addM(tg, new THREE.ConeGeometry(3.4 - t * 0.72, 4.4, 7), piM, 0, 4.2 + t * 2.5, 0);
        addM(tg, new THREE.ConeGeometry(2.2 - t * 0.45, 1.9, 7), snM, 0, 5.6 + t * 2.5, 0);
      }
      worldGroup.add(tg);
    }

    const iceM = std(0x7ef7ff, 0.15, { emissive: new THREE.Color(0x30c9ff), emissiveIntensity: 0.85, transparent: true, opacity: 0.82 });
    for (let i = 40; i < N - 30; i += 64) {
      const s = samples[i], ig = new THREE.Group(); ig.position.copy(s.pos);
      ig.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(s.right, s.up, s.tangent.clone().negate()));
      addM(ig, new THREE.TorusGeometry(ROAD_HALF + 2.2, 0.85, 6, 18, Math.PI), iceM);
      worldGroup.add(ig);
    }
  } else if (id === 3) {
    // === BIOME 3: CALDERA MAGMA RUN ===
    const basM = std(0x2d1e22, 0.84, { flatShading: true }), flowM = new THREE.MeshBasicMaterial({ color: 0xff7b1c }), coreM = new THREE.MeshBasicMaterial({ color: 0xffe066 });
    for (let i = 0; i < N; i += 12) {
      const s = samples[i], p = s.pos.clone().addScaledVector(s.right, (i % 24 === 0 ? -1 : 1) * (ROAD_HALF + 11 + rand() * 24));
      if (samples.some((sp, j) => j % 18 === 0 && sp.pos.distanceTo(p) < ROAD_HALF + 9)) continue;
      const cg = new THREE.Group(), hMain = 26 + rand() * 38;
      cg.position.set(p.x, track.def.groundY, p.z); cg.lookAt(s.pos.x, track.def.groundY, s.pos.z);
      for (let c = 0; c < 3; c++) {
        const ch = c === 0 ? hMain : hMain * (0.55 + rand() * 0.3), cr = (c === 0 ? 5.2 : 3.4) + rand() * 2.5;
        addM(cg, new THREE.CylinderGeometry(cr * 0.65, cr, ch, 6), basM, c === 0 ? 0 : (c === 1 ? -cr * 1.1 : cr * 1.1), ch * 0.5, (rand() - 0.5) * 3);
      }
      const fh = hMain * 0.84;
      addM(cg, new THREE.BoxGeometry(2.8, fh, 1.4), flowM, 0, fh * 0.5, 4.4);
      addM(cg, new THREE.BoxGeometry(1.25, fh, 1.6), coreM, 0, fh * 0.5, 4.48);
      addHalo(cg, sparkTex, 0xff7b1c, 0, 3.5, 5.0, 22, 0.78);
      worldGroup.add(cg);
    }

    const ironM = std(0x3b2220, 0.6, { emissive: new THREE.Color(0x5c1804), emissiveIntensity: 0.6, metalness: 0.55 });
    for (let i = 48; i < N - 30; i += 64) {
      const s = samples[i], vg = new THREE.Group(); vg.position.copy(s.pos);
      vg.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(s.right, s.up, s.tangent.clone().negate()));
      addM(vg, new THREE.TorusGeometry(ROAD_HALF + 2.8, 0.9, 6, 18, Math.PI), ironM);
      addM(vg, new THREE.TorusGeometry(ROAD_HALF + 2.0, 0.3, 6, 18, Math.PI), flowM);
      worldGroup.add(vg);
    }
  }
}
