// Solaris GP: Apex — Sculpted Aerodynamic 3D Kart Builder & Visual Animator
// Replaces boxy geometry with beveled extruded monocoque hulls, sidepod vents,
// front suspension wishbones, double-plane wings, driver arms & visored helmets,
// distinct colored alloy rims, and orbiting golden stars on single-spin hits!

import { createKartLiveryTexture } from './textures.js';

const THREE = window.THREE;

// Build beveled aerodynamic side-profile monocoque hull via THREE.ExtrudeGeometry
function createMonocoqueGeometry() {
  const shape = new THREE.Shape();
  // 2D side silhouette: X = front(-1.75) to rear(+1.35), Y = bottom(0.24) to top
  shape.moveTo(-1.72, 0.28);
  shape.lineTo(-1.58, 0.44);
  shape.lineTo(-0.78, 0.72);
  shape.lineTo(-0.35, 0.78);
  shape.lineTo(-0.18, 0.56);
  shape.lineTo(0.48, 0.56);
  shape.lineTo(0.72, 0.92);
  shape.lineTo(1.26, 0.86);
  shape.lineTo(1.36, 0.34);
  shape.lineTo(1.18, 0.24);
  shape.lineTo(-1.55, 0.24);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.92,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.10,
    bevelSegments: 3,
  });
  // Center extrusion width and align length along Z (-Z forward, +Z rear)
  geom.translate(0, 0, -0.46);
  geom.rotateY(-Math.PI * 0.5);
  return geom;
}

const SHARED_HULL_GEOM = createMonocoqueGeometry();

export function createSculptedKartMesh(kart) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const liveryTex = createKartLiveryTexture(kart.primary, kart.secondary, kart.accent, kart.num);
  const chassisMat = new THREE.MeshStandardMaterial({
    color: kart.primary,
    roughness: 0.20,
    metalness: 0.48,
  });
  const decalMat = new THREE.MeshStandardMaterial({
    map: liveryTex,
    roughness: 0.22,
    metalness: 0.44,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: kart.secondary,
    roughness: 0.22,
    metalness: 0.55,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: kart.rim || kart.secondary,
    roughness: 0.2,
    metalness: 0.82,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x141926,
    roughness: 0.46,
    metalness: 0.48,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeaf1fa,
    roughness: 0.12,
    metalness: 0.94,
  });

  // 1. Sculpted beveled aerodynamic monocoque body + top racing decal cowl
  const monocoque = new THREE.Mesh(SHARED_HULL_GEOM, chassisMat);
  monocoque.castShadow = true;
  monocoque.receiveShadow = true;
  bodyGroup.add(monocoque);

  const noseDecal = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 1.12), decalMat);
  noseDecal.position.set(0, 0.67, -1.04);
  noseDecal.rotation.x = 0.22;
  bodyGroup.add(noseDecal);

  // Low carbon diffuser floor pan + rear aero diffuser strakes
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 2.75), carbonMat);
  floorPan.position.set(0, 0.25, 0.06);
  floorPan.castShadow = true;
  bodyGroup.add(floorPan);

  // 2. Sculpted Multi-Element Front Wing Splitter + Endplates + LED Headlights
  const frontBlade = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.11, 0.54), accentMat);
  frontBlade.position.set(0, 0.30, -1.68);
  frontBlade.rotation.x = 0.08;
  frontBlade.castShadow = true;
  bodyGroup.add(frontBlade);

  for (const sx of [-1.12, 1.12]) {
    const fEnd = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.62), chassisMat);
    fEnd.position.set(sx, 0.36, -1.66);
    bodyGroup.add(fEnd);
  }

  const headMat = new THREE.MeshBasicMaterial({ color: 0xecfdff });
  for (const sx of [-0.34, 0.34]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.08), headMat);
    hl.position.set(sx, 0.52, -1.62);
    bodyGroup.add(hl);
  }

  // 3. Exposed Front Twin Wishbone Suspension Arms (authentic GP kart silhouette!)
  for (const sx of [-1, 1]) {
    for (const yOff of [0.36, 0.50]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.84, 6), chromeMat);
      arm.rotation.z = Math.PI * 0.5;
      arm.position.set(sx * 0.68, yOff, -1.05);
      bodyGroup.add(arm);
    }
  }

  // 4. Sculpted Beveled Sidepods with Dark Intake Ducts & Side Accent Blades
  for (const sx of [-0.82, 0.82]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 1.48), chassisMat);
    pod.position.set(sx, 0.50, 0.16);
    pod.castShadow = true;
    bodyGroup.add(pod);

    const podTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.10, 1.38), accentMat);
    podTrim.position.set(sx, 0.66, 0.16);
    bodyGroup.add(podTrim);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.12), carbonMat);
    intake.position.set(sx, 0.50, -0.56);
    bodyGroup.add(intake);
  }

  // 5. Double-Plane Sculpted Rear Spoiler Wing + Angled Endplates + Center Swan-Neck Stay
  for (const sx of [-0.56, 0.56]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.66, 0.36), carbonMat);
    pylon.position.set(sx, 1.06, 1.24);
    pylon.rotation.x = -0.22;
    bodyGroup.add(pylon);
  }
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.10, 0.44), accentMat);
  mainWing.position.set(0, 1.34, 1.32);
  mainWing.rotation.x = 0.14;
  mainWing.castShadow = true;
  bodyGroup.add(mainWing);

  const upperFlap = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.08, 0.24), chassisMat);
  upperFlap.position.set(0, 1.48, 1.44);
  upperFlap.rotation.x = 0.34;
  bodyGroup.add(upperFlap);

  for (const sx of [-1.07, 1.07]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.66), chassisMat);
    endplate.position.set(sx, 1.38, 1.35);
    bodyGroup.add(endplate);
  }

  // Glowing LED Rear Rain/Brake Light Strip
  const tailLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.14, 0.09),
    new THREE.MeshBasicMaterial({ color: 0xff2244 })
  );
  tailLight.position.set(0, 0.72, 1.39);
  bodyGroup.add(tailLight);

  // 6. Chrome Safety Roll Hoop + Steering Column & Wheel
  const rollHoop = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.055, 8, 18, Math.PI), chromeMat);
  rollHoop.position.set(0, 0.96, 0.56);
  bodyGroup.add(rollHoop);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 8, 16), carbonMat);
  steeringWheel.position.set(0, 0.92, -0.34);
  steeringWheel.rotation.x = -0.45;
  bodyGroup.add(steeringWheel);

  // 7. Articulated Racing Driver (Suit Torso, Harness, Steering Arms, Sculpted Helmet + Visor + Stripe!)
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.76, 0.12);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 0.52, 12),
    new THREE.MeshStandardMaterial({ color: kart.primary, roughness: 0.42 })
  );
  torso.position.y = 0.22;
  driverGroup.add(torso);

  // Shoulder pads & angled arms reaching forward to grip the steering wheel!
  for (const sx of [-0.30, 0.30]) {
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.085, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: kart.secondary, roughness: 0.4 })
    );
    arm.position.set(sx * 0.88, 0.28, -0.20);
    arm.rotation.set(1.22, 0, sx > 0 ? 0.32 : -0.32);
    driverGroup.add(arm);
  }

  // Sculpted Racing Helmet (slightly elongated aero shell + racing crest stripe + glossy dark visor)
  const helmetGroup = new THREE.Group();
  helmetGroup.position.set(0, 0.68, -0.02);

  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 18, 16),
    new THREE.MeshStandardMaterial({ color: kart.helmet, roughness: 0.14, metalness: 0.45 })
  );
  helmetShell.scale.set(0.95, 0.96, 1.08);
  helmetShell.castShadow = true;
  helmetGroup.add(helmetShell);

  // Aero chin guard + top racing stripe
  const helmStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.58), accentMat);
  helmStripe.position.set(0, 0.18, 0.02);
  helmetGroup.add(helmStripe);

  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.362, 16, 12, -Math.PI * 0.78, Math.PI * 0.56, Math.PI * 0.26, Math.PI * 0.34),
    new THREE.MeshStandardMaterial({ color: 0x050e1c, roughness: 0.06, metalness: 0.95 })
  );
  visor.scale.set(0.96, 0.96, 1.08);
  helmetGroup.add(visor);

  driverGroup.add(helmetGroup);
  bodyGroup.add(driverGroup);

  // 8. Chunky Beveled Racing Tires + Distinct Color-Matched Alloy Rims
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x131720, roughness: 0.78, metalness: 0.12 });
  const wheels = [];
  const frontPivots = [];
  const wheelDefs = [
    { x: -1.14, y: 0.38, z: -1.04, r: 0.38, w: 0.40, front: true },
    { x: 1.14, y: 0.38, z: -1.04, r: 0.38, w: 0.40, front: true },
    { x: -1.22, y: 0.46, z: 1.02, r: 0.46, w: 0.52, front: false },
    { x: 1.22, y: 0.46, z: 1.02, r: 0.46, w: 0.52, front: false },
  ];

  for (const wp of wheelDefs) {
    const pivot = new THREE.Group();
    pivot.position.set(wp.x, wp.y, wp.z);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(wp.r, wp.r, wp.w, 18), tireMat);
    tire.rotation.z = Math.PI * 0.5;
    tire.castShadow = true;
    spinGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(wp.r * 0.62, wp.r * 0.62, wp.w + 0.04, 12), rimMat);
    rim.rotation.z = Math.PI * 0.5;
    spinGroup.add(rim);

    // Cross spokes so wheel spin reads clearly
    const spokeA = new THREE.Mesh(new THREE.BoxGeometry(wp.w + 0.06, wp.r * 1.15, 0.08), chromeMat);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(wp.w + 0.06, 0.08, wp.r * 1.15), chromeMat);
    spinGroup.add(spokeA, spokeB);

    pivot.add(spinGroup);
    root.add(pivot);
    wheels.push(spinGroup);
    if (wp.front) frontPivots.push(pivot);
  }

  // 9. Twin Chrome Exhaust Thrusters + Layered Additive Nitro Flame Cones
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
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const sx of [-0.42, 0.42]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.54, 10), chromeMat);
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.set(sx, 0.54, 1.44);
    bodyGroup.add(pipe);

    const flameGroup = new THREE.Group();
    flameGroup.position.set(sx, 0.54, 1.72);

    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.85, 10), flameOuterMat.clone());
    outerCone.rotation.x = Math.PI * 0.5;
    outerCone.position.z = 0.88;
    flameGroup.add(outerCone);

    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.15, 8), flameCoreMat);
    innerCone.rotation.x = Math.PI * 0.5;
    innerCone.position.z = 0.54;
    flameGroup.add(innerCone);

    flameGroup.visible = false;
    bodyGroup.add(flameGroup);
    flames.push({ group: flameGroup, outerMat: outerCone.material });
  }

  // 10. Clean Sleek Translucent AEGIS DOME Equatorial Halo (never clutters or hides the sculpted kart!)
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(0, 0.72, 0);
  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.95, 0.08, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
  );
  shieldRing.rotation.x = Math.PI * 0.5;
  const shieldShell = new THREE.Mesh(
    new THREE.SphereGeometry(2.02, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x00f2ff,
      transparent: true,
      opacity: 0.11,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  shieldGroup.add(shieldRing, shieldShell);
  shieldGroup.visible = false;
  root.add(shieldGroup);

  // 11. Solar Overdrive Twin Golden/Magenta Plasma Rings (clean low-profile aura)
  const overdriveGroup = new THREE.Group();
  overdriveGroup.position.set(0, 0.42, 0);
  const odRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.075, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
  );
  odRing.rotation.x = Math.PI * 0.5;
  overdriveGroup.add(odRing);
  overdriveGroup.visible = false;
  root.add(overdriveGroup);

  // 12. Orbiting Bright 3D Golden Stars for Exact Single-Spin Hit Indicator!
  const spinStarsGroup = new THREE.Group();
  spinStarsGroup.position.set(0, 1.98, 0);
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffe14d });
  const starAccent = new THREE.MeshBasicMaterial({ color: 0x00f2ff });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), i % 2 === 0 ? starMat : starAccent);
    star.position.set(Math.cos(a) * 1.15, Math.sin(i * 1.5) * 0.16, Math.sin(a) * 1.15);
    spinStarsGroup.add(star);
  }
  const spinHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.045, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.85 })
  );
  spinHalo.rotation.x = Math.PI * 0.5;
  spinStarsGroup.add(spinHalo);
  spinStarsGroup.visible = false;
  root.add(spinStarsGroup);

  return {
    root,
    bodyGroup,
    driverGroup,
    wheels,
    frontPivots,
    flames,
    shieldGroup,
    shieldRing,
    shieldShell,
    overdriveGroup,
    odRing,
    spinStarsGroup,
    liveryKey: `${kart.primary}_${kart.secondary}`,
  };
}

export function updateKartMeshVisuals(rig, kart, worldPos, frame, t, race) {
  rig.root.position.copy(worldPos);
  const basis = new THREE.Matrix4().makeBasis(frame.right, frame.up, frame.tangent.clone().negate());
  rig.root.quaternion.setFromRotationMatrix(basis);

  // Exact single 360° spin + drift yaw + body lean
  rig.bodyGroup.rotation.y = -kart.visualYaw + kart.spinAngle;
  rig.bodyGroup.rotation.z = kart.bodyRoll;
  rig.driverGroup.rotation.z = kart.bodyRoll * 1.5;

  // Post-hit invulnerability blink (only after spin finishes, never hiding during showcase!)
  if (!race.isShowcase && kart.spinTimer <= 0 && kart.invulnTimer > 0) {
    rig.bodyGroup.visible = Math.floor(t * 16) % 2 === 0;
  } else {
    rig.bodyGroup.visible = true;
  }

  // Wheel rotation & front wheel steering
  for (const w of rig.wheels) w.rotation.x = -kart.wheelSpin;
  for (const fp of rig.frontPivots) fp.rotation.y = -kart.steerAngle;

  // Dynamic Exhaust Nitro Flames
  const boostActive = kart.boostTimer > 0 || kart.overdriveTimer > 0;
  const launching = race.phase === 'countdown' || (race.isShowcase && race.showcaseType === 'grid');
  const flameColor = kart.overdriveTimer > 0
    ? 0xffd24c
    : (kart.driftTier === 3 ? 0xff3dc8 : (launching ? 0xff8c24 : 0x00f2ff));

  for (const fl of rig.flames) {
    fl.group.visible = boostActive || launching || kart.speed > 76;
    fl.outerMat.color.setHex(flameColor);
    const pulse = 0.88 + Math.sin(t * 42 + kart.index) * 0.2;
    const scaleZ = kart.overdriveTimer > 0
      ? 1.75 * pulse
      : (boostActive ? 1.38 * pulse : (launching ? 0.55 * pulse : 0.48 * pulse));
    const widthScale = boostActive ? 1.08 : (launching ? 0.72 : 0.7);
    fl.group.scale.set(widthScale, widthScale, scaleZ);
  }

  // Clean shield & Overdrive auras (explicitly kept clear & unobstructed)
  rig.shieldGroup.visible = kart.shieldTimer > 0;
  if (kart.shieldTimer > 0) {
    rig.shieldGroup.rotation.y = t * 2.2;
  }

  rig.overdriveGroup.visible = kart.overdriveTimer > 0;
  if (kart.overdriveTimer > 0) {
    rig.odRing.rotation.z = t * 5.0;
  }

  // Orbiting 3D golden stars during exact single-spin hit!
  rig.spinStarsGroup.visible = kart.spinTimer > 0;
  if (kart.spinTimer > 0) {
    rig.spinStarsGroup.rotation.y = t * 8.5;
  }
}
