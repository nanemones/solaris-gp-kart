// Solaris GP: Apex — 3D WebGL Renderer, Road/Shortcut Builder, Bloom Halos, Rain Mist & Ghost Kart

import { buildBiomeLandmarks, buildBiomeSkyFeatures } from './biomes3d.js';
import { createSculptedKartMesh, updateKartMeshVisuals } from './karts3d.js';
import { createBoostChevronShader, createMoltenLavaShader, createOceanWaveShader } from './shaders.js';
import * as T from './textures.js';
import { ROAD_HALF, ROAD_WIDTH, sampleTrack, trackToWorld } from './tracks.js';

const THREE = window.THREE;
const rng32 = (s) => { let a = (s >>> 0) || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const addM = (p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (rx || ry || rz) o.rotation.set(rx, ry, rz); p.add(o); return o; };
const basisQ = (f) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate()));

function createSpinBadgeTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(12,16,32,0.88)'; ctx.beginPath(); ctx.roundRect(10, 10, 236, 76, 38); ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#ffd24c'; ctx.stroke();
  ctx.font = '900 44px "Impact","Arial Black",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe45e'; ctx.fillText('★ 360° SPIN!', 128, 50);
  const tex = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class World3DRenderer {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(1280, 720, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    if (THREE.SRGBColorSpace) this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1280 / 720, 0.3, 1400);
    this.camPos = new THREE.Vector3(0, 12, 20); this.camLook = new THREE.Vector3(0, 6, -20);
    this.camInit = false; this.camShake = 0; this.camFov = 62; this.camRoll = 0;

    this.sparkTex = T.createSparkTexture();
    this.finishTex = T.createFinishLineTexture();
    this.questionTex = T.createQuestionMarkTexture();
    this.shortcutTex = T.createHologramSignTexture('» SHORTCUT »', '#ffd24c', '#00f2ff');
    this.crowdTex = T.createGrandstandCrowdTexture();
    this.windowTex = T.createBuildingWindowTexture('#00f2ff', '#ff3dc8');
    this.spinTex = createSpinBadgeTexture();
    this.boostSh = createBoostChevronShader(0x00f2ff, 0xffd24c);
    this.scSh = createBoostChevronShader(0xffd24c, 0x00f2ff);
    this.shaders = [this.boostSh, this.scSh];

    this.worldG = new THREE.Group(); this.kartsG = new THREE.Group(); this.dynG = new THREE.Group();
    this.scene.add(this.worldG, this.kartsG, this.dynG);

    this.hemi = new THREE.HemisphereLight(0x88ccff, 0x443322, 1);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 2.35);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { near: 10, far: 260, left: -85, right: 85, top: 85, bottom: -85 });
    this.sun.shadow.bias = -0.0005;
    this.rim = new THREE.DirectionalLight(0x66ccff, 0.85); this.rim.position.set(-80, 45, 90);
    this.pLight = new THREE.PointLight(0xffaa33, 0, 28, 1.6);
    this.scene.add(this.hemi, this.sun, this.sun.target, this.rim, this.pLight);

    this.builtKey = null; this.kartRigs = []; this.ghostRig = null; this.spinBadges = [];
    this.crates = []; this.gLights = []; this.gHalos = [];
    this.orbM = new Map(); this.orbArcs = new Map(); this.mineM = new Map(); this.empM = new Map();

    const slG = new THREE.CylinderGeometry(0.16, 0.68, 1, 12, 1, true); slG.rotateX(Math.PI * 0.5);
    this.slipM = new THREE.Mesh(slG, new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.slipM.visible = false; this.dynG.add(this.slipM);

    this.sparks = Array.from({ length: 150 }, () => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTex, color: 0xffd24c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.visible = false; this.dynG.add(sp);
      return { sp, vel: new THREE.Vector3(), life: 0, maxLife: 0.36, size: 0.8 };
    });

    this.weather = null; this.wType = 'none'; this.confettiOn = false;
    const cCols = [0xff4d6d, 0xffd24c, 0x00f2ff, 0x34d399, 0xff3dc8, 0xffffff, 0x7b61ff];
    const cG = new THREE.PlaneGeometry(0.46, 0.26);
    this.confetti = Array.from({ length: 160 }, (_, i) => {
      const m = new THREE.Mesh(cG, new THREE.MeshBasicMaterial({ color: cCols[i % 7], side: THREE.DoubleSide }));
      m.visible = false; this.dynG.add(m);
      return { m, vel: new THREE.Vector3(), rv: new THREE.Vector3() };
    });
  }

  resize(w, h) { if (!w || !h) return; this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

  spawnSpark(pos, vel, col, sz = 0.8, life = 0.34, op = 1) {
    for (const p of this.sparks) if (p.life <= 0) {
      p.sp.position.copy(pos); p.sp.material.color.setHex(col); p.sp.material.opacity = op;
      p.sp.scale.setScalar(sz); p.sp.visible = true; p.vel.copy(vel); p.life = p.maxLife = life; p.size = sz; return;
    }
  }

  triggerConfetti(cPos) {
    this.confettiOn = true; const r = rng32(4242);
    for (const c of this.confetti) {
      c.m.visible = true; c.m.position.set(cPos.x + (r() - 0.5) * 26, cPos.y + 3 + r() * 14, cPos.z + (r() - 0.5) * 28);
      c.m.rotation.set(r() * 6, r() * 6, r() * 6);
      c.vel.set((r() - 0.5) * 3.5, -2.4 - r() * 3.2, (r() - 0.5) * 3.5); c.rv.set((r() - 0.5) * 7, (r() - 0.5) * 7, (r() - 0.5) * 7);
    }
  }

  buildWorld(track, isFin = false) {
    const key = `${track.def.id}_${track.mirror ? 1 : 0}_${isFin ? 1 : 0}`;
    if (this.builtKey === key) return;
    this.builtKey = key; this.camInit = false; this.confettiOn = false;
    for (const c of this.confetti) c.m.visible = false;
    while (this.worldG.children.length) this.worldG.remove(this.worldG.children[0]);
    this.crates = []; this.gLights = []; this.gHalos = []; this.shaders = [this.boostSh, this.scSh];

    const def = track.def;
    this.scene.fog = new THREE.Fog(def.fogColor, def.fogNear, def.fogFar);
    this.hemi.color.setHex(def.ambientSky); this.hemi.groundColor.setHex(def.ambientGround); this.hemi.intensity = def.ambientIntensity;
    this.sun.color.setHex(def.sunColor); this.sun.intensity = def.sunIntensity;
    this.rim.color.setHex(def.id === 1 ? 0xff3dc8 : (def.id === 3 ? 0xff6a1a : 0x70d6ff));
    this.rim.intensity = def.id === 1 ? 1.25 : 0.85;

    addM(this.worldG, new THREE.SphereGeometry(680, 32, 24), new THREE.MeshBasicMaterial({ map: T.createSkyDomeTexture(def.id), side: THREE.BackSide, fog: false, depthWrite: false }));
    buildBiomeSkyFeatures(this.worldG, def, this.sparkTex, this.shaders);

    const gG = new THREE.PlaneGeometry(1600, 1600); gG.rotateX(-Math.PI * 0.5);
    const gMat = def.groundType === 'ocean' ? createOceanWaveShader()
      : def.groundType === 'lava' ? createMoltenLavaShader()
      : def.groundType === 'snow' ? new THREE.MeshStandardMaterial({ map: T.createSnowGroundTexture(), color: 0xdcf0ff, roughness: 0.62, metalness: 0.08 })
      : new THREE.MeshStandardMaterial({ color: 0x070a18, roughness: 0.24, metalness: 0.68 });
    if (gMat.uniforms) this.shaders.push(gMat);
    addM(this.worldG, gG, gMat, 0, def.groundY, 0).receiveShadow = true;

    this.buildRoadAndKerbs(track);
    this.buildShortcutRamps(track);
    this.buildGantry(track, isFin);
    this.buildPadsGatesCrates(track);
    buildBiomeLandmarks(this.worldG, track, { sparkTex: this.sparkTex, crowdTex: this.crowdTex, windowTex: this.windowTex });
    this.buildWeather(def.weather);
  }

  buildRoadAndKerbs(track) {
    const N = track.sampleCount, S = track.samples, id = track.def.id, step = track.totalLength / N;
    const rP = [], rN = [], rU = [], rI = [], cLP = [], cLU = [], cRP = [], cRU = [], dP = [], dI = [], rlP = [], rrP = [];
    for (let i = 0; i <= N; i++) {
      const s = S[i % N], v = (i * step) / 16, cv = (i * step) / 6;
      const pt = (dr, du = 0) => s.pos.clone().addScaledVector(s.right, dr).addScaledVector(s.up, du);
      const pL = pt(-ROAD_HALF), pR = pt(ROAD_HALF);
      rP.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z); rN.push(s.up.x, s.up.y, s.up.z, s.up.x, s.up.y, s.up.z); rU.push(0, v, 1, v);
      const cLI = pt(-ROAD_HALF + 0.05, 0.05), cLO = pt(-(ROAD_HALF + 1.45), 0.3), cRI = pt(ROAD_HALF - 0.05, 0.05), cRO = pt(ROAD_HALF + 1.45, 0.3);
      cLP.push(cLO.x, cLO.y, cLO.z, cLI.x, cLI.y, cLI.z); cLU.push(0, cv, 1, cv);
      cRP.push(cRI.x, cRI.y, cRI.z, cRO.x, cRO.y, cRO.z); cRU.push(0, cv, 1, cv);
      const d1 = pt(-(ROAD_HALF + 1.55), 0.3), d2 = pt(-(ROAD_HALF + 1.1), -1.65), d3 = pt(ROAD_HALF + 1.1, -1.65), d4 = pt(ROAD_HALF + 1.55, 0.3);
      dP.push(d1.x, d1.y, d1.z, d2.x, d2.y, d2.z, d3.x, d3.y, d3.z, d4.x, d4.y, d4.z);
      const l1 = pt(-(ROAD_HALF + 1.48), 0.36), l2 = pt(-(ROAD_HALF + 1.48), 1.02), r1 = pt(ROAD_HALF + 1.48, 0.36), r2 = pt(ROAD_HALF + 1.48, 1.02);
      rlP.push(l1.x, l1.y, l1.z, l2.x, l2.y, l2.z); rrP.push(r1.x, r1.y, r1.z, r2.x, r2.y, r2.z);
      if (i < N) {
        const b = i * 2, db = i * 4;
        rI.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        dI.push(db, db + 1, db + 4, db + 1, db + 5, db + 4, db + 1, db + 2, db + 5, db + 2, db + 6, db + 5, db + 2, db + 3, db + 6, db + 3, db + 7, db + 6);
      }
    }
    const strip = (p, u, idx, mat, norm = null) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      if (norm) g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
      if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
      g.setIndex(idx); if (!norm) g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; this.worldG.add(m); return m;
    };
    strip(rP, rU, rI, new THREE.MeshStandardMaterial({ map: T.createRoadTexture(id), roughnessMap: T.createRoadRoughnessTexture(id), roughness: id === 1 ? 0.18 : (id === 2 ? 0.44 : 0.62), metalness: id === 1 ? 0.48 : 0.14 }), rN);
    const cMat = new THREE.MeshStandardMaterial({ map: T.createCurbTexture(id), roughness: 0.4, metalness: 0.14, emissive: new THREE.Color(id === 1 ? 0x280d3d : (id === 3 ? 0x3a1400 : 0x160a0a)), emissiveIntensity: id === 1 ? 0.7 : 0.26 });
    strip(cLP, cLU, rI, cMat); strip(cRP, cRU, rI, cMat);
    strip(dP, null, dI, new THREE.MeshStandardMaterial({ color: [0xdcd5c9, 0x181f36, 0x7b92b2, 0x261a1c][id % 4], roughness: 0.72, metalness: 0.2, side: THREE.DoubleSide }));
    const rc = [[0xffffff, 0xffbe2e], [0x00f2ff, 0xff3dc8], [0x8ef7ff, 0x70ffd6], [0xff6a1a, 0xffd24c]][id % 4];
    for (const [pa, hex] of [[rlP, rc[0]], [rrP, rc[1]]]) strip(pa, null, rI, new THREE.MeshStandardMaterial({ color: hex, emissive: new THREE.Color(hex), emissiveIntensity: id === 0 ? 0.3 : 1.15, roughness: 0.26, metalness: 0.5, side: THREE.DoubleSide }));

    const pMat = new THREE.MeshStandardMaterial({ color: id === 0 ? 0xcfc7bc : (id === 3 ? 0x2d1f21 : 0x2a344c), roughness: 0.8, metalness: 0.15 });
    for (let i = 0; i < N; i += 22) {
      const s = S[i], h = s.pos.y - track.def.groundY;
      if (h > 4.2) for (const side of [-ROAD_HALF * 0.62, ROAD_HALF * 0.62]) {
        const b = s.pos.clone().addScaledVector(s.right, side);
        addM(this.worldG, new THREE.CylinderGeometry(0.95, 1.25, h - 1.6, 8), pMat, b.x, track.def.groundY + (h - 1.6) * 0.5 - 0.1, b.z);
      }
    }
  }

  buildShortcutRamps(track) {
    const sM = new THREE.MeshStandardMaterial({ map: this.shortcutTex, emissiveMap: this.shortcutTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 1.1, roughness: 0.24 });
    const pM = new THREE.MeshStandardMaterial({ color: 0x162038, metalness: 0.72, roughness: 0.28 }), gM = new THREE.MeshBasicMaterial({ color: 0xffd24c });
    for (const sc of track.shortcuts) {
      const rh = new THREE.Group(); rh.position.copy(sc.rampPos); rh.quaternion.copy(basisQ(sc.rampFrame));
      addM(rh, new THREE.BoxGeometry(4.8, 0.35, 10.5), this.scSh, 0, 0.92, -1.8, 0.21);
      for (const sx of [-2.6, 2.6]) { addM(rh, new THREE.BoxGeometry(0.32, 6.2, 0.42), pM, sx, 3.1, -0.5); addM(rh, new THREE.BoxGeometry(0.14, 5.8, 0.48), gM, sx, 3.1, -0.5); }
      addM(rh, new THREE.BoxGeometry(5.8, 1.35, 0.28), pM, 0, 6.2, -0.5);
      addM(rh, new THREE.PlaneGeometry(5.5, 1.2), sM, 0, 6.2, -0.34);
      addM(rh, new THREE.PlaneGeometry(5.5, 1.2), sM, 0, 6.2, -0.66, 0, Math.PI);
      this.worldG.add(rh);

      const pts = sc.pathPoints, dP = [], dU = [], dI = [], up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], tan = new THREE.Vector3().subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
        const r = new THREE.Vector3().crossVectors(tan, up).normalize();
        const a = p.clone().addScaledVector(r, -2.6), b = p.clone().addScaledVector(r, 2.6);
        dP.push(a.x, a.y + 0.22, a.z, b.x, b.y + 0.22, b.z); dU.push(0, i * 0.35, 1, i * 0.35);
        if (i < pts.length - 1) { const k = i * 2; dI.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(dP, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(dU, 2));
      g.setIndex(dI); g.computeVertexNormals();
      this.worldG.add(new THREE.Mesh(g, this.scSh));
    }
  }

  buildGantry(track, isFin) {
    const f = sampleTrack(track, 0), g = new THREE.Group(); g.position.copy(f.pos); g.quaternion.copy(basisQ(f));
    addM(g, new THREE.PlaneGeometry(ROAD_WIDTH, 5.2), new THREE.MeshStandardMaterial({ map: this.finishTex, roughness: 0.45 }), 0, 0.05, 0, -Math.PI * 0.5);
    const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
    for (let s = 0; s < 8; s++) addM(g, new THREE.PlaneGeometry(2.7, 0.28), gm, (s % 2 === 0 ? -3.4 : 3.4) * (track.mirror ? -1 : 1), 0.06, 7 + Math.floor(s / 2) * 6.8, -Math.PI * 0.5);

    const tM = new THREE.MeshStandardMaterial({ color: 0x182236, metalness: 0.68, roughness: 0.3 });
    const aM = new THREE.MeshStandardMaterial({ color: track.def.accent, emissive: new THREE.Color(track.def.accent), emissiveIntensity: 0.95, roughness: 0.25 });
    for (const s of [-1, 1]) {
      const x = s * (ROAD_HALF + 2.4);
      addM(g, new THREE.BoxGeometry(1.6, 13.5, 2.1), tM, x, 6.75, 0).castShadow = true;
      addM(g, new THREE.BoxGeometry(0.32, 12.8, 2.25), aM, x - s * 0.72, 6.6, 0);
      addM(g, new THREE.CylinderGeometry(0.12, 0.28, 3.4, 8), aM, x, 15, 0);
    }
    const bw = ROAD_WIDTH + 6.4, bTex = T.createGantryBannerTexture(isFin ? '★ FINISH ★' : 'SOLARIS GP', track.def.name, track.def.accent);
    const sM = new THREE.MeshStandardMaterial({ map: bTex, emissiveMap: bTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 1, roughness: 0.28 });
    addM(g, new THREE.BoxGeometry(bw, 3.6, 1.8), tM, 0, 11.4, 0);
    addM(g, new THREE.PlaneGeometry(bw - 0.6, 3.25), sM, 0, 11.4, 0.94);
    addM(g, new THREE.PlaneGeometry(bw - 0.6, 3.25), sM, 0, 11.4, -0.94, 0, Math.PI);
    addM(g, new THREE.BoxGeometry(8.6, 1.35, 1), tM, 0, 8.9, 0.55);

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x223322, emissive: new THREE.Color(0x22ff88), emissiveIntensity: 0.2, roughness: 0.2 });
      addM(g, new THREE.SphereGeometry(0.46, 14, 14), mat, -3 + i * 2, 8.9, 1.05);
      const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTex, color: 0x22ff88, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
      h.position.set(-3 + i * 2, 8.9, 1.25); h.scale.set(2.4, 2.4, 1); g.add(h);
      this.gLights.push(mat); this.gHalos.push(h.material);
    }
    this.worldG.add(g);
  }

  buildPadsGatesCrates(track) {
    for (const pad of track.boostPads) {
      const { worldPos, frame } = trackToWorld(track, pad.s, pad.d, 0.08), h = new THREE.Group();
      h.position.copy(worldPos); h.quaternion.copy(basisQ(frame));
      addM(h, new THREE.PlaneGeometry(pad.width, pad.length), this.boostSh, 0, 0, 0, -Math.PI * 0.5);
      this.worldG.add(h);
    }
    const rM = new THREE.MeshStandardMaterial({ color: 0xffd24c, emissive: new THREE.Color(0xffaa1d), emissiveIntensity: 1.85, roughness: 0.2, metalness: 0.6 });
    const iM = new THREE.MeshBasicMaterial({ color: 0x00f2ff, transparent: true, opacity: 0.58, blending: THREE.AdditiveBlending });
    for (const gate of track.apexGates) {
      const f = sampleTrack(track, gate.s), g = new THREE.Group(); g.position.copy(f.pos); g.quaternion.copy(basisQ(f));
      addM(g, new THREE.TorusGeometry(ROAD_HALF + 1.2, 0.42, 12, 36, Math.PI), rM, 0, 0.5, 0);
      addM(g, new THREE.TorusGeometry(ROAD_HALF + 0.55, 0.2, 10, 32, Math.PI), iM, 0, 0.5, 0);
      this.worldG.add(g);
    }
    const bG = new THREE.BoxGeometry(1.85, 1.85, 1.85), cG = new THREE.OctahedronGeometry(1.6, 0);
    const bM = new THREE.MeshStandardMaterial({ map: this.questionTex, emissiveMap: this.questionTex, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.88, roughness: 0.16, metalness: 0.35 });
    const cM = new THREE.MeshBasicMaterial({ color: 0x00f2ff, wireframe: true, transparent: true, opacity: 0.65 });
    for (const cr of track.itemCrates) {
      const { worldPos } = trackToWorld(track, cr.s, cr.d, 1.75), holder = new THREE.Group(); holder.position.copy(worldPos);
      const core = addM(holder, bG, bM), cage = addM(holder, cG, cM);
      this.worldG.add(holder); this.crates.push({ holder, core, cage, basePos: worldPos.clone(), data: cr });
    }
  }

  buildWeather(type) {
    if (this.weather) { this.scene.remove(this.weather); this.weather = null; }
    this.wType = type; if (type === 'none') return;
    const r = rng32(5150);
    if (type === 'rain') {
      const pos = new Float32Array(420 * 6);
      for (let i = 0; i < 420; i++) { const x = (r() - 0.5) * 84, y = r() * 38, z = (r() - 0.5) * 84, j = i * 6; pos.set([x, y, z, x - 0.35, y - 2.4, z], j); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.weather = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x90f0ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending }));
    } else {
      const pos = new Float32Array(520 * 3);
      for (let i = 0; i < 520; i++) pos.set([(r() - 0.5) * 95, r() * 44, (r() - 0.5) * 95], i * 3);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.weather = new THREE.Points(g, new THREE.PointsMaterial({ map: this.sparkTex, color: type === 'snow' ? 0xffffff : 0xff9b38, size: type === 'snow' ? 0.58 : 0.72, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    }
    this.scene.add(this.weather);
  }

  getKartTransform(track, k) {
    if (!k.activeShortcut) return trackToWorld(track, k.s, k.d, k.h);
    const sc = k.activeShortcut, u = Math.max(0, Math.min(1, k.shortcutT));
    const pos = sc.spline.getPointAt(u), tan = sc.spline.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
    pos.y += k.h;
    return { worldPos: pos, frame: { pos, tangent: tan, right, up: new THREE.Vector3().crossVectors(right, tan).normalize(), bank: 0, curvature: 0 } };
  }

  render(race, dt = 0.016) {
    const track = race.track, t = race.elapsedAnim;
    this.buildWorld(track, race.isShowcase && race.showcaseType === 'finish');
    if (this.kartRigs.length !== race.karts.length || this.kartRigs[0]?.liveryKey !== `${race.karts[0].primary}_${race.karts[0].secondary}`) {
      while (this.kartsG.children.length) this.kartsG.remove(this.kartsG.children[0]);
      this.kartRigs = race.karts.map((k) => { const r = createSculptedKartMesh(k, false); this.kartsG.add(r.root); return r; });
      this.spinBadges = race.karts.map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.spinTex, transparent: true, depthTest: false })); s.scale.set(3.8, 1.42, 1); s.visible = false; this.kartsG.add(s); return s; });
      this.ghostRig = createSculptedKartMesh(race.karts[0], true); this.ghostRig.root.visible = false; this.kartsG.add(this.ghostRig.root);
    }

    for (const sh of this.shaders) if (sh.uniforms?.uTime) sh.uniforms.uTime.value = t;
    while (race.events.length) {
      const ev = race.events.shift();
      if (ev.type === 'shake') this.camShake = Math.max(this.camShake, ev.strength);
      else if (ev.type === 'confetti') this.triggerConfetti(this.getKartTransform(track, race.player).worldPos);
    }

    this.gLights.forEach((m, i) => {
      const h = this.gHalos[i], cd = race.phase === 'countdown', c = race.countdownTimer;
      const hex = !cd ? 0x22ff88 : c > 2.1 ? 0xff2a2a : c > 1.1 ? 0xff9f1c : 0xffd24c;
      const on = !cd || (c > 2.1 ? i < 1 : c > 1.1 ? i < 3 : true);
      m.emissive.setHex(hex); m.emissiveIntensity = on ? 3.2 : 0.2; h.color.setHex(hex); h.opacity = on ? 0.62 : 0;
    });

    for (const c of this.crates) {
      c.holder.visible = c.data.respawnTimer <= 0;
      if (c.holder.visible) { c.holder.position.y = c.basePos.y + Math.sin(t * 3.1 + c.data.id) * 0.28; c.core.rotation.set(Math.sin(t * 1.2 + c.data.id) * 0.35, t * 1.8 + c.data.id, 0); c.cage.rotation.set(0, -t * 2.2, t * 1.5); }
    }

    race.karts.forEach((k, i) => {
      const { worldPos, frame } = this.getKartTransform(track, k);
      updateKartMeshVisuals(this.kartRigs[i], k, worldPos, frame, t, race);
      this.spinBadges[i].visible = k.spinTimer > 0;
      if (k.spinTimer > 0) this.spinBadges[i].position.copy(worldPos).add(new THREE.Vector3(0, 3.45, 0));
      if (!race.isShowcase && ((k.isDrifting && k.driftTier > 0) || k.overdriveTimer > 0)) {
        const col = k.overdriveTimer > 0 ? 0xffd24c : [0, 0x00f2ff, 0xffd24c, 0xff3dc8][k.driftTier];
        for (const side of [-1.1, 1.1]) {
          const sp = worldPos.clone().addScaledVector(frame.right, side).addScaledVector(frame.tangent, -1.35).addScaledVector(frame.up, 0.26);
          const vel = frame.tangent.clone().multiplyScalar(-10 - Math.random() * 12).addScaledVector(frame.right, side * (3 + Math.random() * 5)).addScaledVector(frame.up, 2.4 + Math.random() * 4);
          this.spawnSpark(sp, vel, col, k.driftTier === 3 ? 0.85 : 0.65, 0.32);
          if (track.def.id === 1) this.spawnSpark(sp, vel.clone().multiplyScalar(0.6), 0xd8f8ff, 1.35, 0.42, 0.38);
        }
      }
    });

    const gs = race.getGhostSample();
    if (this.ghostRig) {
      this.ghostRig.root.visible = !!gs;
      if (gs) { const { worldPos, frame } = trackToWorld(track, gs.s, gs.d, 0.05); this.ghostRig.root.position.copy(worldPos); this.ghostRig.root.quaternion.copy(basisQ(frame)); }
    }
    if (race.isShowcase && (race.showcaseType === 'drift' || race.showcaseType === 'items')) this.seedSparks(race);

    const p = race.player, pW = this.getKartTransform(track, p);
    if (p.slipstreamTarget !== null && race.karts[p.slipstreamTarget]) {
      const a = pW.worldPos.clone().add(new THREE.Vector3(0, 0.85, 0)), b = this.getKartTransform(track, race.karts[p.slipstreamTarget]).worldPos.clone().add(new THREE.Vector3(0, 0.85, 0));
      const d = a.distanceTo(b); this.slipM.visible = d > 3 && d < 42;
      if (this.slipM.visible) { this.slipM.position.lerpVectors(a, b, 0.5); this.slipM.lookAt(b); this.slipM.scale.set(1, 1, d); }
    } else this.slipM.visible = false;

    this.syncItems(race, t);
    for (const s of this.sparks) if (s.life > 0) { s.life -= dt; if (s.life <= 0) s.sp.visible = false; else { s.sp.position.addScaledVector(s.vel, dt); s.vel.y -= 11 * dt; s.sp.material.opacity = s.life / s.maxLife; } }
    if (this.confettiOn) for (const c of this.confetti) { c.m.position.addScaledVector(c.vel, dt); c.m.rotation.x += c.rv.x * dt; c.m.rotation.y += c.rv.y * dt; }

    const sd = track.def.sunDir;
    this.sun.position.set(pW.worldPos.x + sd[0] * 0.55, pW.worldPos.y + sd[1] * 0.85, pW.worldPos.z + sd[2] * 0.55);
    this.sun.target.position.copy(pW.worldPos); this.sun.target.updateMatrixWorld();
    this.pLight.position.copy(pW.worldPos).add(new THREE.Vector3(0, 1.8, 0));
    this.pLight.intensity = p.overdriveTimer > 0 ? 4.2 : (p.boostTimer > 0 ? 3.2 : (track.def.id === 1 ? 1.4 : 0));
    this.pLight.color.setHex(p.overdriveTimer > 0 ? 0xffbe2e : (p.driftTier === 3 ? 0xff3dc8 : 0x00f2ff));

    this.stepWeather(pW.worldPos, dt);
    this.stepCamera(race, pW, dt);
    this.renderer.render(this.scene, this.camera);
  }

  seedSparks(race) {
    const { worldPos, frame } = this.getKartTransform(race.track, race.player), isD = race.showcaseType === 'drift', r = rng32(isD ? 777 : 888);
    const cols = isD ? [0xff3dc8, 0x00f2ff, 0xffd24c, 0xdff9ff] : [0xffd24c, 0xff8c1a, 0x00f2ff];
    for (let k = 0; k < 78; k++) {
      const s = this.sparks[k], back = 1.35 + r() * 7.6, mist = isD && k % 4 === 3;
      s.sp.position.copy(worldPos).addScaledVector(frame.right, (k % 2 ? 1.24 : -1.24) + (isD ? back * 0.44 : 0) + (r() - 0.5) * 1.45).addScaledVector(frame.tangent, -back).addScaledVector(frame.up, 0.22 + Math.pow(r(), 1.25) * 1.9);
      s.sp.material.color.setHex(mist ? 0xd8f8ff : cols[k % cols.length]); s.sp.material.opacity = mist ? 0.34 : Math.max(0.35, 0.98 - (back / 8.5) * 0.55);
      s.sp.scale.setScalar(mist ? 1.45 + r() * 0.8 : 0.52 + r() * 0.65); s.sp.visible = true; s.life = 0.25;
    }
  }

  syncItems(race, t) {
    const tr = race.track, aO = new Set(), aM = new Set(), aE = new Set();
    for (const o of race.orbs) {
      aO.add(o.id); let m = this.orbM.get(o.id);
      if (!m) {
        m = new THREE.Group(); addM(m, new THREE.SphereGeometry(0.72, 16, 16), new THREE.MeshBasicMaterial({ color: 0xeaffff }));
        const r1 = addM(m, new THREE.TorusGeometry(1.42, 0.12, 10, 28), new THREE.MeshBasicMaterial({ color: 0x00f2ff }));
        const r2 = addM(m, new THREE.TorusGeometry(1.42, 0.12, 10, 28), new THREE.MeshBasicMaterial({ color: 0xff3dc8 }), 0, 0, 0, Math.PI * 0.5);
        const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.sparkTex, color: 0x00f2ff, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
        fl.scale.set(3.5, 3.5, 1); m.add(fl); m.userData = { r1, r2 }; this.dynG.add(m); this.orbM.set(o.id, m);
      }
      const { worldPos } = trackToWorld(tr, o.s, o.d, 1.55 + Math.sin(t * 8) * 0.14);
      m.position.copy(worldPos); m.userData.r1.rotation.y = t * 7.5; m.userData.r2.rotation.z = -t * 6.8;
      const old = this.orbArcs.get(o.id); if (old) { this.dynG.remove(old); old.geometry.dispose(); this.orbArcs.delete(o.id); }
      if (o.targetIndex !== null && race.karts[o.targetIndex]) {
        const tgt = this.getKartTransform(tr, race.karts[o.targetIndex]).worldPos.clone().add(new THREE.Vector3(0, 1.6, 0));
        const mid = new THREE.Vector3().lerpVectors(worldPos, tgt, 0.5); mid.y += 3.5;
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(worldPos, mid, tgt), 20, 0.22, 8, false), new THREE.MeshBasicMaterial({ color: 0x00f2ff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending }));
        this.dynG.add(tube); this.orbArcs.set(o.id, tube);
      }
    }
    for (const [id, m] of this.orbM) if (!aO.has(id)) { this.dynG.remove(m); this.orbM.delete(id); const a = this.orbArcs.get(id); if (a) { this.dynG.remove(a); a.geometry.dispose(); this.orbArcs.delete(id); } }

    for (const mi of race.mines) {
      aM.add(mi.id); let m = this.mineM.get(mi.id);
      if (!m) { m = new THREE.Group(); addM(m, new THREE.OctahedronGeometry(0.95, 0), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: new THREE.Color(0x00b4ff), emissiveIntensity: 1.4, roughness: 0.15 }), 0, 0.85, 0); addM(m, new THREE.TorusGeometry(1.25, 0.11, 8, 24), new THREE.MeshBasicMaterial({ color: 0x99f6ff, blending: THREE.AdditiveBlending }), 0, 0.15, 0, Math.PI * 0.5); this.dynG.add(m); this.mineM.set(mi.id, m); }
      m.position.copy(trackToWorld(tr, mi.s, mi.d, 0.1).worldPos); m.rotation.y = t * 2.5;
    }
    for (const [id, m] of this.mineM) if (!aM.has(id)) { this.dynG.remove(m); this.mineM.delete(id); }

    for (const rg of race.empRings) {
      aE.add(rg.id); let m = this.empM.get(rg.id);
      if (!m) { m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 10, 48), new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); this.dynG.add(m); this.empM.set(rg.id, m); }
      const { worldPos, frame } = trackToWorld(tr, rg.s, rg.d, 0.85); m.position.copy(worldPos); m.quaternion.copy(basisQ(frame)); m.rotateX(Math.PI * 0.5); m.scale.setScalar(rg.radius);
    }
    for (const [id, m] of this.empM) if (!aE.has(id)) { this.dynG.remove(m); this.empM.delete(id); }
  }

  stepWeather(c, dt) {
    if (!this.weather) return;
    this.weather.position.set(c.x, c.y - 4, c.z);
    const pos = this.weather.geometry.attributes.position, a = pos.array;
    if (this.wType === 'rain') { for (let i = 0; i < a.length; i += 6) { a[i + 1] -= 48 * dt; a[i + 4] -= 48 * dt; if (a[i + 1] < 0) { a[i + 1] += 38; a[i + 4] += 38; } } pos.needsUpdate = true; return; }
    const vy = this.wType === 'snow' ? -6.5 : 8.5;
    for (let i = 0; i < a.length; i += 3) { a[i + 1] += vy * dt; if (this.wType === 'embers') { a[i] += Math.sin(a[i + 1] * 0.3) * dt * 2.4; if (a[i + 1] > 42) a[i + 1] = 0; } else if (a[i + 1] < 0) a[i + 1] = 42; }
    pos.needsUpdate = true;
  }

  stepCamera(race, pW, dt) {
    const t = race.elapsedAnim, p = race.player, f = pW.frame;
    if (race.phase === 'title') {
      const foc = sampleTrack(race.track, race.track.totalLength - 12).pos, a = 0.45 + Math.sin(t * 0.25) * 0.42;
      this.camera.position.set(foc.x + Math.sin(a) * 26, foc.y + 10.5 + Math.sin(t * 0.4) * 1.5, foc.z + Math.cos(a) * 26);
      this.camera.lookAt(foc.x, foc.y + 3.2, foc.z - 16); this.camera.fov = 58; this.camera.updateProjectionMatrix(); return;
    }
    if (race.phase === 'finished' && !race.isShowcase) {
      const a = t * 0.55; this.camera.position.set(pW.worldPos.x + Math.sin(a) * 10.5, pW.worldPos.y + 4.2, pW.worldPos.z + Math.cos(a) * 10.5);
      this.camera.lookAt(pW.worldPos.x, pW.worldPos.y + 1.4, pW.worldPos.z); return;
    }
    const cfg = race.isShowcase ? ({ grid: [11.4, 5.1, 28, -0.5, 1.9], drift: [9.2, 3.9, 19, -1.6, 1.55], items: [9, 3.85, 18, -0.8, 1.55], finish: [9.4, 3.8, 26, 2.4, 3.6] }[race.showcaseType] || [8.9, 3.7, 16, 0, 1.55]) : [8.9, 3.7, 16, p.isDrifting ? p.driftDir * 1.25 : 0, 1.55];
    const dPos = pW.worldPos.clone().addScaledVector(f.tangent, -cfg[0]).addScaledVector(f.up, cfg[1]).addScaledVector(f.right, cfg[3]);
    const dLook = pW.worldPos.clone().addScaledVector(f.tangent, cfg[2]).addScaledVector(f.up, cfg[4]);
    if (!this.camInit || race.isShowcase) { this.camPos.copy(dPos); this.camLook.copy(dLook); this.camInit = true; }
    else { this.camPos.lerp(dPos, Math.min(1, dt * 8.5)); this.camLook.lerp(dLook, Math.min(1, dt * 11)); }

    const tFov = 62 + Math.min(1.4, p.speed / 88) * 8 + (p.overdriveTimer > 0 ? 11 : (p.boostTimer > 0 ? 8 : 0));
    this.camFov += (tFov - this.camFov) * (race.isShowcase ? 1 : Math.min(1, dt * 7));
    this.camera.fov = this.camFov; this.camera.updateProjectionMatrix();
    let sx = 0, sy = 0; if (this.camShake > 0.01) { sx = (Math.random() - 0.5) * this.camShake; sy = (Math.random() - 0.5) * this.camShake; this.camShake *= Math.pow(0.05, dt); }
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z); this.camera.lookAt(this.camLook);
    this.camRoll += ((-p.bodyRoll * 0.45 + f.bank * 0.35) - this.camRoll) * (race.isShowcase ? 1 : Math.min(1, dt * 7));
    this.camera.rotateZ(this.camRoll);
  }
}
