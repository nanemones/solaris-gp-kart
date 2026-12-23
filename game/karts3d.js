// Solaris GP: Apex — Sculpted 3D Karts with Contact Shadows, F1 Visor Helmets & Ghost Support

import { createContactShadowTexture, createKartLiveryTexture, createSparkTexture } from './textures.js';

const THREE = window.THREE;
const addM = (p, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); if (rx || ry || rz) o.rotation.set(rx, ry, rz); p.add(o); return o; };

const HULL_GEOM = (() => {
  const s = new THREE.Shape();
  s.moveTo(-1.72, 0.28); s.lineTo(-1.58, 0.44); s.lineTo(-0.78, 0.72); s.lineTo(-0.35, 0.78);
  s.lineTo(-0.18, 0.56); s.lineTo(0.48, 0.56); s.lineTo(0.72, 0.92); s.lineTo(1.26, 0.86);
  s.lineTo(1.36, 0.34); s.lineTo(1.18, 0.24); s.lineTo(-1.55, 0.24); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.92, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 3 });
  g.translate(0, 0, -0.46); g.rotateY(-Math.PI * 0.5); return g;
})();

let SHADOW_TEX = null, GLOW_TEX = null;

export function createSculptedKartMesh(kart, isGhost = false) {
  if (!SHADOW_TEX) SHADOW_TEX = createContactShadowTexture();
  if (!GLOW_TEX) GLOW_TEX = createSparkTexture();
  const root = new THREE.Group(), bodyGroup = new THREE.Group(); root.add(bodyGroup);
  const gp = isGhost ? { transparent: true, opacity: 0.42 } : {};
  const livTex = createKartLiveryTexture(kart.primary, kart.secondary, kart.accent, kart.num);
  const chM = new THREE.MeshStandardMaterial({ color: isGhost ? 0x00f2ff : kart.primary, roughness: 0.2, metalness: 0.5, ...gp });
  const decM = new THREE.MeshStandardMaterial({ map: livTex, roughness: 0.22, metalness: 0.44, ...gp });
  const accM = new THREE.MeshStandardMaterial({ color: isGhost ? 0x80ffff : kart.secondary, roughness: 0.22, metalness: 0.56, ...gp });
  const rimM = new THREE.MeshStandardMaterial({ color: kart.rim || kart.secondary, roughness: 0.18, metalness: 0.85, ...gp });
  const carbM = new THREE.MeshStandardMaterial({ color: 0x141a28, roughness: 0.45, metalness: 0.5, ...gp });
  const chrM = new THREE.MeshStandardMaterial({ color: 0xeaf2fc, roughness: 0.12, metalness: 0.94, ...gp });

  // Grounded radial contact shadow plane directly beneath kart
  if (!isGhost) addM(root, new THREE.PlaneGeometry(3.45, 4.45), new THREE.MeshBasicMaterial({ map: SHADOW_TEX, transparent: true, depthWrite: false }), 0, 0.04, 0, -Math.PI * 0.5);

  const hull = addM(bodyGroup, HULL_GEOM, chM); hull.castShadow = !isGhost; hull.receiveShadow = true;
  addM(bodyGroup, new THREE.BoxGeometry(0.84, 0.08, 1.12), decM, 0, 0.67, -1.04, 0.22);
  addM(bodyGroup, new THREE.BoxGeometry(1.88, 0.14, 2.75), carbM, 0, 0.25, 0.06).castShadow = !isGhost;
  addM(bodyGroup, new THREE.BoxGeometry(2.24, 0.11, 0.54), accM, 0, 0.3, -1.68, 0.08);

  const hlM = new THREE.MeshBasicMaterial({ color: 0xecfdff }), tlM = new THREE.MeshBasicMaterial({ color: 0xff2244 });
  for (const s of [-1, 1]) {
    addM(bodyGroup, new THREE.BoxGeometry(0.08, 0.28, 0.62), chM, s * 1.12, 0.36, -1.66);
    addM(bodyGroup, new THREE.BoxGeometry(0.24, 0.09, 0.08), hlM, s * 0.34, 0.52, -1.62);
    for (const y of [0.36, 0.5]) addM(bodyGroup, new THREE.CylinderGeometry(0.032, 0.032, 0.84, 6), chrM, s * 0.68, y, -1.05, 0, 0, Math.PI * 0.5);
    addM(bodyGroup, new THREE.BoxGeometry(0.46, 0.38, 1.48), chM, s * 0.82, 0.5, 0.16).castShadow = !isGhost;
    addM(bodyGroup, new THREE.BoxGeometry(0.48, 0.1, 1.38), accM, s * 0.82, 0.66, 0.16);
    addM(bodyGroup, new THREE.BoxGeometry(0.34, 0.24, 0.12), carbM, s * 0.82, 0.5, -0.56);
    addM(bodyGroup, new THREE.BoxGeometry(0.1, 0.66, 0.36), carbM, s * 0.56, 1.06, 1.24, -0.22);
    addM(bodyGroup, new THREE.BoxGeometry(0.08, 0.46, 0.66), chM, s * 1.07, 1.38, 1.35);
    addM(bodyGroup, new THREE.BoxGeometry(0.38, 0.12, 0.1), tlM, s * 0.42, 0.74, 1.39);
  }
  addM(bodyGroup, new THREE.BoxGeometry(2.14, 0.1, 0.44), accM, 0, 1.34, 1.32, 0.14).castShadow = !isGhost;
  addM(bodyGroup, new THREE.BoxGeometry(2.08, 0.08, 0.24), chM, 0, 1.48, 1.44, 0.34);
  addM(bodyGroup, new THREE.TorusGeometry(0.4, 0.055, 8, 18, Math.PI), chrM, 0, 0.96, 0.56);
  addM(bodyGroup, new THREE.TorusGeometry(0.44, 0.04, 8, 18, Math.PI), carbM, 0, 1.04, -0.14, Math.PI * 0.48);
  addM(bodyGroup, new THREE.TorusGeometry(0.18, 0.032, 8, 16), carbM, 0, 0.92, -0.34, -0.45);

  // Driver torso, steering arms & glossy F1 visored helmet
  const driverGroup = new THREE.Group(); driverGroup.position.set(0, 0.76, 0.12);
  addM(driverGroup, new THREE.CylinderGeometry(0.28, 0.36, 0.52, 12), new THREE.MeshStandardMaterial({ color: kart.primary, roughness: 0.4, ...gp }), 0, 0.22, 0);
  for (const s of [-1, 1]) addM(driverGroup, new THREE.CylinderGeometry(0.075, 0.085, 0.52, 8), accM, s * 0.26, 0.28, -0.2, 1.22, 0, s * 0.32);
  const hg = new THREE.Group(); hg.position.set(0, 0.68, -0.02);
  const sh = addM(hg, new THREE.SphereGeometry(0.35, 18, 16), new THREE.MeshStandardMaterial({ color: isGhost ? 0x00f2ff : kart.helmet, roughness: 0.14, metalness: 0.48, ...gp }));
  sh.scale.set(0.95, 0.96, 1.1); sh.castShadow = !isGhost;
  addM(hg, new THREE.BoxGeometry(0.11, 0.4, 0.58), accM, 0, 0.18, 0.04);
  addM(hg, new THREE.CylinderGeometry(0.355, 0.355, 0.2, 18, 1, true, -Math.PI * 0.38, Math.PI * 0.76), new THREE.MeshStandardMaterial({ color: 0x040b18, roughness: 0.05, metalness: 0.96, side: THREE.DoubleSide }), 0, 0.02, -0.05, 0, Math.PI);
  addM(hg, new THREE.BoxGeometry(0.28, 0.035, 0.04), new THREE.MeshBasicMaterial({ color: 0xe8fbff }), 0.08, 0.06, -0.39);
  driverGroup.add(hg); bodyGroup.add(driverGroup);

  // 4 Articulated Tires + 5-Spoke Alloy Rims + Colored Brake Calipers
  const tireM = new THREE.MeshStandardMaterial({ color: 0x131720, roughness: 0.76, metalness: 0.14, ...gp }), calM = new THREE.MeshBasicMaterial({ color: kart.primary });
  const wheels = [], frontPivots = [];
  for (const [x, y, z, r, w, front] of [[-1.14, 0.38, -1.04, 0.38, 0.4, 1], [1.14, 0.38, -1.04, 0.38, 0.4, 1], [-1.22, 0.46, 1.02, 0.46, 0.52, 0], [1.22, 0.46, 1.02, 0.46, 0.52, 0]]) {
    const piv = new THREE.Group(); piv.position.set(x, y, z);
    const sp = new THREE.Group();
    addM(sp, new THREE.CylinderGeometry(r, r, w, 18), tireM, 0, 0, 0, 0, 0, Math.PI * 0.5).castShadow = !isGhost;
    addM(sp, new THREE.CylinderGeometry(r * 0.62, r * 0.62, w + 0.04, 12), rimM, 0, 0, 0, 0, 0, Math.PI * 0.5);
    addM(sp, new THREE.BoxGeometry(w + 0.06, r * 1.12, 0.075), chrM);
    addM(sp, new THREE.BoxGeometry(w + 0.06, 0.075, r * 1.12), chrM);
    addM(piv, new THREE.BoxGeometry(0.12, r * 0.55, r * 0.45), calM, x > 0 ? -0.18 : 0.18, 0, -0.08);
    piv.add(sp); root.add(piv); wheels.push(sp); if (front) frontPivots.push(piv);
  }

  // Twin Exhausts + Nitro Flame Cones + Bloom Halo Sprites
  const flames = [], fCoreM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const sx of [-0.42, 0.42]) {
    addM(bodyGroup, new THREE.CylinderGeometry(0.12, 0.15, 0.54, 10), chrM, sx, 0.54, 1.44, Math.PI * 0.5);
    const fg = new THREE.Group(); fg.position.set(sx, 0.54, 1.72); fg.visible = false;
    const oM = new THREE.MeshBasicMaterial({ color: 0x00f2ff, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending, depthWrite: false });
    addM(fg, new THREE.ConeGeometry(0.24, 1.85, 10), oM, 0, 0, 0.88, Math.PI * 0.5);
    addM(fg, new THREE.ConeGeometry(0.12, 1.15, 8), fCoreM, 0, 0, 0.54, Math.PI * 0.5);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW_TEX, color: 0x00f2ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(1.5, 1.5, 1); halo.position.z = 0.22; fg.add(halo);
    bodyGroup.add(fg); flames.push({ group: fg, outerMat: oM, haloMat: halo.material });
  }

  const shieldGroup = new THREE.Group(); shieldGroup.position.y = 0.72; shieldGroup.visible = false;
  addM(shieldGroup, new THREE.TorusGeometry(1.95, 0.08, 10, 32), new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending }), 0, 0, 0, Math.PI * 0.5);
  const overdriveGroup = new THREE.Group(); overdriveGroup.position.y = 0.42; overdriveGroup.visible = false;
  const odRing = addM(overdriveGroup, new THREE.TorusGeometry(2.05, 0.075, 8, 36), new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }), 0, 0, 0, Math.PI * 0.5);

  const spinStarsGroup = new THREE.Group(); spinStarsGroup.position.y = 1.98; spinStarsGroup.visible = false;
  for (let i = 0; i < 4; i++) addM(spinStarsGroup, new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x00f2ff : 0xffe14d }), Math.cos(i * 1.57) * 1.15, Math.sin(i * 1.5) * 0.16, Math.sin(i * 1.57) * 1.15);
  addM(spinStarsGroup, new THREE.TorusGeometry(1.15, 0.045, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.88 }), 0, 0, 0, Math.PI * 0.5);
  root.add(shieldGroup, overdriveGroup, spinStarsGroup);

  return { root, bodyGroup, driverGroup, wheels, frontPivots, flames, shieldGroup, overdriveGroup, odRing, spinStarsGroup, liveryKey: `${kart.primary}_${kart.secondary}` };
}

export function updateKartMeshVisuals(rig, kart, worldPos, frame, t, race) {
  rig.root.position.copy(worldPos);
  rig.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(frame.right, frame.up, frame.tangent.clone().negate()));
  rig.bodyGroup.rotation.y = -kart.visualYaw + kart.spinAngle;
  rig.bodyGroup.rotation.z = kart.bodyRoll;
  rig.driverGroup.rotation.z = kart.bodyRoll * 1.5;
  rig.bodyGroup.visible = (!race.isShowcase && kart.spinTimer <= 0 && kart.invulnTimer > 0) ? (Math.floor(t * 16) % 2 === 0) : true;
  for (const w of rig.wheels) w.rotation.x = -kart.wheelSpin;
  for (const fp of rig.frontPivots) fp.rotation.y = -kart.steerAngle;

  const boost = kart.boostTimer > 0 || kart.overdriveTimer > 0;
  const launch = race.phase === 'countdown' || (race.isShowcase && race.showcaseType === 'grid');
  const col = kart.overdriveTimer > 0 ? 0xffd24c : (kart.driftTier === 3 ? 0xff3dc8 : (launch ? 0xff8c24 : 0x00f2ff));
  const p = 0.88 + Math.sin(t * 42 + kart.index) * 0.2;
  const sz = (kart.overdriveTimer > 0 ? 1.75 : boost ? 1.38 : launch ? 0.58 : 0.48) * p;
  const ws = boost ? 1.08 : (launch ? 0.72 : 0.7);
  for (const fl of rig.flames) { fl.group.visible = boost || launch || kart.speed > 76; fl.outerMat.color.setHex(col); fl.haloMat.color.setHex(col); fl.group.scale.set(ws, ws, sz); }

  rig.shieldGroup.visible = kart.shieldTimer > 0; if (kart.shieldTimer > 0) rig.shieldGroup.rotation.y = t * 2.2;
  rig.overdriveGroup.visible = kart.overdriveTimer > 0; if (kart.overdriveTimer > 0) rig.odRing.rotation.z = t * 5;
  rig.spinStarsGroup.visible = kart.spinTimer > 0; if (kart.spinTimer > 0) rig.spinStarsGroup.rotation.y = t * 8.5;
}
