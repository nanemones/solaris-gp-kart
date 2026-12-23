// Solaris GP: Overdrive — High-Craft Three.js PBR 3D WebGL Renderer
// Features ACESFilmic tone mapping, PCFSoftShadowMap, procedural PBR textures,
// 4 complete 3D biome worlds, 8 articulated karts, 3D items, sparks, weather & confetti.

import { ROAD_HALF, ROAD_WIDTH, sampleTrack, trackToWorld } from './tracks.js';
import {
  createBoostPadTexture,
  createBuildingWindowTexture,
  createCurbTexture,
  createFinishLineTexture,
  createGantryBannerTexture,
  createGrandstandCrowdTexture,
  createKartLiveryTexture,
  createLavaTexture,
  createQuestionMarkTexture,
  createRoadRoughnessTexture,
  createRoadTexture,
  createSkyDomeTexture,
  createSnowGroundTexture,
  createSparkTexture,
  createWaterTexture,
} from './textures.js';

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

export class Renderer3D {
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
    if (THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 1280 / 720, 0.3, 1400);

    // Camera smoothing state
    this.camPos = new THREE.Vector3(0, 12, 20);
    this.camLook = new THREE.Vector3(0, 6, -20);
    this.camInitialized = false;
    this.camShake = 0;
    this.camFov = 62;
    this.camRoll = 0;

    // Shared textures
    this.sparkTex = createSparkTexture();
    this.boostTex = createBoostPadTexture();
    this.finishTex = createFinishLineTexture();
    this.questionTex = createQuestionMarkTexture();
    this.crowdTex = createGrandstandCrowdTexture();
    this.windowTex = createBuildingWindowTexture('#00f2ff', '#ff3dc8');

    // Groups
    this.worldGroup = new THREE.Group();
    this.kartsGroup = new THREE.Group();
    this.dynamicGroup = new THREE.Group();
    this.scene.add(this.worldGroup, this.kartsGroup, this.dynamicGroup);

    // Lights
    this.hemiLight = new THREE.HemisphereLight(0x88ccff, 0x443322, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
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
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x66ccff, 0.7);
    this.rimLight.position.set(-80, 45, 90);
    this.scene.add(this.rimLight);

    // Dynamic player aura point light (lights up wet asphalt on drift/boost/overdrive!)
    this.playerLight = new THREE.PointLight(0xffaa33, 0, 26, 1.6);
    this.scene.add(this.playerLight);

    // State trackers
    this.builtTrackKey = null;
    this.kartRigs = [];
    this.crateMeshes = [];
    this.apexGateMeshes = [];
    this.gantryLights = [];
    this.groundMat = null;
    this.skyMesh = null;
    this.auroraMeshes = [];
    this.lighthouseBeacon = null;

    // Dynamic entity pools
    this.orbMeshes = new Map();
    this.mineMeshes = new Map();
    this.empMeshes = new Map();

    // Slipstream glowing golden tether ribbon
    this.slipstreamMesh = this.createSlipstreamMesh();
    this.dynamicGroup.add(this.slipstreamMesh);

    // Spark particle pool (sparks from rear tires during drift + overdrive trails)
    this.sparks = [];
    this.initSparkPool(140);

    // Weather particles (rain / snow / volcanic embers)
    this.weatherSystem = null;
    this.weatherType = 'none';

    // Confetti pool for victory finish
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
    const geom = new THREE.CylinderGeometry(0.18, 0.72, 1.0, 12, 1, true);
    geom.rotateX(Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffd24c,
      transparent: true,
      opacity: 0.48,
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
      const mat = new THREE.SpriteMaterial({
        map: this.sparkTex,
        color: 0xffd24c,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.dynamicGroup.add(sprite);
      this.sparks.push({
        sprite,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
        size: 1.0,
      });
    }
  }

  spawnSpark(pos, vel, colorHex, size = 1.0, maxLife = 0.36) {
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
    const geom = new THREE.PlaneGeometry(0.45, 0.25);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.visible = false;
      this.dynamicGroup.add(mesh);
      this.confetti.push({
        mesh,
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      });
    }
  }

  triggerConfetti(centerPos) {
    this.confettiActive = true;
    const rand = seededRand(4242);
    for (const c of this.confetti) {
      c.mesh.visible = true;
      c.mesh.position.set(
        centerPos.x + (rand() - 0.5) * 24,
        centerPos.y + 3 + rand() * 14,
        centerPos.z + (rand() - 0.5) * 26
      );
      c.mesh.rotation.set(rand() * 6, rand() * 6, rand() * 6);
      c.vel.set((rand() - 0.5) * 3.5, -2.5 - rand() * 3.5, (rand() - 0.5) * 3.5);
      c.rotVel.set((rand() - 0.5) * 7, (rand() - 0.5) * 7, (rand() - 0.5) * 7);
    }
  }

  clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
  }

  // Rebuild entire 3D biome world whenever track or mirror mode changes
  buildWorld(track) {
    const key = `${track.def.id}_${track.mirror ? 1 : 0}`;
    if (this.builtTrackKey === key) return;
    this.builtTrackKey = key;
    this.camInitialized = false;
    this.confettiActive = false;
    for (const c of this.confetti) c.mesh.visible = false;

    this.clearGroup(this.worldGroup);
    this.crateMeshes = [];
    this.apexGateMeshes = [];
    this.gantryLights = [];
    this.auroraMeshes = [];
    this.lighthouseBeacon = null;

    const def = track.def;
    const biomeId = def.id;

    // Fog & Lighting tailored to biome
    this.scene.fog = new THREE.Fog(def.fogColor, def.fogNear, def.fogFar);
    this.hemiLight.color.setHex(def.ambientSky);
    this.hemiLight.groundColor.setHex(def.ambientGround);
    this.hemiLight.intensity = def.ambientIntensity;
    this.sunLight.color.setHex(def.sunColor);
    this.sunLight.intensity = def.sunIntensity;
    this.rimLight.color.setHex(biomeId === 1 ? 0xff3dc8 : (biomeId === 3 ? 0xff6a1a : 0x70d6ff));
    this.rimLight.intensity = biomeId === 1 ? 1.15 : 0.72;

    // 1. Sky Dome + Celestial Features
    this.buildSkyAndBackdrop(def);

    // 2. Ground / Ocean / Lava / Snow Plane
    this.buildGroundPlane(def);

    // 3. Extruded 3D Road, Curbs, Guardrails, Viaduct Deck & Bridge Pillars
    this.buildRoadMesh(track);

    // 4. Start/Finish Checkered Line & Towering SOLARIS GP Gantry Arch
    this.buildStartGantry(track);

    // 5. Embedded Glowing Boost Pads
    this.buildBoostPads(track);

    // 6. Glowing 3D Solar Apex Ring Gates
    this.buildApexGates(track);

    // 7. Floating Rotating Holographic '?' Item Crates
    this.buildItemCrates(track);

    // 8. Rich Biome Scenery Props (Palms, Grandstands, Lighthouse, Skyscrapers, Neon Arches, Pines, Mountains, Volcano Crags)
    this.buildBiomeScenery(track);

    // 9. Weather Particle System
    this.buildWeather(def.weather);
  }

  buildSkyAndBackdrop(def) {
    const skyTex = createSkyDomeTexture(def.id);
    const skyGeom = new THREE.SphereGeometry(680, 32, 24);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeom, skyMat);
    this.worldGroup.add(this.skyMesh);

    // 1. Sunset Marina: Glowing Golden Sun Disc + Soft Halo + Warm Clouds
    if (def.id === 0) {
      const sunGroup = new THREE.Group();
      sunGroup.position.set(22, 68, -460);

      const sunCore = new THREE.Mesh(
        new THREE.SphereGeometry(40, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xfff4c2, fog: false })
      );
      sunGroup.add(sunCore);

      const haloMat = new THREE.SpriteMaterial({
        map: this.sparkTex,
        color: 0xffa63d,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        fog: false,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(260, 260, 1);
      sunGroup.add(halo);
      this.worldGroup.add(sunGroup);

      // Fluffy warm sunset clouds
      const rand = seededRand(101);
      const cloudMat = new THREE.MeshBasicMaterial({
        color: 0xffdfbf,
        transparent: true,
        opacity: 0.52,
        fog: false,
      });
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
      // Alpine Aurora Pass: Vivid Glowing 3D Aurora Borealis Curtains sweeping right across upper horizon!
      const ribbonConfigs = [
        { y: 74, r: 290, color: 0x24ffbe, height: 66, phase: 0.3, opacity: 0.52 },
        { y: 96, r: 330, color: 0x9b5cff, height: 74, phase: 1.6, opacity: 0.44 },
        { y: 62, r: 255, color: 0x3ef0ff, height: 48, phase: 2.8, opacity: 0.46 },
      ];
      for (const cfg of ribbonConfigs) {
        const segs = 72;
        const geom = new THREE.PlaneGeometry(cfg.r * 3.2, cfg.height, segs, 1);
        const pos = geom.attributes.position;
        for (let i = 0; i <= segs; i++) {
          const frac = i / segs;
          const ang = -Math.PI * 1.05 + frac * Math.PI * 1.45;
          const wave = Math.sin(frac * 9 + cfg.phase) * 26;
          const x = Math.cos(ang) * (cfg.r + wave);
          const z = Math.sin(ang) * (cfg.r + wave) - 55;
          const yWave = Math.cos(frac * 6.5 + cfg.phase) * 12;
          pos.setXYZ(i, x, cfg.y + cfg.height * 0.5 + yWave, z);
          pos.setXYZ(i + segs + 1, x, cfg.y - cfg.height * 0.5 + yWave, z);
        }
        geom.computeVertexNormals();
        const mat = new THREE.MeshBasicMaterial({
          color: cfg.color,
          transparent: true,
          opacity: cfg.opacity,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          fog: false,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(geom, mat);
        this.worldGroup.add(mesh);
        this.auroraMeshes.push(mesh);
      }

      // Crisp Glowing Arctic Moon + Halo
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(24, 20, 20),
        new THREE.MeshBasicMaterial({ color: 0xe6f8ff, fog: false })
      );
      moon.position.set(110, 108, -380);
      this.worldGroup.add(moon);
    } else if (def.id === 3) {
      // Caldera Magma Run: Towering distant volcano silhouette with glowing magma crater!
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(165, 220, 9, 1, false),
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

    if (def.groundType === 'ocean') {
      const tex = createWaterTexture();
      this.groundMat = new THREE.MeshStandardMaterial({
        map: tex,
        color: 0x35b8dc,
        roughness: 0.22,
        metalness: 0.45,
      });
    } else if (def.groundType === 'lava') {
      const tex = createLavaTexture();
      this.groundMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xff6b1a),
        emissiveIntensity: 1.55,
        roughness: 0.55,
        metalness: 0.1,
      });
    } else if (def.groundType === 'snow') {
      const tex = createSnowGroundTexture();
      this.groundMat = new THREE.MeshStandardMaterial({
        map: tex,
        color: 0xd8ecff,
        roughness: 0.65,
        metalness: 0.08,
      });
    } else {
      // Neon Rain cyberpunk city abyss
      this.groundMat = new THREE.MeshStandardMaterial({
        color: 0x070a18,
        roughness: 0.25,
        metalness: 0.65,
      });
    }

    const ground = new THREE.Mesh(geom, this.groundMat);
    ground.position.y = def.groundY;
    ground.receiveShadow = true;
    this.worldGroup.add(ground);
  }

  buildRoadMesh(track) {
    const N = track.sampleCount;
    const samples = track.samples;
    const biomeId = track.def.id;

    // 1. Main Asphalt Surface Strip
    const roadPos = [];
    const roadNorm = [];
    const roadUv = [];
    const roadIdx = [];

    // 2. Left & Right Raised Curbs + Viaduct Concrete Underbelly + Glowing Side Guardrails
    const curbLPos = [], curbLUv = [], curbIdx = [];
    const curbRPos = [], curbRUv = [];
    const deckPos = [], deckIdx = [];
    const railLPos = [], railRPos = [], railIdx = [];

    const vSpacing = track.totalLength / N;

    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      const vCoord = (i * vSpacing) / 16.0;
      const curbV = (i * vSpacing) / 6.5;

      const pL = s.pos.clone().addScaledVector(s.right, -ROAD_HALF);
      const pR = s.pos.clone().addScaledVector(s.right, ROAD_HALF);

      roadPos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      roadNorm.push(s.up.x, s.up.y, s.up.z, s.up.x, s.up.y, s.up.z);
      roadUv.push(0, vCoord, 1, vCoord);

      // Left curb (outer raised edge)
      const cLInner = s.pos.clone().addScaledVector(s.right, -ROAD_HALF + 0.05).addScaledVector(s.up, 0.04);
      const cLOuter = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.25)).addScaledVector(s.up, 0.22);
      curbLPos.push(cLOuter.x, cLOuter.y, cLOuter.z, cLInner.x, cLInner.y, cLInner.z);
      curbLUv.push(0, curbV, 1, curbV);

      // Right curb
      const cRInner = s.pos.clone().addScaledVector(s.right, ROAD_HALF - 0.05).addScaledVector(s.up, 0.04);
      const cROuter = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.25).addScaledVector(s.up, 0.22);
      curbRPos.push(cRInner.x, cRInner.y, cRInner.z, cROuter.x, cROuter.y, cROuter.z);
      curbRUv.push(0, curbV, 1, curbV);

      // Viaduct structural deck skirt (left wall + bottom + right wall)
      const dLTop = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.45)).addScaledVector(s.up, 0.25);
      const dLBot = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.05)).addScaledVector(s.up, -1.65);
      const dRBot = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.05).addScaledVector(s.up, -1.65);
      const dRTop = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.45).addScaledVector(s.up, 0.25);
      deckPos.push(
        dLTop.x, dLTop.y, dLTop.z,
        dLBot.x, dLBot.y, dLBot.z,
        dRBot.x, dRBot.y, dRBot.z,
        dRTop.x, dRTop.y, dRTop.z
      );

      // Glowing LED Safety Rails flanking road
      const rLBot = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.35)).addScaledVector(s.up, 0.35);
      const rLTop = s.pos.clone().addScaledVector(s.right, -(ROAD_HALF + 1.35)).addScaledVector(s.up, 0.95);
      railLPos.push(rLBot.x, rLBot.y, rLBot.z, rLTop.x, rLTop.y, rLTop.z);

      const rRBot = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.35).addScaledVector(s.up, 0.35);
      const rRTop = s.pos.clone().addScaledVector(s.right, ROAD_HALF + 1.35).addScaledVector(s.up, 0.95);
      railRPos.push(rRBot.x, rRBot.y, rRBot.z, rRTop.x, rRTop.y, rRTop.z);

      if (i < N) {
        const b = i * 2;
        roadIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        curbIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        railIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);

        const db = i * 4;
        // Left fascia, underside, right fascia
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

    const roadTex = createRoadTexture(biomeId);
    const roughTex = createRoadRoughnessTexture(biomeId);
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughnessMap: roughTex,
      roughness: biomeId === 1 ? 0.22 : (biomeId === 2 ? 0.5 : 0.72),
      metalness: biomeId === 1 ? 0.42 : 0.1,
    });
    const roadMesh = new THREE.Mesh(roadGeom, roadMat);
    roadMesh.receiveShadow = true;
    this.worldGroup.add(roadMesh);

    const curbTex = createCurbTexture(biomeId);
    const curbMat = new THREE.MeshStandardMaterial({
      map: curbTex,
      roughness: 0.45,
      metalness: 0.12,
      emissive: biomeId === 1 ? new THREE.Color(0x220a33) : (biomeId === 3 ? new THREE.Color(0x331100) : new THREE.Color(0x000000)),
      emissiveIntensity: biomeId === 1 ? 0.65 : 0.35,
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

    // Viaduct concrete/basalt deck body
    const deckGeom = new THREE.BufferGeometry();
    deckGeom.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
    deckGeom.setIndex(deckIdx);
    deckGeom.computeVertexNormals();
    const deckColors = [0xdcd5c9, 0x181f36, 0x7b92b2, 0x261a1c];
    const deckMat = new THREE.MeshStandardMaterial({
      color: deckColors[biomeId % 4],
      roughness: 0.75,
      metalness: 0.18,
      side: THREE.DoubleSide,
    });
    const deckMesh = new THREE.Mesh(deckGeom, deckMat);
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    this.worldGroup.add(deckMesh);

    // Side safety rails with glowing biome accent
    const railColorL = [0xffffff, 0x00f2ff, 0x8ef7ff, 0xff6a1a][biomeId % 4];
    const railColorR = [0xffbe2e, 0xff3dc8, 0x70ffd6, 0xffbe2e][biomeId % 4];
    const makeRail = (posArr, hex) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
      g.setIndex(railIdx);
      g.computeVertexNormals();
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: new THREE.Color(hex),
        emissiveIntensity: biomeId === 0 ? 0.22 : 1.15,
        roughness: 0.3,
        metalness: 0.5,
        side: THREE.DoubleSide,
      });
      this.worldGroup.add(new THREE.Mesh(g, mat));
    };
    makeRail(railLPos, railColorL);
    makeRail(railRPos, railColorR);

    // Bridge Support Pillars dropping cleanly from beneath the viaduct deck to the ground/ocean/lava plane
    const pillarMat = new THREE.MeshStandardMaterial({
      color: biomeId === 0 ? 0xcfc7bc : (biomeId === 3 ? 0x2d1f21 : 0x2a344c),
      roughness: 0.8,
      metalness: 0.15,
    });
    const pillarStep = 22;
    for (let i = 0; i < N; i += pillarStep) {
      const s = samples[i];
      const h = s.pos.y - track.def.groundY;
      if (h > 4.2) {
        const pillarH = h - 1.5;
        for (const side of [-ROAD_HALF * 0.62, ROAD_HALF * 0.62]) {
          const base = s.pos.clone().addScaledVector(s.right, side);
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.25, pillarH, 8), pillarMat);
          pillar.position.set(base.x, track.def.groundY + pillarH * 0.5 - 0.1, base.z);
          this.worldGroup.add(pillar);
        }
      }
    }
  }

  buildStartGantry(track) {
    const f = sampleTrack(track, 0);
    const basis = new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate());
    const group = new THREE.Group();
    group.position.copy(f.pos);
    group.quaternion.setFromRotationMatrix(basis);

    // Checkered Start/Finish Line Plate
    const lineMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, 4.6),
      new THREE.MeshStandardMaterial({ map: this.finishTex, roughness: 0.55 })
    );
    lineMesh.rotation.x = -Math.PI * 0.5;
    lineMesh.position.y = 0.05;
    group.add(lineMesh);

    // Painted starting grid boxes behind s = 0
    const gridMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65 });
    for (let slot = 0; slot < 8; slot++) {
      const row = Math.floor(slot / 2);
      const col = slot % 2;
      const d = (col === 0 ? -3.3 : 3.3) * (track.mirror ? -1 : 1);
      const zOff = 9.5 + row * 7.2; // +Z in gantry local space is behind start line
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.25), gridMat);
      bar.rotation.x = -Math.PI * 0.5;
      bar.position.set(d, 0.05, zOff - 1.5);
      group.add(bar);
    }

    // Twin Steel Truss Gantry Towers
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x1b2438,
      metalness: 0.65,
      roughness: 0.32,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: track.def.accent,
      emissive: new THREE.Color(track.def.accent),
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });

    for (const side of [-1, 1]) {
      const x = side * (ROAD_HALF + 2.3);
      const col = new THREE.Mesh(new THREE.BoxGeometry(1.6, 13.5, 2.1), towerMat);
      col.position.set(x, 6.75, 0);
      col.castShadow = true;
      group.add(col);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 12.8, 2.25), accentMat);
      stripe.position.set(x - side * 0.72, 6.6, 0);
      group.add(stripe);

      // Rooftop beacon spire
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.28, 3.4, 8), accentMat);
      spire.position.set(x, 15.0, 0);
      group.add(spire);
    }

    // Overhead Illuminated SOLARIS GP Billboard Bridge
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

    // 4 Real 3D Glowing Countdown Light Pods hanging beneath the gantry
    const podHousing = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.35, 1.0), towerMat);
    podHousing.position.set(0, 8.9, 0.55);
    group.add(podHousing);

    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x331111,
        emissive: new THREE.Color(0xff2a2a),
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
    const padMat = new THREE.MeshStandardMaterial({
      map: this.boostTex,
      emissiveMap: this.boostTex,
      emissive: new THREE.Color(0x99f6ff),
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.4,
    });

    for (const pad of track.boostPads) {
      const { worldPos, frame } = trackToWorld(track, pad.s, pad.d, 0.08);
      const basis = new THREE.Matrix4().makeBasis(frame.right, frame.up, frame.tangent.clone().negate());
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pad.width, pad.length), padMat);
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
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0x00f2ff,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x162036,
      metalness: 0.7,
      roughness: 0.3,
    });

    for (const gate of track.apexGates) {
      const f = sampleTrack(track, gate.s);
      const basis = new THREE.Matrix4().makeBasis(f.right, f.up, f.tangent.clone().negate());
      const group = new THREE.Group();
      group.position.copy(f.pos);
      group.quaternion.setFromRotationMatrix(basis);

      const radius = ROAD_HALF + 1.1;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.42, 12, 36, Math.PI), ringMat);
      arch.position.y = 0.5;
      group.add(arch);

      const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.65, 0.2, 10, 32, Math.PI), innerRingMat);
      innerGlow.position.y = 0.5;
      group.add(innerGlow);

      for (const side of [-1, 1]) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 1.8), postMat);
        base.position.set(side * radius, 1.1, 0);
        group.add(base);
      }

      this.worldGroup.add(group);
      this.apexGateMeshes.push(innerGlow);
    }
  }

  buildItemCrates(track) {
    const boxGeom = new THREE.BoxGeometry(1.75, 1.75, 1.75);
    const boxMat = new THREE.MeshStandardMaterial({
      map: this.questionTex,
      emissiveMap: this.questionTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.75,
      roughness: 0.18,
      metalness: 0.35,
    });
    const cageGeom = new THREE.OctahedronGeometry(1.52, 0);
    const cageMat = new THREE.MeshBasicMaterial({
      color: 0x00f2ff,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
    });

    for (const crate of track.itemCrates) {
      const { worldPos } = trackToWorld(track, crate.s, crate.d, 1.65);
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
      // === BIOME 0: SUNSET MARINA VIADUCT ===
      // 1. Sleek Architectural Stadium Grandstands on LEFT side of the start/finish straight
      //    (keeping the RIGHT side open to showcase the sparkling turquoise ocean, palms & yachts!)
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

        // Clean architectural concrete plinth + 4 stepped bleacher tiers
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.0, 2.2, 19.6), concreteMat);
        plinth.position.set(-2.2, -0.3, 0);
        g.add(plinth);

        for (let step = 0; step < 4; step++) {
          const riser = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.05, 19.2), seatStepMat);
          riser.position.set(1.4 - step * 1.9, 1.3 + step * 1.05, 0);
          g.add(riser);
        }

        // Crisp crowd banner reclining cleanly along the 4 stepped risers facing the track!
        const crowdFace = new THREE.Mesh(new THREE.PlaneGeometry(19.0, 5.2), crowdPlaneMat);
        crowdFace.position.set(-1.3, 3.25, 0);
        crowdFace.rotation.order = 'YXZ';
        crowdFace.rotation.y = Math.PI * 0.5;
        crowdFace.rotation.x = -0.52;
        g.add(crowdFace);

        // Slender steel back columns & sleek cantilever orange/white stadium canopy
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

      // 2. Red & White Coastal Lighthouse on scenic rocky headland visibly framing the horizon!
      const lhGroup = new THREE.Group();
      lhGroup.position.set(-34, track.def.groundY, -134);
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(14, 1),
        new THREE.MeshStandardMaterial({ color: 0x6b6058, roughness: 0.92 })
      );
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
      const lantern = new THREE.Mesh(
        new THREE.CylinderGeometry(2.4, 2.4, 3.2, 14),
        new THREE.MeshBasicMaterial({ color: 0xfff0a0 })
      );
      lantern.position.y = 42.2;
      lhGroup.add(lantern);

      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(3.0, 3.4, 14),
        new THREE.MeshStandardMaterial({ color: 0xd90429, roughness: 0.4 })
      );
      cap.position.y = 45.4;
      lhGroup.add(cap);

      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(8.5, 44, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffe48f,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.rotation.z = Math.PI * 0.5;
      beam.position.set(22, 42.2, 0);
      this.lighthouseBeacon = new THREE.Group();
      this.lighthouseBeacon.position.y = 0;
      this.lighthouseBeacon.add(beam);
      lhGroup.add(this.lighthouseBeacon);
      this.worldGroup.add(lhGroup);

      // 3. Lush 3D Coastal Palm Trees lining the RIGHT ocean promenade + scenic viaduct islands!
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

      // Hero palms right beside the sunlit ocean marina on the right side of the start grid!
      const heroPalms = [
        [ROAD_HALF + 6.5, 2.0, 6],
        [ROAD_HALF + 8.0, 2.0, -24],
        [ROAD_HALF + 7.2, 2.0, -56],
        [ROAD_HALF + 9.0, 2.2, -92],
        [-(ROAD_HALF + 8.5), 2.0, -68],
      ];
      for (const [px, py, pz] of heroPalms) {
        const planter = new THREE.Mesh(
          new THREE.CylinderGeometry(2.6, 3.2, py - track.def.groundY + 1.2, 8),
          new THREE.MeshStandardMaterial({ color: 0xe6c891, roughness: 0.85 })
        );
        planter.position.set(px, track.def.groundY + (py - track.def.groundY) * 0.5, pz);
        this.worldGroup.add(planter);
        buildPalm(px, py, pz, 1.12 + rand() * 0.22);
      }

      for (let i = 36; i < N - 36; i += 14) {
        const s = samples[i];
        const side = i % 28 === 0 ? -1 : 1;
        const p = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF + 7.5 + rand() * 8));
        const isletH = Math.max(1.8, (s.pos.y - track.def.groundY) * 0.35);
        const islet = new THREE.Mesh(
          new THREE.CylinderGeometry(2.2, 4.4, isletH, 8),
          new THREE.MeshStandardMaterial({ color: 0xe8c78b, roughness: 0.9 })
        );
        islet.position.set(p.x, track.def.groundY + isletH * 0.5 - 0.2, p.z);
        this.worldGroup.add(islet);
        buildPalm(p.x, track.def.groundY + isletH - 0.3, p.z, 1.05 + rand() * 0.35);
      }

      // 4. White Luxury Yachts / Sailboats gleaming on the turquoise marina bay right of the start viaduct!
      const hullMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
      const sailMat = new THREE.MeshStandardMaterial({ color: 0xfff8e8, roughness: 0.45, side: THREE.DoubleSide });
      const yachtSpots = [
        [34, -46], [48, -98], [26, -135], [64, -155], [-48, -82], [95, -55], [72, 48], [138, -125],
      ];
      for (const [yx, yz] of yachtSpots) {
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
      // === BIOME 1: NEON RAIN EXPRESSWAY ===
      // 1. Sleek Glowing Neon Light Arches spanning the expressway!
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
        const archW = ROAD_WIDTH + 3.2;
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

      // 2. Towering Illuminated Cyberpunk Skyscrapers flanking the skyway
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
          if (rand() < 0.25) continue;
          const dist = ROAD_HALF + 16 + rand() * 34;
          const p = s.pos.clone().addScaledVector(s.right, side * dist);
          // Avoid placing inside another segment of the track loop
          let tooClose = false;
          for (let j = 0; j < N; j += 16) {
            if (samples[j].pos.distanceTo(p) < ROAD_HALF + 11) {
              tooClose = true;
              break;
            }
          }
          if (tooClose) continue;

          const w = 13 + rand() * 14;
          const d = 13 + rand() * 14;
          const h = 48 + rand() * 115;
          const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bldgMat);
          tower.position.set(p.x, track.def.groundY + h * 0.5, p.z);
          this.worldGroup.add(tower);

          // Glowing neon rooftop trim ring
          const crownMat = rand() > 0.5 ? cyanNeon : pinkNeon;
          const crown = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 1.1, d + 0.6), crownMat);
          crown.position.set(p.x, track.def.groundY + h + 0.5, p.z);
          this.worldGroup.add(crown);
        }
      }
    } else if (biomeId === 2) {
      // === BIOME 2: ALPINE AURORA PASS ===
      // 1. Towering Snow-Capped 3D Mountain Peaks ringing the circuit
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x3b4d6b, roughness: 0.85, flatShading: true });
      const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xeef8ff, roughness: 0.45, flatShading: true });

      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        const dist = 250 + rand() * 140;
        const cx = 80 + Math.cos(ang) * dist;
        const cz = Math.sin(ang) * dist;
        const h = 85 + rand() * 115;
        const r = 46 + rand() * 44;

        const mg = new THREE.Group();
        mg.position.set(cx, track.def.groundY, cz);
        const body = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rockMat);
        body.position.y = h * 0.5;
        mg.add(body);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.44, h * 0.42, 7), snowCapMat);
        cap.position.y = h * 0.79;
        mg.add(cap);
        this.worldGroup.add(mg);
      }

      // 2. Frosted 3D Alpine Pine Trees lining the pass
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3424, roughness: 0.9 });
      const pineMat = new THREE.MeshStandardMaterial({ color: 0x165242, roughness: 0.7, flatShading: true });

      for (let i = 0; i < N; i += 8) {
        const s = samples[i];
        const side = i % 16 === 0 ? -1 : 1;
        const dist = ROAD_HALF + 6.5 + rand() * 14;
        const p = s.pos.clone().addScaledVector(s.right, side * dist);
        const tg = new THREE.Group();
        tg.position.set(p.x, Math.max(track.def.groundY, s.pos.y - 3.5), p.z);
        const sc = 0.85 + rand() * 0.65;
        tg.scale.setScalar(sc);

        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 3.2, 6), trunkMat);
        trunk.position.y = 1.6;
        tg.add(trunk);

        for (let tier = 0; tier < 3; tier++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4 - tier * 0.75, 4.4, 7), pineMat);
          cone.position.y = 4.2 + tier * 2.5;
          tg.add(cone);

          const snowDust = new THREE.Mesh(new THREE.ConeGeometry(2.1 - tier * 0.45, 1.8, 7), snowCapMat);
          snowDust.position.y = 5.6 + tier * 2.5;
          tg.add(snowDust);
        }
        this.worldGroup.add(tg);
      }

      // 3. Glowing Crystal Ice-Bridge Arches framing key sections
      const iceMat = new THREE.MeshStandardMaterial({
        color: 0x7ef7ff,
        emissive: new THREE.Color(0x30c9ff),
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.2,
        transparent: true,
        opacity: 0.82,
      });
      for (let i = 40; i < N - 30; i += 64) {
        const s = samples[i];
        const basis = new THREE.Matrix4().makeBasis(s.right, s.up, s.tangent.clone().negate());
        const ig = new THREE.Group();
        ig.position.copy(s.pos);
        ig.quaternion.setFromRotationMatrix(basis);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(ROAD_HALF + 2.2, 0.9, 6, 18, Math.PI), iceMat);
        ig.add(arch);
        this.worldGroup.add(ig);
      }
    } else if (biomeId === 3) {
      // === BIOME 3: CALDERA MAGMA RUN ===
      // 1. Jagged Obsidian Volcanic Crags & Glowing Magma Fissure Spires
      const basaltMat = new THREE.MeshStandardMaterial({ color: 0x221719, roughness: 0.88, flatShading: true });
      const magmaMat = new THREE.MeshBasicMaterial({ color: 0xff6a00 });

      for (let i = 0; i < N; i += 10) {
        const s = samples[i];
        const side = i % 20 === 0 ? -1 : 1;
        const dist = ROAD_HALF + 8.5 + rand() * 24;
        const p = s.pos.clone().addScaledVector(s.right, side * dist);

        let tooClose = false;
        for (let j = 0; j < N; j += 18) {
          if (samples[j].pos.distanceTo(p) < ROAD_HALF + 7.5) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const h = 18 + rand() * 44;
        const r = 4.5 + rand() * 8.5;
        const crag = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), basaltMat);
        crag.position.set(p.x, track.def.groundY + h * 0.45, p.z);
        crag.rotation.set((rand() - 0.5) * 0.25, rand() * 3, (rand() - 0.5) * 0.25);
        this.worldGroup.add(crag);

        // Glowing molten lava vein collar at base
        if (rand() > 0.35) {
          const glowRing = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r * 1.15, 2.8, 6), magmaMat);
          glowRing.position.set(p.x, track.def.groundY + 1.2, p.z);
          this.worldGroup.add(glowRing);
        }
      }

      // 2. Dramatic Obsidian Volcanic Rib Arches with glowing molten veins spanning key stretches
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

        const arch = new THREE.Mesh(new THREE.TorusGeometry(ROAD_HALF + 2.8, 0.95, 6, 18, Math.PI), magmaArchMat);
        vg.add(arch);
        const vein = new THREE.Mesh(new THREE.TorusGeometry(ROAD_HALF + 2.0, 0.32, 6, 18, Math.PI), magmaMat);
        vg.add(vein);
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
      // Crisp diagonal cyberpunk rain streaks via LineSegments
      const count = 420;
      const positions = new Float32Array(count * 6);
      for (let i = 0; i < count; i++) {
        const x = (rand() - 0.5) * 84;
        const y = rand() * 38;
        const z = (rand() - 0.5) * 84;
        const idx = i * 6;
        positions[idx] = x;
        positions[idx + 1] = y;
        positions[idx + 2] = z;
        positions[idx + 3] = x - 0.35;
        positions[idx + 4] = y - 2.4;
        positions[idx + 5] = z;
      }
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.LineBasicMaterial({
        color: 0x8beeff,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
      });
      this.weatherSystem = new THREE.LineSegments(geom, mat);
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

    const color = weatherType === 'snow' ? 0xffffff : 0xff9b38;
    const size = weatherType === 'snow' ? 0.58 : 0.72;
    const mat = new THREE.PointsMaterial({
      map: this.sparkTex,
      color,
      size,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.weatherSystem = new THREE.Points(geom, mat);
    this.scene.add(this.weatherSystem);
  }

  // Build 8 detailed articulated 3D karts
  syncKartRigs(karts) {
    if (this.kartRigs.length === karts.length) {
      // Check if player livery changed
      const pRig = this.kartRigs[0];
      if (pRig && pRig.liveryKey === `${karts[0].primary}_${karts[0].secondary}`) {
        return;
      }
    }
    this.clearGroup(this.kartsGroup);
    this.kartRigs = karts.map((k) => this.buildKartRig(k));
    for (const rig of this.kartRigs) {
      this.kartsGroup.add(rig.root);
    }
  }

  buildKartRig(kart) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const liveryTex = createKartLiveryTexture(kart.primary, kart.secondary, kart.accent, kart.num);
    const chassisMat = new THREE.MeshStandardMaterial({
      map: liveryTex,
      roughness: 0.24,
      metalness: 0.42,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: kart.secondary,
      roughness: 0.26,
      metalness: 0.52,
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x161c2a,
      roughness: 0.48,
      metalness: 0.45,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe6eef8,
      roughness: 0.14,
      metalness: 0.92,
    });

    // 1. Wide low carbon floor pan & front aero splitter
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.22, 3.15), carbonMat);
    floor.position.set(0, 0.36, 0);
    floor.castShadow = true;
    bodyGroup.add(floor);

    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.14, 0.58), accentMat);
    frontWing.position.set(0, 0.32, -1.58);
    frontWing.castShadow = true;
    bodyGroup.add(frontWing);

    // 2. Sculpted main racing chassis body + tapered nosecone
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.46, 2.05), chassisMat);
    mainBody.position.set(0, 0.64, 0.08);
    mainBody.castShadow = true;
    bodyGroup.add(mainBody);

    const noseCone = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 1.08), chassisMat);
    noseCone.position.set(0, 0.54, -1.24);
    noseCone.rotation.x = 0.16;
    noseCone.castShadow = true;
    bodyGroup.add(noseCone);

    // Dual glowing LED headlights on front nose
    const headLightMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff });
    for (const sx of [-0.38, 0.38]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.08), headLightMat);
      hl.position.set(sx, 0.52, -1.76);
      bodyGroup.add(hl);
    }

    // 3. Sculpted Sidepods with intake accents
    for (const sx of [-0.84, 0.84]) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 1.52), accentMat);
      pod.position.set(sx, 0.58, 0.14);
      pod.castShadow = true;
      bodyGroup.add(pod);

      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.12), carbonMat);
      vent.position.set(sx, 0.6, -0.6);
      bodyGroup.add(vent);
    }

    // 4. Elevated Rear Wing Spoiler + Pylons + Rear Taillight Bar
    for (const sx of [-0.62, 0.62]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.38), carbonMat);
      pylon.position.set(sx, 1.02, 1.24);
      pylon.rotation.x = -0.18;
      bodyGroup.add(pylon);
    }
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.12, 0.52), accentMat);
    wingBlade.position.set(0, 1.38, 1.34);
    wingBlade.rotation.x = 0.18;
    wingBlade.castShadow = true;
    bodyGroup.add(wingBlade);

    for (const sx of [-1.06, 1.06]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.64), chassisMat);
      endplate.position.set(sx, 1.38, 1.34);
      bodyGroup.add(endplate);
    }

    const tailLight = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.14, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xff2a4b })
    );
    tailLight.position.set(0, 0.76, 1.15);
    bodyGroup.add(tailLight);

    // 5. Chrome Roll Hoop
    const rollHoop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 8, 16, Math.PI), chromeMat);
    rollHoop.position.set(0, 1.05, 0.64);
    bodyGroup.add(rollHoop);

    // 6. Articulated Driver Torso + Glossy Visored Helmet
    const driverGroup = new THREE.Group();
    driverGroup.position.set(0, 0.88, 0.12);

    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 0.52, 10),
      new THREE.MeshStandardMaterial({ color: kart.primary, roughness: 0.45 })
    );
    torso.position.y = 0.22;
    driverGroup.add(torso);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 16, 14),
      new THREE.MeshStandardMaterial({ color: kart.helmet, roughness: 0.15, metalness: 0.45 })
    );
    helmet.position.set(0, 0.68, -0.02);
    helmet.castShadow = true;
    driverGroup.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.365, 14, 10, -Math.PI * 0.78, Math.PI * 0.56, Math.PI * 0.28, Math.PI * 0.34),
      new THREE.MeshStandardMaterial({ color: 0x06101e, roughness: 0.08, metalness: 0.92 })
    );
    visor.position.copy(helmet.position);
    driverGroup.add(visor);
    bodyGroup.add(driverGroup);

    // 7. Four Articulated Rubber Wheels with Metallic Alloy Hubs
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x12151c, roughness: 0.82, metalness: 0.1 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xdfe7f5, roughness: 0.22, metalness: 0.86 });

    const wheels = [];
    const frontPivots = [];
    const wheelPositions = [
      { x: -1.1, y: 0.38, z: -1.04, r: 0.38, w: 0.38, front: true },
      { x: 1.1, y: 0.38, z: -1.04, r: 0.38, w: 0.38, front: true },
      { x: -1.16, y: 0.44, z: 1.02, r: 0.44, w: 0.48, front: false },
      { x: 1.16, y: 0.44, z: 1.02, r: 0.44, w: 0.48, front: false },
    ];

    for (const wp of wheelPositions) {
      const pivot = new THREE.Group();
      pivot.position.set(wp.x, wp.y, wp.z);

      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(wp.r, wp.r, wp.w, 16), tireMat);
      tire.rotation.z = Math.PI * 0.5;
      tire.castShadow = true;
      spinGroup.add(tire);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(wp.r * 0.56, wp.r * 0.56, wp.w + 0.04, 10), hubMat);
      hub.rotation.z = Math.PI * 0.5;
      spinGroup.add(hub);

      // Spoke bar so wheel spin is visibly readable
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(wp.w + 0.06, wp.r * 1.1, 0.08), accentMat);
      spinGroup.add(spoke);

      pivot.add(spinGroup);
      root.add(pivot);
      wheels.push(spinGroup);
      if (wp.front) frontPivots.push(pivot);
    }

    // 8. Twin Rear Exhaust Pipes + Dynamic Additive Nitro Flame Cones
    const flames = [];
    const flameOuterMat = new THREE.MeshBasicMaterial({
      color: 0x00f2ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flameCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (const sx of [-0.42, 0.42]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.52, 10), chromeMat);
      pipe.rotation.x = Math.PI * 0.5;
      pipe.position.set(sx, 0.56, 1.38);
      bodyGroup.add(pipe);

      const flameGroup = new THREE.Group();
      flameGroup.position.set(sx, 0.56, 1.66);

      const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.8, 10), flameOuterMat.clone());
      outerCone.rotation.x = Math.PI * 0.5;
      outerCone.position.z = 0.85;
      flameGroup.add(outerCone);

      const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.1, 8), flameCoreMat);
      innerCone.rotation.x = Math.PI * 0.5;
      innerCone.position.z = 0.52;
      flameGroup.add(innerCone);

      flameGroup.visible = false;
      bodyGroup.add(flameGroup);
      flames.push({ group: flameGroup, outerMat: outerCone.material });
    }

    // 9. Active 3D Translucent Hexagonal AEGIS DOME Shield Sphere
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(0, 0.92, 0);
    const shieldMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.22, 1),
      new THREE.MeshBasicMaterial({
        color: 0x00f2ff,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const shieldWire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.25, 1),
      new THREE.MeshBasicMaterial({
        color: 0x52ffea,
        wireframe: true,
        transparent: true,
        opacity: 0.44,
        blending: THREE.AdditiveBlending,
      })
    );
    shieldGroup.add(shieldMesh, shieldWire);
    shieldGroup.visible = false;
    root.add(shieldGroup);

    // 10. Solar Overdrive Twin Energy Rings
    const overdriveGroup = new THREE.Group();
    overdriveGroup.position.set(0, 0.82, 0);
    const odRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.08, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    odRing1.rotation.x = Math.PI * 0.5;
    const odRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.25, 0.06, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff3dc8, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
    );
    odRing2.rotation.set(Math.PI * 0.35, 0.4, 0);
    overdriveGroup.add(odRing1, odRing2);
    overdriveGroup.visible = false;
    root.add(overdriveGroup);

    return {
      root,
      bodyGroup,
      driverGroup,
      wheels,
      frontPivots,
      flames,
      shieldGroup,
      shieldMesh,
      shieldWire,
      overdriveGroup,
      odRing1,
      odRing2,
      liveryKey: `${kart.primary}_${kart.secondary}`,
    };
  }

  createOrbMesh() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xe6ffff })
    );
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(1.02, 16, 16),
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.11, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x00f2ff })
    );
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(1.38, 0.11, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xff3dc8 })
    );
    ring2.rotation.x = Math.PI * 0.5;

    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.sparkTex,
        color: 0x00f2ff,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    flare.scale.set(2.9, 2.9, 1);

    g.add(core, glow, ring1, ring2, flare);
    g.userData = { ring1, ring2 };
    return g;
  }

  createMineMesh() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: new THREE.Color(0x00b4ff),
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.3,
    });
    const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), mat);
    main.position.y = 0.85;
    g.add(main);

    const baseRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.1, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x99f6ff, blending: THREE.AdditiveBlending })
    );
    baseRing.rotation.x = Math.PI * 0.5;
    baseRing.position.y = 0.15;
    g.add(baseRing);
    return g;
  }

  createEmpMesh() {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.045, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mesh.rotation.x = Math.PI * 0.5;
    return mesh;
  }

  render(engine, dt = 0.016) {
    const track = engine.track;
    this.buildWorld(track);
    this.syncKartRigs(engine.karts);

    const t = engine.elapsedAnim;

    // Consume transient engine events
    while (engine.events.length > 0) {
      const ev = engine.events.shift();
      if (ev.type === 'shake') {
        this.camShake = Math.max(this.camShake, ev.strength);
      } else if (ev.type === 'confetti') {
        const pPos = trackToWorld(track, engine.player.s, engine.player.d, 2.0).worldPos;
        this.triggerConfetti(pPos);
      }
    }

    // Animate scrolling textures (boost pads, ocean waves, molten lava)
    this.boostTex.offset.y = -(t * 1.4) % 1;
    if (this.groundMat && this.groundMat.map) {
      if (track.def.groundType === 'ocean') {
        this.groundMat.map.offset.x = (t * 0.018) % 1;
        this.groundMat.map.offset.y = (t * 0.012) % 1;
      } else if (track.def.groundType === 'lava') {
        this.groundMat.map.offset.y = (t * 0.025) % 1;
      }
    }

    // Animate Lighthouse beacon & Aurora curtains
    if (this.lighthouseBeacon) {
      this.lighthouseBeacon.rotation.y = t * 0.75;
    }
    this.auroraMeshes.forEach((m, i) => {
      m.material.opacity = 0.24 + Math.sin(t * 1.1 + i * 1.7) * 0.08;
    });

    // Animate Gantry Countdown Lights
    for (let i = 0; i < this.gantryLights.length; i++) {
      const m = this.gantryLights[i];
      if (engine.phase === 'countdown') {
        const c = engine.countdownTimer;
        if (c > 2.1) {
          m.emissive.setHex(0xff2a2a);
          m.emissiveIntensity = i < 1 ? 3.2 : 0.2;
        } else if (c > 1.1) {
          m.emissive.setHex(0xff9f1c);
          m.emissiveIntensity = i < 3 ? 3.2 : 0.2;
        } else {
          m.emissive.setHex(0xffd24c);
          m.emissiveIntensity = 3.5;
        }
      } else {
        m.emissive.setHex(0x22ff88);
        m.emissiveIntensity = 2.6;
      }
    }

    // Animate Item Crates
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

    // Update all 8 3D Karts
    for (let i = 0; i < engine.karts.length; i++) {
      const kart = engine.karts[i];
      const rig = this.kartRigs[i];
      const { worldPos, frame } = trackToWorld(track, kart.s, kart.d, kart.h);

      rig.root.position.copy(worldPos);
      const basis = new THREE.Matrix4().makeBasis(frame.right, frame.up, frame.tangent.clone().negate());
      rig.root.quaternion.setFromRotationMatrix(basis);

      // Apply drift yaw, spinout, and corner lean
      rig.bodyGroup.rotation.y = -kart.visualYaw + kart.spinAngle;
      rig.bodyGroup.rotation.z = kart.bodyRoll;
      rig.driverGroup.rotation.z = kart.bodyRoll * 1.6;

      // Wheel spin & front steering angle
      for (const w of rig.wheels) w.rotation.x = -kart.wheelSpin;
      for (const fp of rig.frontPivots) fp.rotation.y = -kart.steerAngle;

      // Exhaust Nitro Flames (including subtle hot idle rev flames on starting grid!)
      const boostActive = kart.boostTimer > 0 || kart.overdriveTimer > 0;
      const revIdle = engine.phase === 'countdown';
      const flameColor = kart.overdriveTimer > 0
        ? 0xffd24c
        : (kart.driftTier === 3 ? 0xff3dc8 : (revIdle ? 0xff7b29 : 0x00f2ff));
      for (const fl of rig.flames) {
        fl.group.visible = boostActive || revIdle || kart.speed > 76;
        fl.outerMat.color.setHex(flameColor);
        const pulse = 0.85 + Math.sin(t * 42 + i) * 0.25;
        const scaleZ = kart.overdriveTimer > 0
          ? 1.75 * pulse
          : (boostActive ? 1.25 * pulse : (revIdle ? 0.36 * pulse : 0.52 * pulse));
        const widthScale = boostActive ? 1.05 : (revIdle ? 0.62 : 0.72);
        fl.group.scale.set(widthScale, widthScale, scaleZ);
      }

      // 3D Translucent Hexagonal AEGIS DOME
      const showShield = kart.shieldTimer > 0 || kart.overdriveTimer > 0;
      rig.shieldGroup.visible = showShield;
      if (showShield) {
        rig.shieldGroup.rotation.y = t * 1.4;
        rig.shieldGroup.rotation.x = Math.sin(t * 0.9) * 0.3;
        const col = kart.shieldTimer > 0 && engine.showcaseType === 'items'
          ? 0x00f2ff
          : (kart.overdriveTimer > 0 ? 0xffbe2e : 0x34d399);
        rig.shieldMesh.material.color.setHex(col);
        rig.shieldWire.material.color.setHex(col === 0x00f2ff ? 0x7df9ff : 0xffe985);
      }

      // Solar Overdrive Energy Rings
      const odOn = kart.overdriveTimer > 0;
      rig.overdriveGroup.visible = odOn;
      if (odOn) {
        rig.odRing1.rotation.z = t * 5.0;
        rig.odRing2.rotation.y = -t * 4.2;
      }

      // Spawn rear-tire drift sparks & Overdrive plasma sparks (live play only; showcase uses crisp seeded fan)
      if (!engine.isShowcase && ((kart.isDrifting && kart.driftTier > 0) || odOn)) {
        const sparkColor = odOn
          ? (Math.sin(t * 25) > 0 ? 0xffd24c : 0xff3dc8)
          : (kart.driftTier === 1 ? 0x00f2ff : (kart.driftTier === 2 ? 0xffd24c : 0xff3dc8));
        for (const side of [-1.05, 1.05]) {
          const sp = worldPos
            .clone()
            .addScaledVector(frame.right, side)
            .addScaledVector(frame.tangent, -1.25)
            .addScaledVector(frame.up, 0.28);
          const vel = frame.tangent
            .clone()
            .multiplyScalar(-10 - Math.random() * 12)
            .addScaledVector(frame.right, side * (3 + Math.random() * 5))
            .addScaledVector(frame.up, 2.5 + Math.random() * 4.5);
          this.spawnSpark(sp, vel, sparkColor, kart.driftTier === 3 || odOn ? 0.95 : 0.72, 0.34);
        }
      }
    }

    // Seed showcase sparks densely so static screenshot captures blaze with drift energy!
    if (engine.isShowcase && (engine.showcaseType === 'drift' || engine.showcaseType === 'items')) {
      this.seedShowcaseSparks(engine);
    }

    // Sync Dynamic Slipstream Tether Ribbon
    const player = engine.player;
    const pWorld = trackToWorld(track, player.s, player.d, player.h + 0.85);
    if (player.slipstreamTarget !== null && engine.karts[player.slipstreamTarget]) {
      const tgt = engine.karts[player.slipstreamTarget];
      const tWorld = trackToWorld(track, tgt.s, tgt.d, tgt.h + 0.85).worldPos;
      const dist = pWorld.worldPos.distanceTo(tWorld);
      if (dist > 3 && dist < 38) {
        this.slipstreamMesh.visible = true;
        this.slipstreamMesh.position.lerpVectors(pWorld.worldPos, tWorld, 0.5);
        this.slipstreamMesh.lookAt(tWorld);
        this.slipstreamMesh.scale.set(1, 1, dist);
        this.slipstreamMesh.material.opacity = 0.28 + 0.16 * Math.sin(t * 14);
      } else {
        this.slipstreamMesh.visible = false;
      }
    } else {
      this.slipstreamMesh.visible = false;
    }

    // Sync Homing 3D Pulse Orbs, Cryo Mines & EMP Rings
    this.syncDynamicEntities(engine, t);

    // Update Spark Particles & Confetti
    this.updateSparks(dt);
    this.updateConfetti(dt);

    // Move shadow-casting directional light & player neon point light with player kart
    const sunDir = track.def.sunDir;
    this.sunLight.position.set(
      pWorld.worldPos.x + sunDir[0] * 0.55,
      pWorld.worldPos.y + sunDir[1] * 0.85,
      pWorld.worldPos.z + sunDir[2] * 0.55
    );
    this.sunLight.target.position.copy(pWorld.worldPos);
    this.sunLight.target.updateMatrixWorld();

    this.playerLight.position.copy(pWorld.worldPos).add(new THREE.Vector3(0, 1.8, 0));
    if (player.overdriveTimer > 0) {
      this.playerLight.color.setHex(0xffbe2e);
      this.playerLight.intensity = 4.5;
    } else if (player.isDrifting && player.driftTier > 0) {
      this.playerLight.color.setHex(player.driftTier === 3 ? 0xff3dc8 : (player.driftTier === 2 ? 0xffd24c : 0x00f2ff));
      this.playerLight.intensity = 3.2;
    } else if (player.boostTimer > 0) {
      this.playerLight.color.setHex(0x00f2ff);
      this.playerLight.intensity = 2.8;
    } else {
      this.playerLight.intensity = track.def.id === 1 ? 1.2 : 0.0;
    }

    // Update Weather around player
    this.updateWeather(pWorld.worldPos, dt);

    // Update Camera (Title Orbital Showcase vs Dynamic Chase Camera)
    this.updateCamera(engine, pWorld, dt);

    this.renderer.render(this.scene, this.camera);
  }

  seedShowcaseSparks(engine) {
    const track = engine.track;
    const p = engine.player;
    const { worldPos, frame } = trackToWorld(track, p.s, p.d, p.h);
    const isDrift = engine.showcaseType === 'drift';
    const colors = isDrift ? [0xff3dc8, 0xffd24c, 0x00f2ff, 0xffffff] : [0xffd24c, 0xff6a00, 0x00f2ff];
    const rand = seededRand(isDrift ? 777 : 888);

    // Crisp individual fanning spark stars streaking cleanly behind BOTH rear tires!
    let idx = 0;
    for (let k = 0; k < 56 && idx < this.sparks.length; k++) {
      const sp = this.sparks[idx++];
      const tireSide = k % 2 === 0 ? -1.18 : 1.18;
      const back = 1.25 + rand() * 6.4;
      const fanOut = (isDrift ? back * 0.34 : 0) + (rand() - 0.5) * 1.2;
      const up = 0.18 + Math.pow(rand(), 1.4) * 1.65;
      const pos = worldPos
        .clone()
        .addScaledVector(frame.right, tireSide + fanOut)
        .addScaledVector(frame.tangent, -back)
        .addScaledVector(frame.up, up);
      sp.sprite.position.copy(pos);
      sp.sprite.material.color.setHex(colors[k % colors.length]);
      sp.sprite.material.opacity = Math.max(0.25, 0.95 - (back / 7.8) * 0.65);
      sp.sprite.scale.setScalar(0.38 + rand() * 0.58);
      sp.sprite.visible = true;
      sp.life = 0.25;
    }
  }

  syncDynamicEntities(engine, t) {
    const track = engine.track;

    // Orbs
    const activeOrbIds = new Set();
    for (const orb of engine.orbs) {
      activeOrbIds.add(orb.id);
      let mesh = this.orbMeshes.get(orb.id);
      if (!mesh) {
        mesh = this.createOrbMesh();
        this.dynamicGroup.add(mesh);
        this.orbMeshes.set(orb.id, mesh);
      }
      const { worldPos } = trackToWorld(track, orb.s, orb.d, 1.35 + Math.sin(t * 8) * 0.15);
      mesh.position.copy(worldPos);
      mesh.userData.ring1.rotation.y = t * 7.5;
      mesh.userData.ring2.rotation.z = -t * 6.8;
    }
    for (const [id, mesh] of this.orbMeshes.entries()) {
      if (!activeOrbIds.has(id)) {
        this.dynamicGroup.remove(mesh);
        this.orbMeshes.delete(id);
      }
    }

    // Mines
    const activeMineIds = new Set();
    for (const mine of engine.mines) {
      activeMineIds.add(mine.id);
      let mesh = this.mineMeshes.get(mine.id);
      if (!mesh) {
        mesh = this.createMineMesh();
        this.dynamicGroup.add(mesh);
        this.mineMeshes.set(mine.id, mesh);
      }
      const { worldPos } = trackToWorld(track, mine.s, mine.d, 0.1);
      mesh.position.copy(worldPos);
      mesh.rotation.y = t * 2.5;
    }
    for (const [id, mesh] of this.mineMeshes.entries()) {
      if (!activeMineIds.has(id)) {
        this.dynamicGroup.remove(mesh);
        this.mineMeshes.delete(id);
      }
    }

    // EMP Rings
    const activeEmpIds = new Set();
    for (const ring of engine.empRings) {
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
      mesh.material.opacity = Math.max(0.15, Math.min(0.88, ring.life * 1.4));
    }
    for (const [id, mesh] of this.empMeshes.entries()) {
      if (!activeEmpIds.has(id)) {
        this.dynamicGroup.remove(mesh);
        this.empMeshes.delete(id);
      }
    }
  }

  updateSparks(dt) {
    for (const p of this.sparks) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.sprite.visible = false;
        } else {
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
        if (arr[i + 1] < 0) {
          arr[i + 1] += 38;
          arr[i + 4] += 38;
        }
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
      } else {
        if (arr[i + 1] < 0) arr[i + 1] = 42;
      }
    }
    pos.needsUpdate = true;
  }

  updateCamera(engine, pWorld, dt) {
    const t = engine.elapsedAnim;
    const track = engine.track;

    if (engine.phase === 'title') {
      // Sweeping orbital 3D camera showcasing the starting grid & SOLARIS GP gantry
      const focus = sampleTrack(track, track.totalLength - 12).pos;
      const angle = 0.45 + Math.sin(t * 0.25) * 0.42;
      const radius = 26;
      this.camera.position.set(
        focus.x + Math.sin(angle) * radius,
        focus.y + 10.5 + Math.sin(t * 0.4) * 1.5,
        focus.z + Math.cos(angle) * radius
      );
      this.camera.lookAt(focus.x, focus.y + 3.2, focus.z - 16);
      this.camera.fov = 58;
      this.camera.updateProjectionMatrix();
      return;
    }

    const player = engine.player;
    const frame = pWorld.frame;

    // Determine desired chase camera offset
    let backDist = 8.9;
    let heightOff = 3.75;
    let lookAhead = 15.5;
    let sideOff = player.isDrifting ? player.driftDir * 1.25 : 0;

    if (engine.isShowcase && engine.showcaseType === 'grid') {
      // Heroic slightly elevated grid camera showing player + 5 rivals + full SOLARIS GP gantry + marina ocean
      backDist = 9.4;
      heightOff = 4.4;
      lookAhead = 24.0;
      sideOff = -0.35;
    } else if (engine.isShowcase && engine.showcaseType === 'finish') {
      // Dramatic finish-line victory angle: winning SOLARIS kart framed on left, emerald/violet Aurora sweeping upper sky!
      backDist = 9.6;
      heightOff = 3.2;
      lookAhead = 26.0;
      sideOff = 4.2;
    } else if (engine.phase === 'finished') {
      const orbitA = t * 0.55;
      this.camera.position.set(
        pWorld.worldPos.x + Math.sin(orbitA) * 10.5,
        pWorld.worldPos.y + 4.2,
        pWorld.worldPos.z + Math.cos(orbitA) * 10.5
      );
      this.camera.lookAt(pWorld.worldPos.x, pWorld.worldPos.y + 1.4, pWorld.worldPos.z);
      return;
    }

    const desiredPos = pWorld.worldPos
      .clone()
      .addScaledVector(frame.tangent, -backDist)
      .addScaledVector(frame.up, heightOff)
      .addScaledVector(frame.right, sideOff);

    const desiredLook = pWorld.worldPos
      .clone()
      .addScaledVector(frame.tangent, lookAhead)
      .addScaledVector(frame.up, engine.isShowcase && engine.showcaseType === 'finish' ? 4.8 : 1.55);

    if (!this.camInitialized || engine.isShowcase) {
      this.camPos.copy(desiredPos);
      this.camLook.copy(desiredLook);
      this.camInitialized = true;
    } else {
      const lerpFactor = Math.min(1, dt * 8.5);
      this.camPos.lerp(desiredPos, lerpFactor);
      this.camLook.lerp(desiredLook, Math.min(1, dt * 11.0));
    }

    // Dynamic FOV kick with speed & Solar Overdrive
    const speedRatio = Math.min(1.4, player.speed / 88);
    const targetFov = 60 + speedRatio * 12 + (player.overdriveTimer > 0 ? 9 : (player.boostTimer > 0 ? 5 : 0));
    this.camFov += (targetFov - this.camFov) * (engine.isShowcase ? 1 : Math.min(1, dt * 6));
    this.camera.fov = this.camFov;
    this.camera.updateProjectionMatrix();

    // Camera shake decay
    let sx = 0, sy = 0;
    if (this.camShake > 0.01) {
      sx = (Math.random() - 0.5) * this.camShake;
      sy = (Math.random() - 0.5) * this.camShake;
      this.camShake *= Math.pow(0.05, dt);
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);

    // Subtle dynamic corner roll
    const targetRoll = -player.bodyRoll * 0.45 + frame.bank * 0.35;
    this.camRoll += (targetRoll - this.camRoll) * (engine.isShowcase ? 1 : Math.min(1, dt * 7));
    this.camera.rotateZ(this.camRoll);
  }
}
