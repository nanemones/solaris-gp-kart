// Solaris GP: Apex — 4-Biome 3D WebGL World Renderer, Shortcut Jump Ramps & Telegraphed Item Arcs

import { createSculptedKartMesh, updateKartMeshVisuals } from './karts3d.js';
import {
  createAuroraSkyShader,
  createBoostChevronShader,
  createMoltenLavaShader,
  createOceanWaveShader,
} from './shaders.js';
import {
  createBuildingWindowTexture,
  createCurbTexture,
  createFinishLineTexture,
  createGantryBannerTexture,
  createGrandstandCrowdTexture,
  createQuestionMarkTexture,
  createRoadRoughnessTexture,
  createRoadTexture,
  createShortcutSignTexture,
  createSkyDomeTexture,
  createSnowGroundTexture,
  createSparkTexture,
} from './textures.js';
import { ROAD_HALF, ROAD_WIDTH, sampleTrack, trackToWorld } from './tracks.js';

const THREE = window.THREE;

function seededRand(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createSpinBadgeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(12, 16, 32, 0.86)';
  ctx.beginPath();
  ctx.roundRect(10, 10, 236, 76, 38);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#ffd24c';
  ctx.stroke();
  ctx.font = '900 44px "Impact", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe45e';
  ctx.fillText('★ 360° SPIN!', 128, 50);
  const tex = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class World3DRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(1280, 720, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    if (THREE.SRGBColorSpace) this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1280 / 720, 0.3, 1400);

    this.camPos = new THREE.Vector3(0, 12, 20);
    this.camLook = new THREE.Vector3(0, 6, -20);
    this.camInitialized = false;
    this.camShake = 0;
    this.camFov = 62;
    this.camRoll = 0;

    // Shared textures & shaders
    this.sparkTex = createSparkTexture();
    this.finishTex = createFinishLineTexture();
    this.questionTex = createQuestionMarkTexture();
    this.shortcutSignTex = createShortcutSignTexture();
    this.crowdTex = createGrandstandCrowdTexture();
    this.windowTex = createBuildingWindowTexture('#00f2ff', '#ff3dc8');
    this.spinBadgeTex = createSpinBadgeTexture();

    this.boostShader = createBoostChevronShader(0x00f2ff, 0xffd24c);
    this.shortcutRampShader = createBoostChevronShader(0xffd24c, 0x00f2ff);
    this.animatedShaders = [this.boostShader, this.shortcutRampShader];

    this.worldGroup = new THREE.Group();
    this.kartsGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.worldGroup, this.kartsGroup, this.dynamicGroup);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight(0x88ccff, 0x443322, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const sc = 85;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight, this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x66ccff, 0.8);
    this.rimLight.position.set(-80, 45, 90);
    this.scene.add(this.rimLight);

    this.playerLight = new THREE.PointLight(0xffaa33, 0, 26, 1.6);
    this.scene.add(this.playerLight);

    this.builtTrackKey = null;
    this.kartRigs = [];
    this.spinBadges = [];
    this.crateMeshes = [];
    this.gantryLights = [];
    this.lighthouseBeacon = null;

    this.orbMeshes = new Map();
    this.orbArcMeshes = new Map();
    this.mineMeshes = new Map();
    this.empMeshes = new Map();

    this.slipstreamMesh = this.createSlipstreamMesh();
    this.dynamicGroup.add(this.slipstreamMesh);

    this.sparks = [];
    this.initSparkPool(140);

    this.weatherSystem = null;
    this.weatherType = 'none';

    this.confetti = [];
    this.confettiActive = false;
    this.initConfettiPool(160);
  }

  resize(width, height) {
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  createSlipstreamMesh() {
    const geom = new THREE.CylinderGeometry(0.16, 0.68, 1.0, 12, 1, true);
    geom.rotateX(Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd24c,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.visible = false;
    return mesh;
  }

  initSparkPool(count) {
    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.sparkTex,
          color: 0xffd24c,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sprite.visible = false;
      this.dynamicGroup.add(sprite);
      this.sparks.push({ sprite, vel: new THREE.Vector3(), life: 0, maxLife: 0.36, size: 0.8 });
    }
  }

  spawnSpark(pos, vel, colorHex, size = 0.8, maxLife = 0.34) {
    for (const p of this.sparks) {
      if (p.life <= 0) {
        p.sprite.position.copy(pos);
        p.sprite.material.color.setHex(colorHex);
        p.sprite.material.opacity = 1;
        p.sprite.scale.setScalar(size);
        p.sprite.visible = true;
        p.vel.copy(vel);
        p.life = maxLife;
        p.maxLife = maxLife;
        p.size = size;
        return;
      }
    }
  }

  initConfettiPool(count) {
    const colors = [0xff4d6d, 0xffd24c, 0x00f2ff, 0x34d399, 0xff3dc8, 0xffffff, 0x7b61ff];
    const geom = new THREE.PlaneGeometry(0.46, 0.26);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide }));
      mesh.visible = false;
      this.dynamicGroup.add(mesh);
      this.confetti.push({ mesh, vel: new THREE.Vector3(), rotVel: new THREE.Vector3() });
    }
  }

  triggerConfetti(centerPos) {
    this.confettiActive = true;
    const rand = seededRand(4242);
    for (const c of this.confetti) {
      c.mesh.visible = true;
      c.mesh.position.set(
        centerPos.x + (rand() - 0.5) * 26,
        centerPos.y + 3 + rand() * 14,
        centerPos.z + (rand() - 0.5) * 28
      );
      c.mesh.rotation.set(rand() * 6, rand() * 6, rand() * 6);
      c.vel.set((rand() - 0.5) * 3.5, -2.4 - rand() * 3.2, (rand() - 0.5) * 3.5);
      c.rotVel.set((rand() - 0.5) * 7, (rand() - 0.5) * 7, (rand() - 0.5) * 7);
    }
  }

  clearGroup(group) {
    while (group.children.length > 0) group.remove(group.children[0]);
  }

  buildWorld(track) {
    const key = `${track.def.id}_${track.mirror ? 1 : 0}`;
    if (this.builtTrackKey === key) return;
    this.builtTrackKey = key;
    this.camInitialized = false;
    this.confettiActive = false;
    for (const c of this.confetti) c.mesh.visible = false;

    this.clearGroup(this.worldGroup);
    this.crateMeshes = [];
    this.gantryLights = [];
    this.lighthouseBeacon = null;
    this.animatedShaders = [this.boostShader, this.shortcutRampShader];

    const def = track.def;
    const biomeId = def.id;

    this.scene.fog = new THREE.Fog(def.fogColor, def.fogNear, def.fogFar);
    this.hemiLight.color.setHex(def.ambientSky);
    this.hemiLight.groundColor.setHex(def.ambientGround);
    this.hemiLight.intensity = def.ambientIntensity;
    this.sunLight.color.setHex(def.sunColor);
    this.sunLight.intensity = def.sunIntensity;
    this.rimLight.color.setHex(biomeId === 1 ? 0xff3dc8 : (biomeId === 3 ? 0xff6a1a : 0x70d6ff));
    this.rimLight.intensity = biomeId === 1 ? 1.2 : 0.78;

    this.buildSkyAndBackdrop(def);
    this.buildGroundPlane(def);
    this.buildRoadMesh(track);
    this.buildShortcutRamps(track);
    this.buildStartGantry(track);
    this.buildBoostPads(track);
    this.buildApexGates(track);
    this.buildItemCrates(track);
    this.buildBiomeScenery(track);
    this.buildWeather(def.weather);
  }

  buildSkyAndBackdrop(def) {
    const skyTex = createSkyDomeTexture(def.id);
    const skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(680, 32, 24),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    this.worldGroup.add(skyMesh);

    if (def.id === 0) {
      const sunGroup = new THREE.Group();
      sunGroup.position.set(22, 68, -460);
      sunGroup.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 24), new THREE.MeshBasicMaterial({ color: 0xfff5c8, fog: false })));
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.sparkTex,
          color: 0xffa63d,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          fog: false,
          depthWrite: false,
        })
      );
      halo.scale.set(260, 260, 1);
      sunGroup.add(halo);
      this.worldGroup.add(sunGroup);

      const rand = seededRand(101);
      const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffe2c4, transparent: true, opacity: 0.52, fog: false });
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        const dist = 340 + rand() * 140;
        const cg = new THREE.Group();
        cg.position.set(Math.cos(ang) * dist, 74 + rand() * 72, Math.sin(ang) * dist);
        for (let p = 0; p < 3; p++) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(14 + rand() * 14, 10, 8), cloudMat);
          puff.scale.set(1.85, 0.52, 1.1);
          puff.position.set((p - 1) * 18, (rand() - 0.5) * 6, (rand() - 0.5) * 10);
          cg.add(puff);
        }
        this.worldGroup.add(cg);
      }
    } else if (def.id === 2) {
      // Custom GLSL Shimmering Aurora Borealis Curtains sweeping right across upper sky!
      const ribbonDefs = [
        { y: 66, r: 270, h: 72, cA: 0x24ffbe, cB: 0x3ef0ff, phase: 0.2 },
        { y: 88, r: 315, h: 78, cA: 0x4effc8, cB: 0x9b5cff, phase: 1.7 },
      ];
      for (const cfg of ribbonDefs) {
        const segs = 72;
        const geom = new THREE.PlaneGeometry(cfg.r * 3.1, cfg.h, segs, 1);
        const pos = geom.attributes.position;
        for (let i = 0; i <= segs; i++) {
          const frac = i / segs;
          const ang = -Math.PI * 1.05 + frac * Math.PI * 1.45;
          const wave = Math.sin(frac * 9 + cfg.phase) * 24;
          const x = Math.cos(ang) * (cfg.r + wave);
          const z = Math.sin(ang) * (cfg.r + wave) - 55;
          pos.setXYZ(i, x, cfg.y + cfg.h * 0.5, z);
          pos.setXYZ(i + segs + 1, x, cfg.y - cfg.h * 0.5, z);
        }
        geom.computeVertexNormals();
        const mat = createAuroraSkyShader(cfg.cA, cfg.cB);
        this.animatedShaders.push(mat);
        this.worldGroup.add(new THREE.Mesh(geom, mat));
      }

      const moon = new THREE.Mesh(new THREE.SphereGeometry(24, 20, 20), new THREE.MeshBasicMaterial({ color: 0xe6f8ff, fog: false }));
      moon.position.set(110, 108, -380);
      this.worldGroup.add(moon);
    } else if (def.id === 3) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(165, 220, 9),
        new THREE.MeshStandardMaterial({ color: 0x1d1014, roughness: 0.95 })
      );
      cone.position.set(-150, 75, -430);
      this.worldGroup.add(cone);

      const craterGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.sparkTex,
          color: 0xff5a12,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          fog: false,
          depthWrite: false,
        })
      );
      craterGlow.position.set(-150, 185, -430);
      craterGlow.scale.set(220, 160, 1);
      this.worldGroup.add(craterGlow);
    }
  }

  buildGroundPlane(def) {
    const geom = new THREE.PlaneGeometry(1600, 1600);
    geom.rotateX(-Math.PI * 0.5);
    let mat;

    if (def.groundType === 'ocean') {
      mat = createOceanWaveShader();
      this.animatedShaders.push(mat);
    } else if (def.groundType === 'lava') {
      mat = createMoltenLavaShader();
      this.animatedShaders.push(mat);
    } else if (def.groundType === 'snow') {
      mat = new THREE.MeshStandardMaterial({
        map: createSnowGroundTexture(),
        color: 0xd8ecff,
        roughness: 0.65,
        metalness: 0.08,
      });
    } else {
      mat = new THREE.MeshStandardMaterial({ color: 0x070a18, roughness: 0.25, metalness: 0.65 });
    }

    const ground = new THREE.Mesh(geom, mat);
    ground.position.y = def.groundY;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);
  }

  buildRoadMesh(track) {
    const N = track.sampleCount;
    const samples = track.samples;
    const biomeId = track.def.id;

    const roadPos = [], roadNorm = [], roadUv = [], roadIdx = [];
    const curbLPos = [], curbLUv = [], curbRPos = [], curbRUv = [], curbIdx = [];
    const deckPos = [], deckIdx = [];
    const railLPos = [], railRPos = [], railIdx = [];
    const vSpacing = track.totalLength / N;

    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      const vCoord = (i * vSpacing) / 16.0;
      const curbV = (i * vSpacing) / 6.0;

      const pL = s.pos.clone().addScaledVector(s.right, -ROAD_HALF);
      const pR = s.pos.clone().addScaledVector(s.right, ROAD_HALF);
      roadPos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      roadNorm.push(s.up.x, s.up.y, s.up.z, s.up.x, s.up.y, s.up.z);
      roadUv.push(0, vCoord, 1, vCoord);

      // Bold, raised high-contrast racing kerbs on BOTH edges
      const cLInner = s.pos.clone().addScaledVector(s.right, -ROAD_HALF + 0.05).addScaledVector(s.up, 0.05);
      const cLOuter = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.45)).addScaledVector(s.up, 0.30);
      curbLPos.push(cLOuter.x, cLOuter.y, cLOuter.z, cLInner.x, cLInner.y, cLInner.z);
      curbLUv.push(0, curbV, 1, curbV);

      const cRInner = s.pos.clone().addScaledVector(s.right, ROAD_HALF - 0.05).addScaledVector(s.up, 0.05);
      const cROuter = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.45).addScaledVector(s.up, 0.30);
      curbRPos.push(cRInner.x, cRInner.y, cRInner.z, cROuter.x, cROuter.y, cROuter.z);
      curbRUv.push(0, curbV, 1, curbV);

      const dLTop = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.55)).addScaledVector(s.up, 0.30);
      const dLBot = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.1)).addScaledVector(s.up, -1.65);
      const dRBot = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.1).addScaledVector(s.up, -1.65);
      const dRTop = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.55).addScaledVector(s.up, 0.30);
      deckPos.push(dLTop.x, dLTop.y, dLTop.z, dLBot.x, dLBot.y, dLBot.z, dRBot.x, dRBot.y, dRBot.z, dRTop.x, dRTop.y, dRTop.z);

      const rLBot = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.48)).addScaledVector(s.up, 0.36);
      const rLTop = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.48)).addScaledVector(s.up, 1.02);
      railLPos.push(rLBot.x, rLBot.y, rLBot.z, rLTop.x, rLTop.y, rLTop.z);

      const rRBot = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.48).addScaledVector(s.up, 0.36);
      const rRTop = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.48).addScaledVector(s.up, 1.02);
      railRPos.push(rRBot.x, rRBot.y, rRBot.z, rRTop.x, rRTop.y, rRTop.z);

      if (i < N) {
        const b = i * 2;
        roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        curbIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        railIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        const db = i * 4;
        deckIdx.push(db, db + 1, db + 4, db + 1, db + 5, db + 4);
        deckIdx.push(db + 1, db + 2, db + 5, db + 2, db + 6, db + 5);
        deckIdx.push(db + 2, db + 3, db + 6, db + 3, db + 7, db + 6);
      }
    }

    const roadGeom = new THREE.BufferGeometry();
    roadGeom.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
    roadGeom.setAttribute('normal', new THREE.Float32BufferAttribute(roadNorm, 3));
    roadGeom.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
    roadGeom.setIndex(roadIdx);

    const roadMesh = new THREE.Mesh(
      roadGeom,
      new THREE.MeshStandardMaterial({
        map: createRoadTexture(biomeId),
        roughnessMap: createRoadRoughnessTexture(biomeId),
        roughness: biomeId === 1 ? 0.22 : (biomeId === 2 ? 0.5 : 0.72),
        metalness: biomeId === 1 ? 0.42 : 0.1,
      })
    );
    roadMesh.receiveShadow = true;
    this.worldGroup.add(roadMesh);

    const curbMat = new THREE.MeshStandardMaterial({
      map: createCurbTexture(biomeId),
      roughness: 0.42,
      metalness: 0.12,
      emissive: biomeId === 1 ? new THREE.Color(0x280d3d) : (biomeId === 3 ? new THREE.Color(0x3a1400) : new THREE.Color(0x160a0a)),
      emissiveIntensity: biomeId === 1 ? 0.65 : 0.25,
    });
    for (const [posArr, uvArr] of [[curbLPos, curbLUv], [curbRPos, curbRUv]]) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
      g.setIndex(curbIdx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, curbMat);
      m.receiveShadow = true;
      this.worldGroup.add(m);
    }

    const deckGeom = new THREE.BufferGeometry();
    deckGeom.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
    deckGeom.setIndex(deckIdx);
    deckGeom.computeVertexNormals();
    const deckColors = [0xdcd5c9, 0x181f36, 0x7b92b2, 0x261a1c];
    const deckMesh = new THREE.Mesh(
      deckGeom,
      new THREE.MeshStandardMaterial({ color: deckColors[biomeId % 4], roughness: 0.75, metalness: 0.18, side: THREE.DoubleSide })
    );
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    this.worldGroup.add(deckMesh);

    const railColorL = [0xffffff, 0x00f2ff, 0x8ef7ff, 0xff6a1a][biomeId % 4];
    const railColorR = [0xffbe2e, 0xff3dc8, 0x70ffd6, 0xffd24c][biomeId % 4];
    const makeRail = (posArr, hex) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      g.setIndex(railIdx);
      g.computeVertexNormals();
      this.worldGroup.add(
        new THREE.Mesh(
          g,
          new THREE.MeshStandardMaterial({
            color: hex,
            emissive: new THREE.Color(hex),
            emissiveIntensity: biomeId === 0 ? 0.28 : 1.15,
            roughness: 0.28,
            metalness: 0.5,
            side: THREE.DoubleSide,
          })
        )
      );
    };
    makeRail(railLPos, railColorL);
    makeRail(railRPos, railColorR);

    // Bridge support piers cleanly seated underneath the viaduct deck
    const pillarMat = new THREE.MeshStandardMaterial({
      color: biomeId === 0 ? 0xcfc7bc : (biomeId === 3 ? 0x2d1f21 : 0x2a344c),
      roughness: 0.8,
      metalness: 0.15,
    });
    for (let i = 0; i < N; i += 22) {
      const s = samples[i];
      const h = s.pos.y - track.def.groundY;
      if (h > 4.2) {
        const pillarH = h - 1.6;
        for (const side of [-ROAD_HALF * 0.62, ROAD_HALF * 0.62]) {
          const base = s.pos.clone().addScaledVector(s.right, side);
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, pillarH, 8), pillarMat);
          pillar.position.set(base.x, track.def.groundY + pillarH * 0.5 - 0.1, base.z);
          this.worldGroup.add(pillar);
        }
      }
    }
  }

  // Build glowing 3D Shortcut Jump Ramps, Elevated Shortcut Bridges & Holographic '» SHORTCUT »' Sign Arches!
  buildShortcutRamps(track) {
    const signMat = new THREE.MeshStandardMaterial({
      map: this.shortcutSignTex,
      emissiveMap: this.shortcutSignTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.05,
      roughness: 0.25,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x162038, metalness: 0.72, roughness: 0.28 });
    const railGoldMat = new THREE.MeshBasicMaterial({ color: 0xffd24c });

    for (const sc of track.shortcuts) {
      const f = sc.rampFrame;
      const basis = new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate());
      const rampHolder = new THREE.Group();
      rampHolder.position.copy(sc.rampPos);
      rampHolder.quaternion.setFromRotationMatrix(basis);

      // Sloped glowing boost launch ramp with GLSL scrolling gold/cyan chevrons!
      const rampPlate = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.35, 10.5), this.shortcutRampShader);
      rampPlate.position.set(0, 0.92, -1.8);
      rampPlate.rotation.x = 0.21;
      rampHolder.add(rampPlate);

      // Twin glowing gold side pylons + overhead '» SHORTCUT »' sign arch!
      for (const sx of [-2.6, 2.6]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.42), postMat);
        post.position.set(sx, 3.1, -0.5);
        rampHolder.add(post);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.8, 0.48), railGoldMat);
        strip.position.set(sx, 3.1, -0.5);
        rampHolder.add(strip);
      }

      const signBoard = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.35, 0.28), postMat);
      signBoard.position.set(0, 6.2, -0.5);
      rampHolder.add(signBoard);

      const signFront = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.2), signMat);
      signFront.position.set(0, 6.2, -0.34);
      rampHolder.add(signFront);

      const signBack = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.2), signMat);
      signBack.rotation.y = Math.PI;
      signBack.position.set(0, 6.2, -0.66);
      rampHolder.add(signBack);

      this.worldGroup.add(rampHolder);

      // Elevated glowing shortcut bridge ribbon arcing across the inside corner!
      const pts = sc.pathPoints;
      const deckPos = [], deckUv = [], deckIdx = [];
      const halfW = 2.6;
      const worldUp = new THREE.Vector3(0, 1, 0);

      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)];
        const next = pts[Math.min(pts.length - 1, i + 1)];
        const tan = new THREE.Vector3().subVectors(next, prev).normalize();
        const right = new THREE.Vector3().crossVectors(tan, worldUp).normalize();
        const pL = p.clone().addScaledVector(right, -halfW).add(new THREE.Vector3(0, 0.22, 0));
        const pR = p.clone().addScaledVector(right, halfW).add(new THREE.Vector3(0, 0.22, 0));
        deckPos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
        deckUv.push(0, i * 0.35, 1, i * 0.35);
        if (i < pts.length - 1) {
          const b = i * 2;
          deckIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const scGeom = new THREE.BufferGeometry();
      scGeom.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
      scGeom.setAttribute('uv', new THREE.Float32BufferAttribute(deckUv, 2));
      scGeom.setIndex(deckIdx);
      scGeom.computeVertexNormals();
      const scBridge = new THREE.Mesh(scGeom, this.shortcutRampShader);
      this.worldGroup.add(scBridge);
    }
  }

  buildStartGantry(track) {
    const f = sampleTrack(track, 0);
    const basis = new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate());
    const group = new THREE.Group();
    group.position.copy(f.pos);
    group.quaternion.setFromRotationMatrix(basis);

    const lineMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, 4.8),
      new THREE.MeshStandardMaterial({ map: this.finishTex, roughness: 0.5 })
    );
    lineMesh.rotation.x = -Math.PI * 0.5;
    lineMesh.position.y = 0.05;
    group.add(lineMesh);

    const gridMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
    for (let slot = 0; slot < 8; slot++) {
      const row = Math.floor(slot / 2);
      const col = slot % 2;
      const d = (col === 0 ? -3.4 : 3.4) * (track.mirror ? -1 : 1);
      const zOff = 8.5 + row * 6.8;
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 0.28), gridMat);
      bar.rotation.x = -Math.PI * 0.5;
      bar.position.set(d, 0.06, zOff - 1.5);
      group.add(bar);
    }

    const towerMat = new THREE.MeshStandardMaterial({ color: 0x182236, metalness: 0.68, roughness: 0.3 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: track.def.accent,
      emissive: new THREE.Color(track.def.accent),
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    for (const side of [-1, 1]) {
      const x = side * (ROAD_HALF + 2.4);
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.6, 13.5, 2.1), towerMat);
      col.position.set(x, 6.75, 0);
      col.castShadow = true;
      group.add(col);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 12.8, 2.25), accentMat);
      stripe.position.set(x - side * 0.72, 6.6, 0);
      group.add(stripe);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 3.4, 8), accentMat);
      spire.position.set(x, 15.0, 0);
      group.add(spire);
    }

    const bridgeW = ROAD_WIDTH + 6.4;
    const bannerTex = createGantryBannerTexture(track.def.name, track.def.accent);
    const bridgeBody = new THREE.Mesh(new THREE.BoxGeometry(bridgeW, 3.6, 1.8), towerMat);
    bridgeBody.position.set(0, 11.4, 0);
    bridgeBody.castShadow = true;
    group.add(bridgeBody);

    const signMat = new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissiveMap: bannerTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.95,
      roughness: 0.3,
    });
    const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(bridgeW - 0.6, 3.25), signMat);
    frontSign.position.set(0, 11.4, 0.94);
    group.add(frontSign);

    const backSign = new THREE.Mesh(new THREE.PlaneGeometry(bridgeW - 0.6, 3.25), signMat);
    backSign.rotation.y = Math.PI;
    backSign.position.set(0, 11.4, -0.94);
    group.add(backSign);

    const podHousing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.35, 1.0), towerMat);
    podHousing.position.set(0, 8.9, 0.55);
    group.add(podHousing);

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x223322,
        emissive: new THREE.Color(0x22ff88),
        emissiveIntensity: 0.2,
        roughness: 0.2,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 14), mat);
      bulb.position.set(-3.0 + i * 2.0, 8.9, 1.05);
      group.add(bulb);
      this.gantryLights.push(mat);
    }

    this.worldGroup.add(group);
  }

  buildBoostPads(track) {
    for (const pad of track.boostPads) {
      const { worldPos, frame } = trackToWorld(track, pad.s, pad.d, 0.08);
      const basis = new THREE.Matrix4().makeBasis(frame.right, frame.up, frame.tangent.clone().negate());
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pad.width, pad.length), this.boostShader);
      mesh.rotation.x = -Math.PI * 0.5;
      const holder = new THREE.Group();
      holder.position.copy(worldPos);
      holder.quaternion.setFromRotationMatrix(basis);
      holder.add(mesh);
      this.worldGroup.add(holder);
    }
  }

  buildApexGates(track) {
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffd24c,
      emissive: new THREE.Color(0xffaa1d),
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.6,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x00f2ff,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x162036, metalness: 0.7, roughness: 0.3 });

    for (const gate of track.apexGates) {
      const f = sampleTrack(track, gate.s);
      const basis = new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate());
      const group = new THREE.Group();
      group.position.copy(f.pos);
      group.quaternion.setFromRotationMatrix(basis);

      const radius = ROAD_HALF + 1.2;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.42, 12, 36, Math.PI), ringMat);
      arch.position.y = 0.5;
      group.add(arch);

      const inner = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.65, 0.2, 10, 32, Math.PI), innerMat);
      inner.position.y = 0.5;
      group.add(inner);

      for (const side of [-1, 1]) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 1.8), postMat);
        base.position.set(side * radius, 1.1, 0);
        group.add(base);
      }
      this.worldGroup.add(group);
    }
  }

  buildItemCrates(track) {
    const boxGeom = new THREE.BoxGeometry(1.85, 1.85, 1.85);
    const boxMat = new THREE.MeshStandardMaterial({
      map: this.questionTex,
      emissiveMap: this.questionTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.85,
      roughness: 0.16,
      metalness: 0.35,
    });
    const cageGeom = new THREE.OctahedronGeometry(1.6, 0);
    const cageMat = new THREE.MeshBasicMaterial({ color: 0x00f2ff, wireframe: true, transparent: true, opacity: 0.65 });

    for (const crate of track.itemCrates) {
      const { worldPos } = trackToWorld(track, crate.s, crate.d, 1.75);
      const holder = new THREE.Group();
      holder.position.copy(worldPos);
      const core = new THREE.Mesh(boxGeom, boxMat);
      const cage = new THREE.Mesh(cageGeom, cageMat);
      holder.add(core, cage);
      this.worldGroup.add(holder);
      this.crateMeshes.push({ holder, core, cage, basePos: worldPos.clone(), data: crate });
    }
  }

  buildBiomeScenery(track) {
    const biomeId = track.def.id;
    const N = track.sampleCount;
    const samples = track.samples;
    const rand = seededRand(300 + biomeId * 71);

    if (biomeId === 0) {
      // Sunset Marina Viaduct: Architectural bleachers on left, sparkling ocean + palms + yachts on right, lighthouse ahead!
      const concreteMat = new THREE.MeshStandardMaterial({ color: 0xebe6dd, roughness: 0.55 });
      const seatStepMat = new THREE.MeshStandardMaterial({ color: 0x1d2940, roughness: 0.65 });
      const crowdPlaneMat = new THREE.MeshStandardMaterial({ map: this.crowdTex, roughness: 0.72 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.35, metalness: 0.22 });
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x263248, roughness: 0.35, metalness: 0.7 });

      for (const sVal of [-26, -3, 20]) {
        const f = sampleTrack(track, (sVal + track.totalLength) % track.totalLength);
        const basis = new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate());
        const g = new THREE.Group();
        const p = f.pos.clone().addScaledVector(f.right, -(ROAD_HALF + 7.2));
        g.position.copy(p);
        g.quaternion.setFromRotationMatrix(basis);

        const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.0, 2.2, 19.6), concreteMat);
        plinth.position.set(-2.2, -0.3, 0);
        g.add(plinth);
        for (let step = 0; step < 4; step++) {
          const riser = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.05, 19.2), seatStepMat);
          riser.position.set(1.4 - step * 1.9, 1.3 + step * 1.05, 0);
          g.add(riser);
        }
        const crowdFace = new THREE.Mesh(new THREE.PlaneGeometry(19.0, 5.2), crowdPlaneMat);
        crowdFace.position.set(-1.3, 3.25, 0);
        crowdFace.rotation.order = 'YXZ';
        crowdFace.rotation.y = Math.PI * 0.5;
        crowdFace.rotation.x = -0.52;
        g.add(crowdFace);

        for (const zCol of [-8.2, 0, 8.2]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 7.6, 8), steelMat);
          col.position.set(-5.8, 4.6, zCol);
          g.add(col);
        }
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.42, 20.0), roofMat);
        canopy.position.set(-1.8, 8.2, 0);
        canopy.rotation.z = -0.14;
        g.add(canopy);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 20.1), concreteMat);
        trim.position.set(2.9, 7.55, 0);
        g.add(trim);
        this.worldGroup.add(g);
      }

      // Coastal Lighthouse
      const lhGroup = new THREE.Group();
      lhGroup.position.set(-34, track.def.groundY, -134);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(14, 1), new THREE.MeshStandardMaterial({ color: 0x6b6058, roughness: 0.92 }));
      rock.scale.set(1.35, 0.72, 1.25);
      rock.position.y = 4;
      lhGroup.add(rock);

      const stripeCols = [0xef233c, 0xffffff, 0xef233c, 0xffffff, 0xef233c];
      for (let i = 0; i < stripeCols.length; i++) {
        const seg = new THREE.Mesh(
          new THREE.CylinderGeometry(3.8 - i * 0.34, 4.15 - i * 0.34, 6.2, 16),
          new THREE.MeshStandardMaterial({ color: stripeCols[i], roughness: 0.42 })
        );
        seg.position.y = 10.5 + i * 6.2;
        lhGroup.add(seg);
      }
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.2, 14), new THREE.MeshBasicMaterial({ color: 0xfff0a0 }));
      lantern.position.y = 42.2;
      lhGroup.add(lantern);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(3.0, 3.4, 14), new THREE.MeshStandardMaterial({ color: 0xd90429, roughness: 0.4 }));
      cap.position.y = 45.4;
      lhGroup.add(cap);
      this.worldGroup.add(lhGroup);

      // Lush 3D Palm Trees & Yachts
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a5a36, roughness: 0.88 });
      const frondMat = new THREE.MeshStandardMaterial({ color: 0x1ea84a, roughness: 0.52, side: THREE.DoubleSide });
      const buildPalm = (x, y, z, scale = 1.0) => {
        const pg = new THREE.Group();
        pg.position.set(x, y, z);
        pg.scale.setScalar(scale);
        const lean = (rand() - 0.5) * 0.28;
        for (let t = 0; t < 4; t++) {
          const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.32 - t * 0.04, 0.44 - t * 0.04, 2.7, 7), trunkMat);
          seg.position.set(t * lean * 0.9, 1.35 + t * 2.5, 0);
          seg.rotation.z = -lean * (t + 1) * 0.24;
          pg.add(seg);
        }
        const topPos = new THREE.Vector3(3 * lean * 0.9, 11.0, 0);
        for (let f = 0; f < 8; f++) {
          const a = (f / 8) * Math.PI * 2 + rand() * 0.25;
          const frond = new THREE.Mesh(new THREE.ConeGeometry(1.15, 5.8, 4), frondMat);
          frond.scale.set(1.0, 1.0, 0.2);
          frond.position.copy(topPos);
          frond.rotation.set(1.24, a, 0);
          frond.translateY(2.4);
          pg.add(frond);
        }
        this.worldGroup.add(pg);
      };

      for (const [px, py, pz] of [[ROAD_HALF + 7.2, 2.0, 8], [ROAD_HALF + 8.5, 2.0, -32], [ROAD_HALF + 9.5, 2.2, -92], [-(ROAD_HALF + 8.5), 2.0, -68]]) {
        buildPalm(px, py, pz, 1.1 + rand() * 0.2);
      }
      for (let i = 44; i < N - 36; i += 18) {
        const s = samples[i];
        const side = i % 36 === 0 ? -1 : 1;
        const p = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF + 8.5 + rand() * 8));
        buildPalm(p.x, track.def.groundY + 1.2, p.z, 1.1 + rand() * 0.35);
      }

      const hullMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
      const sailMat = new THREE.MeshStandardMaterial({ color: 0xfff8e8, roughness: 0.45, side: THREE.DoubleSide });
      for (const [yx, yz] of [[34, -46], [52, -104], [28, -142], [72, -155], [-52, -82], [95, -55], [72, 48]]) {
        const yg = new THREE.Group();
        yg.position.set(yx, track.def.groundY + 0.7, yz);
        yg.rotation.y = rand() * Math.PI * 2;
        const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 9.8), hullMat);
        const sail = new THREE.Mesh(new THREE.ConeGeometry(3.8, 12.2, 3), sailMat);
        sail.scale.set(0.16, 1, 1);
        sail.position.set(0, 6.8, -0.5);
        yg.add(hull, sail);
        this.worldGroup.add(yg);
      }
    } else if (biomeId === 1) {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x101628, metalness: 0.75, roughness: 0.25 });
      const cyanNeon = new THREE.MeshBasicMaterial({ color: 0x00f2ff });
      const pinkNeon = new THREE.MeshBasicMaterial({ color: 0xff3dc8 });

      for (let i = 16; i < N - 14; i += 16) {
        const s = samples[i];
        const basis = new THREE.Matrix4().makeBasis(s.right, s.up, s.tangent.clone().negate());
        const ag = new THREE.Group();
        ag.position.copy(s.pos);
        ag.quaternion.setFromRotationMatrix(basis);

        const glowMat = (i / 16) % 2 === 0 ? cyanNeon : pinkNeon;
        const archW = ROAD_WIDTH + 3.4;
        const archH = 10.6;
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.75, archH, 0.9), frameMat);
          post.position.set(side * (archW * 0.5), archH * 0.5, 0);
          ag.add(post);
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, archH - 0.6, 1.02), glowMat);
          strip.position.set(side * (archW * 0.5 - 0.35), archH * 0.5, 0);
          ag.add(strip);
        }
        const topBar = new THREE.Mesh(new THREE.BoxGeometry(archW + 0.8, 0.85, 0.9), frameMat);
        topBar.position.set(0, archH, 0);
        ag.add(topBar);
        const topGlow = new THREE.Mesh(new THREE.BoxGeometry(archW - 0.8, 0.28, 1.05), glowMat);
        topGlow.position.set(0, archH - 0.36, 0);
        ag.add(topGlow);
        this.worldGroup.add(ag);
      }

      const bldgMat = new THREE.MeshStandardMaterial({
        map: this.windowTex,
        emissiveMap: this.windowTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.95,
        roughness: 0.35,
        metalness: 0.55,
      });
      for (let i = 0; i < N; i += 11) {
        const s = samples[i];
        for (const side of [-1, 1]) {
          if (rand() < 0.26) continue;
          const p = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF + 18 + rand() * 34));
          let tooClose = false;
          for (let j = 0; j < N; j += 16) {
            if (samples[j].pos.distanceTo(p) < ROAD_HALF + 12) { tooClose = true; break; }
          }
          if (tooClose) continue;
          const w = 13 + rand() * 14, d = 13 + rand() * 14, h = 48 + rand() * 115;
          const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMat);
          tower.position.set(p.x, track.def.groundY + h * 0.5, p.z);
          this.worldGroup.add(tower);
          const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 1.1, d + 0.6), rand() > 0.5 ? cyanNeon : pinkNeon);
          crown.position.set(p.x, track.def.groundY + h + 0.5, p.z);
          this.worldGroup.add(crown);
        }
      }
    } else if (biomeId === 2) {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x3b4d6b, roughness: 0.85, flatShading: true });
      const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xeef8ff, roughness: 0.45, flatShading: true });
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        const dist = 250 + rand() * 140;
        const h = 85 + rand() * 115, r = 46 + rand() * 44;
        const mg = new THREE.Group();
        mg.position.set(80 + Math.cos(ang) * dist, track.def.groundY, Math.sin(ang) * dist);
        const body = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rockMat);
        body.position.y = h * 0.5;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, h * 0.42, 7), snowCapMat);
        cap.position.y = h * 0.79;
        mg.add(body, cap);
        this.worldGroup.add(mg);
      }

      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3424, roughness: 0.9 });
      const pineMat = new THREE.MeshStandardMaterial({ color: 0x165242, roughness: 0.7, flatShading: true });
      for (let i = 0; i < N; i += 8) {
        const s = samples[i];
        const side = i % 16 === 0 ? -1 : 1;
        const p = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF + 7.5 + rand() * 14));
        const tg = new THREE.Group();
        tg.position.set(p.x, Math.max(track.def.groundY, s.pos.y - 3.5), p.z);
        tg.scale.setScalar(0.85 + rand() * 0.65);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 3.2, 6), trunkMat);
        trunk.position.y = 1.6;
        tg.add(trunk);
        for (let tier = 0; tier < 3; tier++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4 - tier * 0.75, 4.4, 7), pineMat);
          cone.position.y = 4.2 + tier * 2.5;
          const snow = new THREE.Mesh(new THREE.ConeGeometry(2.1 - tier * 0.45, 1.8, 7), snowCapMat);
          snow.position.y = 5.6 + tier * 2.5;
          tg.add(cone, snow);
        }
        this.worldGroup.add(tg);
      }

      const iceMat = new THREE.MeshStandardMaterial({
        color: 0x7ef7ff,
        emissive: new THREE.Color(0x30c9ff),
        emissiveIntensity: 0.85,
        roughness: 0.15,
        transparent: true,
        opacity: 0.82,
      });
      for (let i = 40; i < N - 30; i += 64) {
        const s = samples[i];
        const basis = new THREE.Matrix4().makeBasis(s.right, s.up, s.tangent.clone().negate());
        const ig = new THREE.Group();
        ig.position.copy(s.pos);
        ig.quaternion.setFromRotationMatrix(basis);
        ig.add(new THREE.Mesh(new THREE.TorusGeometry(ROAD_HALF + 2.2, 0.9, 6, 18, Math.PI), iceMat));
        this.worldGroup.add(ig);
      }
    } else if (biomeId === 3) {
      const basaltMat = new THREE.MeshStandardMaterial({ color: 0x221719, roughness: 0.88, flatShading: true });
      const magmaMat = new THREE.MeshBasicMaterial({ color: 0xff6a00 });
      for (let i = 0; i < N; i += 10) {
        const s = samples[i];
        const side = i % 20 === 0 ? -1 : 1;
        const p = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF + 9.5 + rand() * 24));
        let tooClose = false;
        for (let j = 0; j < N; j += 18) {
          if (samples[j].pos.distanceTo(p) < ROAD_HALF + 8.5) { tooClose = true; break; }
        }
        if (tooClose) continue;
        const h = 18 + rand() * 44, r = 4.5 + rand() * 8.5;
        const crag = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), basaltMat);
        crag.position.set(p.x, track.def.groundY + h * 0.45, p.z);
        this.worldGroup.add(crag);
      }

      const magmaArchMat = new THREE.MeshStandardMaterial({
        color: 0x3b1f1c,
        emissive: new THREE.Color(0x661a04),
        emissiveIntensity: 0.65,
        roughness: 0.78,
        flatShading: true,
      });
      for (let i = 48; i < N - 30; i += 64) {
        const s = samples[i];
        const basis = new THREE.Matrix4().makeBasis(s.right, s.up, s.tangent.clone().negate());
        const vg = new THREE.Group();
        vg.position.copy(s.pos);
        vg.quaternion.setFromRotationMatrix(basis);
        vg.add(new THREE.Mesh(new THREE.TorusGeometry(ROAD_HALF + 2.8, 0.95, 6, 18, Math.PI), magmaArchMat));
        vg.add(new THREE.Mesh(new THREE.TorusGeometry(ROAD_HALF + 2.0, 0.32, 6, 18, Math.PI), magmaMat));
        this.worldGroup.add(vg);
      }
    }
  }

  buildWeather(weatherType) {
    if (this.weatherSystem) {
      this.scene.remove(this.weatherSystem);
      this.weatherSystem = null;
    }
    this.weatherType = weatherType;
    if (weatherType === 'none') return;
    const rand = seededRand(5150);

    if (weatherType === 'rain') {
      const count = 420;
      const positions = new Float32Array(count * 6);
      for (let i = 0; i < count; i++) {
        const x = (rand() - 0.5) * 84, y = rand() * 38, z = (rand() - 0.5) * 84;
        const idx = i * 6;
        positions[idx] = x; positions[idx + 1] = y; positions[idx + 2] = z;
        positions[idx + 3] = x - 0.35; positions[idx + 4] = y - 2.4; positions[idx + 5] = z;
      }
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.weatherSystem = new THREE.LineSegments(
        geom,
        new THREE.LineBasicMaterial({ color: 0x8beeff, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending })
      );
      this.scene.add(this.weatherSystem);
      return;
    }

    const count = 520;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 95;
      positions[i * 3 + 1] = rand() * 44;
      positions[i * 3 + 2] = (rand() - 0.5) * 95;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.weatherSystem = new THREE.Points(
      geom,
      new THREE.PointsMaterial({
        map: this.sparkTex,
        color: weatherType === 'snow' ? 0xffffff : 0xff9b38,
        size: weatherType === 'snow' ? 0.58 : 0.72,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.scene.add(this.weatherSystem);
  }

  syncKartRigs(karts) {
    if (this.kartRigs.length === karts.length) {
      const pRig = this.kartRigs[0];
      if (pRig && pRig.liveryKey === `${karts[0].primary}_${karts[0].secondary}`) return;
    }
    this.clearGroup(this.kartsGroup);
    this.kartRigs = karts.map((k) => createSculptedKartMesh(k));
    this.spinBadges = karts.map(() => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.spinBadgeTex, transparent: true, depthTest: false }));
      sp.scale.set(3.8, 1.42, 1);
      sp.visible = false;
      this.kartsGroup.add(sp);
      return sp;
    });
    for (const rig of this.kartRigs) this.kartsGroup.add(rig.root);
  }

  getKartWorldTransform(track, kart) {
    if (kart.activeShortcut) {
      const sc = kart.activeShortcut;
      const u = Math.max(0, Math.min(1, kart.shortcutT));
      const pos = sc.spline.getPointAt(u);
      const tangent = sc.spline.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
      const up = new THREE.Vector3().crossVectors(right, tangent).normalize();
      pos.y += kart.h;
      return { worldPos: pos, frame: { pos, tangent, right, up, bank: 0, curvature: 0 } };
    }
    return trackToWorld(track, kart.s, kart.d, kart.h);
  }

  createOrbMesh() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 16), new THREE.MeshBasicMaterial({ color: 0xeaffff }));
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(1.06, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.44, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.12, 10, 28), new THREE.MeshBasicMaterial({ color: 0x00f2ff }));
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.12, 10, 28), new THREE.MeshBasicMaterial({ color: 0xff3dc8 }));
    ring2.rotation.x = Math.PI * 0.5;
    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.sparkTex, color: 0x00f2ff, transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    flare.scale.set(3.2, 3.2, 1);
    g.add(core, glow, ring1, ring2, flare);
    g.userData = { ring1, ring2 };
    return g;
  }

  createMineMesh() {
    const g = new THREE.Group();
    const main = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: new THREE.Color(0x00b4ff), emissiveIntensity: 1.4, roughness: 0.15 })
    );
    main.position.y = 0.85;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.11, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x99f6ff, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.15;
    g.add(main, ring);
    return g;
  }

  createEmpMesh() {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.045, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mesh.rotation.x = Math.PI * 0.5;
    return mesh;
  }

  render(race, dt = 0.016) {
    const track = race.track;
    this.buildWorld(track);
    this.syncKartRigs(race.karts);

    const t = race.elapsedAnim;
    for (const sh of this.animatedShaders) {
      if (sh.uniforms && sh.uniforms.uTime) sh.uniforms.uTime.value = t;
    }

    while (race.events.length > 0) {
      const ev = race.events.shift();
      if (ev.type === 'shake') this.camShake = Math.max(this.camShake, ev.strength);
      else if (ev.type === 'confetti') {
        const pPos = this.getKartWorldTransform(track, race.player).worldPos;
        this.triggerConfetti(pPos);
      }
    }

    // Gantry lights (Bright Emerald GO on launch & racing!)
    for (let i = 0; i < this.gantryLights.length; i++) {
      const m = this.gantryLights[i];
      if (race.phase === 'countdown') {
        const c = race.countdownTimer;
        if (c > 2.1) { m.emissive.setHex(0xff2a2a); m.emissiveIntensity = i < 1 ? 3.2 : 0.2; }
        else if (c > 1.1) { m.emissive.setHex(0xff9f1c); m.emissiveIntensity = i < 3 ? 3.2 : 0.2; }
        else { m.emissive.setHex(0xffd24c); m.emissiveIntensity = 3.5; }
      } else {
        m.emissive.setHex(0x22ff88);
        m.emissiveIntensity = 3.2;
      }
    }

    // Item crates bob & rotate
    for (const c of this.crateMeshes) {
      const active = c.data.respawnTimer <= 0;
      c.holder.visible = active;
      if (active) {
        c.holder.position.y = c.basePos.y + Math.sin(t * 3.1 + c.data.id) * 0.28;
        c.core.rotation.y = t * 1.8 + c.data.id;
        c.core.rotation.x = Math.sin(t * 1.2 + c.data.id) * 0.35;
        c.cage.rotation.y = -t * 2.2;
        c.cage.rotation.z = t * 1.5;
      }
    }

    // Update all 8 sculpted karts
    for (let i = 0; i < race.karts.length; i++) {
      const kart = race.karts[i];
      const rig = this.kartRigs[i];
      const { worldPos, frame } = this.getKartWorldTransform(track, kart);
      updateKartMeshVisuals(rig, kart, worldPos, frame, t, race);

      // Floating '★ 360° SPIN!' badge right above any spinning kart!
      const badge = this.spinBadges[i];
      if (kart.spinTimer > 0) {
        badge.visible = true;
        badge.position.copy(worldPos).add(new THREE.Vector3(0, 3.45, 0));
      } else {
        badge.visible = false;
      }

      if (!race.isShowcase && ((kart.isDrifting && kart.driftTier > 0) || kart.overdriveTimer > 0)) {
        const sparkColor = kart.overdriveTimer > 0
          ? 0xffd24c
          : (kart.driftTier === 1 ? 0x00f2ff : (kart.driftTier === 2 ? 0xffd24c : 0xff3dc8));
        for (const side of [-1.1, 1.1]) {
          const sp = worldPos.clone().addScaledVector(frame.right, side).addScaledVector(frame.tangent, -1.35).addScaledVector(frame.up, 0.26);
          const vel = frame.tangent.clone().multiplyScalar(-10 - Math.random() * 12).addScaledVector(frame.right, side * (3 + Math.random() * 5)).addScaledVector(frame.up, 2.4 + Math.random() * 4);
          this.spawnSpark(sp, vel, sparkColor, kart.driftTier === 3 ? 0.85 : 0.65, 0.32);
        }
      }
    }

    if (race.isShowcase && (race.showcaseType === 'drift' || race.showcaseType === 'items')) {
      this.seedShowcaseSparks(race);
    }

    // Slipstream golden ribbon
    const player = race.player;
    const pWorld = this.getKartWorldTransform(track, player);
    if (player.slipstreamTarget !== null && race.karts[player.slipstreamTarget]) {
      const tgt = race.karts[player.slipstreamTarget];
      const tPos = this.getKartWorldTransform(track, tgt).worldPos.clone().add(new THREE.Vector3(0, 0.85, 0));
      const pPos = pWorld.worldPos.clone().add(new THREE.Vector3(0, 0.85, 0));
      const dist = pPos.distanceTo(tPos);
      if (dist > 3 && dist < 42) {
        this.slipstreamMesh.visible = true;
        this.slipstreamMesh.position.lerpVectors(pPos, tPos, 0.5);
        this.slipstreamMesh.lookAt(tPos);
        this.slipstreamMesh.scale.set(1, 1, dist);
        this.slipstreamMesh.material.opacity = 0.28 + 0.14 * Math.sin(t * 14);
      } else {
        this.slipstreamMesh.visible = false;
      }
    } else {
      this.slipstreamMesh.visible = false;
    }

    this.syncDynamicEntities(race, t);
    this.updateSparks(dt);
    this.updateConfetti(dt);

    const sunDir = track.def.sunDir;
    this.sunLight.position.set(
      pWorld.worldPos.x + sunDir[0] * 0.55,
      pWorld.worldPos.y + sunDir[1] * 0.85,
      pWorld.worldPos.z + sunDir[2] * 0.55
    );
    this.sunLight.target.position.copy(pWorld.worldPos);
    this.sunLight.target.updateMatrixWorld();

    this.playerLight.position.copy(pWorld.worldPos).add(new THREE.Vector3(0, 1.8, 0));
    if (player.overdriveTimer > 0) { this.playerLight.color.setHex(0xffbe2e); this.playerLight.intensity = 4.2; }
    else if (player.isDrifting && player.driftTier > 0) {
      this.playerLight.color.setHex(player.driftTier === 3 ? 0xff3dc8 : 0x00f2ff);
      this.playerLight.intensity = 3.2;
    } else if (player.boostTimer > 0) { this.playerLight.color.setHex(0x00f2ff); this.playerLight.intensity = 3.0; }
    else { this.playerLight.intensity = track.def.id === 1 ? 1.2 : 0.0; }

    this.updateWeather(pWorld.worldPos, dt);
    this.updateCamera(race, pWorld, dt);
    this.renderer.render(this.scene, this.camera);
  }

  seedShowcaseSparks(race) {
    const track = race.track;
    const p = race.player;
    const { worldPos, frame } = this.getKartWorldTransform(track, p);
    const isDrift = race.showcaseType === 'drift';
    const colors = isDrift ? [0xff3dc8, 0x00f2ff, 0xffd24c, 0xffffff] : [0xffd24c, 0xff8c1a, 0x00f2ff];
    const rand = seededRand(isDrift ? 777 : 888);

    let idx = 0;
    for (let k = 0; k < 72 && idx < this.sparks.length; k++) {
      const sp = this.sparks[idx++];
      const tireSide = k % 2 === 0 ? -1.24 : 1.24;
      const back = 1.35 + rand() * 7.4;
      const fanOut = (isDrift ? back * 0.44 : 0) + (rand() - 0.5) * 1.45;
      const up = 0.22 + Math.pow(rand(), 1.25) * 1.95;
      const pos = worldPos
        .clone()
        .addScaledVector(frame.right, tireSide + fanOut)
        .addScaledVector(frame.tangent, -back)
        .addScaledVector(frame.up, up);
      sp.sprite.position.copy(pos);
      sp.sprite.material.color.setHex(colors[k % colors.length]);
      sp.sprite.material.opacity = Math.max(0.35, 0.98 - (back / 8.5) * 0.55);
      sp.sprite.scale.setScalar(0.52 + rand() * 0.68);
      sp.sprite.visible = true;
      sp.life = 0.25;
    }
  }

  syncDynamicEntities(race, t) {
    const track = race.track;

    // Homing Pulse Orbs + Telegraphed 3D Trajectory Lock-On Arc!
    const activeOrbIds = new Set();
    for (const orb of race.orbs) {
      activeOrbIds.add(orb.id);
      let mesh = this.orbMeshes.get(orb.id);
      if (!mesh) {
        mesh = this.createOrbMesh();
        this.dynamicGroup.add(mesh);
        this.orbMeshes.set(orb.id, mesh);
      }
      const { worldPos } = trackToWorld(track, orb.s, orb.d, 1.55 + Math.sin(t * 8) * 0.14);
      mesh.position.copy(worldPos);
      mesh.userData.ring1.rotation.y = t * 7.5;
      mesh.userData.ring2.rotation.z = -t * 6.8;

      // Glowing telegraphed lock-on trajectory arc toward target kart so orb unmistakably reads before impact!
      let arcMesh = this.orbArcMeshes.get(orb.id);
      if (arcMesh) {
        this.dynamicGroup.remove(arcMesh);
        arcMesh.geometry.dispose();
        this.orbArcMeshes.delete(orb.id);
      }
      if (orb.targetIndex !== null && race.karts[orb.targetIndex]) {
        const tgtPos = this.getKartWorldTransform(track, race.karts[orb.targetIndex]).worldPos.clone().add(new THREE.Vector3(0, 1.35, 0));
        const mid = new THREE.Vector3().lerpVectors(worldPos, tgtPos, 0.5);
        mid.y += 2.2;
        const arcCurve = new THREE.QuadraticBezierCurve3(worldPos, mid, tgtPos);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(arcCurve, 18, 0.12, 8, false),
          new THREE.MeshBasicMaterial({ color: 0x00f2ff, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending })
        );
        this.dynamicGroup.add(tube);
        this.orbArcMeshes.set(orb.id, tube);
      }
    }
    for (const [id, mesh] of this.orbMeshes.entries()) {
      if (!activeOrbIds.has(id)) {
        this.dynamicGroup.remove(mesh);
        this.orbMeshes.delete(id);
        const arc = this.orbArcMeshes.get(id);
        if (arc) { this.dynamicGroup.remove(arc); arc.geometry.dispose(); this.orbArcMeshes.delete(id); }
      }
    }

    // Cryo Mines
    const activeMineIds = new Set();
    for (const mine of race.mines) {
      activeMineIds.add(mine.id);
      let mesh = this.mineMeshes.get(mine.id);
      if (!mesh) {
        mesh = this.createMineMesh();
        this.dynamicGroup.add(mesh);
        this.mineMeshes.set(mine.id, mesh);
      }
      mesh.position.copy(trackToWorld(track, mine.s, mine.d, 0.1).worldPos);
      mesh.rotation.y = t * 2.5;
    }
    for (const [id, mesh] of this.mineMeshes.entries()) {
      if (!activeMineIds.has(id)) { this.dynamicGroup.remove(mesh); this.mineMeshes.delete(id); }
    }

    // EMP Rings
    const activeEmpIds = new Set();
    for (const ring of race.empRings) {
      activeEmpIds.add(ring.id);
      let mesh = this.empMeshes.get(ring.id);
      if (!mesh) {
        mesh = this.createEmpMesh();
        this.dynamicGroup.add(mesh);
        this.empMeshes.set(ring.id, mesh);
      }
      const { worldPos, frame } = trackToWorld(track, ring.s, ring.d, 0.85);
      mesh.position.copy(worldPos);
      const basis = new THREE.Matrix4().makeBasis(frame.right, frame.up, frame.tangent.clone().negate());
      mesh.quaternion.setFromRotationMatrix(basis);
      mesh.rotateX(Math.PI * 0.5);
      mesh.scale.setScalar(ring.radius);
      mesh.material.opacity = Math.max(0.15, Math.min(0.85, ring.life * 1.4));
    }
    for (const [id, mesh] of this.empMeshes.entries()) {
      if (!activeEmpIds.has(id)) { this.dynamicGroup.remove(mesh); this.empMeshes.delete(id); }
    }
  }

  updateSparks(dt) {
    for (const p of this.sparks) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) p.sprite.visible = false;
        else {
          p.sprite.position.addScaledVector(p.vel, dt);
          p.vel.y -= 11.0 * dt;
          const ratio = p.life / p.maxLife;
          p.sprite.material.opacity = ratio;
          p.sprite.scale.setScalar(p.size * (0.4 + ratio * 0.8));
        }
      }
    }
  }

  updateConfetti(dt) {
    if (!this.confettiActive) return;
    for (const c of this.confetti) {
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
    }
  }

  updateWeather(centerPos, dt) {
    if (!this.weatherSystem) return;
    this.weatherSystem.position.set(centerPos.x, centerPos.y - 4, centerPos.z);
    const pos = this.weatherSystem.geometry.attributes.position;
    const arr = pos.array;
    if (this.weatherType === 'rain') {
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= 48 * dt;
        arr[i + 4] -= 48 * dt;
        if (arr[i + 1] < 0) { arr[i + 1] += 38; arr[i + 4] += 38; }
      }
      pos.needsUpdate = true;
      return;
    }
    const speedY = this.weatherType === 'snow' ? -6.5 : 8.5;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] += speedY * dt;
      if (this.weatherType === 'embers') {
        arr[i] += Math.sin(arr[i + 1] * 0.3) * dt * 2.4;
        if (arr[i + 1] > 42) arr[i + 1] = 0;
      } else if (arr[i + 1] < 0) arr[i + 1] = 42;
    }
    pos.needsUpdate = true;
  }

  updateCamera(race, pWorld, dt) {
    const t = race.elapsedAnim;
    const track = race.track;

    if (race.phase === 'title') {
      const focus = sampleTrack(track, track.totalLength - 12).pos;
      const angle = 0.45 + Math.sin(t * 0.25) * 0.42;
      this.camera.position.set(focus.x + Math.sin(angle) * 26, focus.y + 10.5 + Math.sin(t * 0.4) * 1.5, focus.z + Math.cos(angle) * 26);
      this.camera.lookAt(focus.x, focus.y + 3.2, focus.z - 16);
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
      return;
    }

    const player = race.player;
    const frame = pWorld.frame;

    let backDist = 8.9;
    let heightOff = 3.7;
    let lookAhead = 16.0;
    let sideOff = player.isDrifting ? player.driftDir * 1.25 : 0;
    let lookUp = 1.55;

    if (race.isShowcase && race.showcaseType === 'grid') {
      // Elevated heroic cover camera framing all 8 sculpted karts, SOLARIS GP gantry, ocean bay, '?' boxes & shortcut ramp ahead!
      backDist = 11.4;
      heightOff = 5.1;
      lookAhead = 28.0;
      sideOff = -0.5;
      lookUp = 1.9;
    } else if (race.isShowcase && race.showcaseType === 'drift') {
      backDist = 9.2;
      heightOff = 3.9;
      lookAhead = 19.0;
      sideOff = -1.6;
    } else if (race.isShowcase && race.showcaseType === 'items') {
      backDist = 9.0;
      heightOff = 3.85;
      lookAhead = 18.0;
      sideOff = -0.8;
    } else if (race.isShowcase && race.showcaseType === 'finish') {
      // Heroic finish-line shot: player crossing checkered line cleanly on left, GLSL aurora sweeping upper sky, podium table on right!
      backDist = 9.0;
      heightOff = 3.5;
      lookAhead = 24.0;
      sideOff = 2.8;
      lookUp = 4.5;
    } else if (race.phase === 'finished') {
      const orbitA = t * 0.55;
      this.camera.position.set(pWorld.worldPos.x + Math.sin(orbitA) * 10.5, pWorld.worldPos.y + 4.2, pWorld.worldPos.z + Math.cos(orbitA) * 10.5);
      this.camera.lookAt(pWorld.worldPos.x, pWorld.worldPos.y + 1.4, pWorld.worldPos.z);
      return;
    }

    const desiredPos = pWorld.worldPos.clone().addScaledVector(frame.tangent, -backDist).addScaledVector(frame.up, heightOff).addScaledVector(frame.right, sideOff);
    const desiredLook = pWorld.worldPos.clone().addScaledVector(frame.tangent, lookAhead).addScaledVector(frame.up, lookUp);

    if (!this.camInitialized || race.isShowcase) {
      this.camPos.copy(desiredPos);
      this.camLook.copy(desiredLook);
      this.camInitialized = true;
    } else {
      this.camPos.lerp(desiredPos, Math.min(1, dt * 8.5));
      this.camLook.lerp(desiredLook, Math.min(1, dt * 11.0));
    }

    // Readable FOV boost kick (62° baseline -> up to 78° under boost / Overdrive!)
    const speedRatio = Math.min(1.4, player.speed / 88);
    const targetFov = 62 + speedRatio * 8 + (player.overdriveTimer > 0 ? 11 : (player.boostTimer > 0 ? 8 : 0));
    this.camFov += (targetFov - this.camFov) * (race.isShowcase ? 1 : Math.min(1, dt * 7));
    this.camera.fov = this.camFov;
    this.camera.updateProjectionMatrix();

    let sx = 0, sy = 0;
    if (this.camShake > 0.01) {
      sx = (Math.random() - 0.5) * this.camShake;
      sy = (Math.random() - 0.5) * this.camShake;
      this.camShake *= Math.pow(0.05, dt);
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);

    const targetRoll = -player.bodyRoll * 0.45 + frame.bank * 0.35;
    this.camRoll += (targetRoll - this.camRoll) * (race.isShowcase ? 1 : Math.min(1, dt * 7));
    this.camera.rotateZ(this.camRoll);
  }
}
