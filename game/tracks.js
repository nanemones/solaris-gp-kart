// Solaris GP: Overdrive — 4 Original 3D Closed-Loop Spline Circuits
// Built with smooth THREE.CatmullRomCurve3 splines, arc-length uniform frames,
// banking, elevation viaducts, Solar Apex Gates, boost pads, and item crate rows.

const THREE = window.THREE;

export const ROAD_WIDTH = 18.0;
export const ROAD_HALF = ROAD_WIDTH * 0.5;
const SAMPLE_COUNT = 640;

export const TRACK_DEFS = [
  {
    id: 0,
    slug: 'sunset-marina',
    name: 'Sunset Marina Viaduct',
    subtitle: 'Golden-Hour Coastal Viaduct',
    difficulty: 'CLASS A',
    accent: '#ff9f1c',
    secondary: '#00d9ff',
    fogColor: 0xe98b60,
    fogNear: 150,
    fogFar: 640,
    sunColor: 0xffd394,
    sunIntensity: 2.35,
    sunDir: [110, 56, -155],
    ambientSky: 0x7cb6ff,
    ambientGround: 0xd97d4a,
    ambientIntensity: 0.95,
    groundY: -7.5,
    groundType: 'ocean',
    weather: 'none',
    // Dead-straight start/finish boulevard spanning z=+80 -> z=-115 with s=0 at z=-10
    controlPoints: [
      [0, 6.0, -10],
      [0, 6.0, -110],
      [34, 11.0, -198],
      [112, 18.0, -224],
      [186, 13.5, -176],
      [212, 5.5, -96],
      [166, 2.5, -22],
      [194, 9.0, 56],
      [228, 16.5, 136],
      [176, 12.0, 204],
      [88, 6.8, 208],
      [18, 6.0, 152],
      [0, 6.0, 72],
    ],
    boostFracs: [0.11, 0.31, 0.54, 0.78, 0.91],
    apexGateFracs: [0.19, 0.42, 0.67, 0.85],
    itemRowFracs: [0.15, 0.37, 0.61, 0.82],
  },
  {
    id: 1,
    slug: 'neon-rain',
    name: 'Neon Rain Expressway',
    subtitle: 'Midnight Cyberpunk Skyway',
    difficulty: 'CLASS S',
    accent: '#00f2ff',
    secondary: '#ff3dc8',
    fogColor: 0x101330,
    fogNear: 115,
    fogFar: 520,
    sunColor: 0x99d9ff,
    sunIntensity: 1.55,
    sunDir: [-95, 110, -120],
    ambientSky: 0x4562ff,
    ambientGround: 0x5c1858,
    ambientIntensity: 1.15,
    groundY: -12.0,
    groundType: 'city-abyss',
    weather: 'rain',
    controlPoints: [
      [0, 8.0, -10],
      [0, 8.0, -108],
      [-44, 16.5, -194],
      [-128, 22.0, -208],
      [-204, 15.0, -148],
      [-194, 7.0, -58],
      [-134, 5.0, 10],
      [-172, 13.5, 88],
      [-206, 19.5, 168],
      [-134, 14.0, 218],
      [-46, 8.5, 188],
      [-10, 8.0, 136],
      [0, 8.0, 74],
    ],
    boostFracs: [0.10, 0.28, 0.49, 0.72, 0.89],
    apexGateFracs: [0.17, 0.38, 0.62, 0.82],
    itemRowFracs: [0.14, 0.34, 0.57, 0.78],
  },
  {
    id: 2,
    slug: 'alpine-aurora',
    name: 'Alpine Aurora Pass',
    subtitle: 'Polar Twilight Glacier Circuit',
    difficulty: 'CLASS A+',
    accent: '#5cffc7',
    secondary: '#9c7aff',
    fogColor: 0x1c3860,
    fogNear: 140,
    fogFar: 600,
    sunColor: 0xc2f0ff,
    sunIntensity: 1.85,
    sunDir: [85, 88, -140],
    ambientSky: 0x62ffd0,
    ambientGround: 0x436094,
    ambientIntensity: 1.1,
    groundY: -6.0,
    groundType: 'snow',
    weather: 'snow',
    controlPoints: [
      [0, 5.0, -10],
      [0, 5.0, -110],
      [48, 14.0, -194],
      [134, 24.0, -206],
      [204, 20.0, -138],
      [178, 10.0, -54],
      [118, 4.0, 12],
      [164, 11.5, 92],
      [196, 18.0, 174],
      [116, 13.5, 214],
      [34, 6.5, 166],
      [6, 5.0, 124],
      [0, 5.0, 72],
    ],
    boostFracs: [0.12, 0.33, 0.56, 0.79, 0.92],
    apexGateFracs: [0.21, 0.45, 0.69, 0.86],
    itemRowFracs: [0.16, 0.40, 0.63, 0.84],
  },
  {
    id: 3,
    slug: 'caldera-magma',
    name: 'Caldera Magma Run',
    subtitle: 'Volcanic Obsidian Skybridge',
    difficulty: 'CLASS X',
    accent: '#ff6a1a',
    secondary: '#ffd24c',
    fogColor: 0x4b1512,
    fogNear: 120,
    fogFar: 560,
    sunColor: 0xff9e54,
    sunIntensity: 2.05,
    sunDir: [-100, 68, -145],
    ambientSky: 0xff7738,
    ambientGround: 0x99260a,
    ambientIntensity: 1.05,
    groundY: -9.5,
    groundType: 'lava',
    weather: 'embers',
    controlPoints: [
      [0, 8.5, -10],
      [0, 8.5, -110],
      [-52, 16.0, -196],
      [-136, 21.5, -214],
      [-212, 13.0, -158],
      [-186, 6.5, -72],
      [-120, 4.5, 2],
      [-168, 12.5, 86],
      [-212, 19.0, 168],
      [-134, 14.0, 216],
      [-46, 9.0, 182],
      [-8, 8.5, 130],
      [0, 8.5, 74],
    ],
    boostFracs: [0.09, 0.27, 0.48, 0.71, 0.89],
    apexGateFracs: [0.16, 0.37, 0.60, 0.81],
    itemRowFracs: [0.13, 0.33, 0.55, 0.77],
  },
];

export function buildTrackData(trackId, mirror = false) {
  const def = TRACK_DEFS[trackId % TRACK_DEFS.length];
  const mirrorSign = mirror ? -1 : 1;

  const pts = def.controlPoints.map(
    ([x, y, z]) => new THREE.Vector3(x * mirrorSign, y, z)
  );
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
  const totalLength = curve.getLength();

  const worldUp = new THREE.Vector3(0, 1, 0);
  const rawPos = [];
  const rawTan = [];

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    rawPos.push(curve.getPointAt(u));
    rawTan.push(curve.getTangentAt(u).normalize());
  }

  // Compute signed horizontal curvature & smooth banking
  const curvatures = new Float32Array(SAMPLE_COUNT);
  const stepLen = totalLength / SAMPLE_COUNT;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prevT = rawTan[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const nextT = rawTan[(i + 2) % SAMPLE_COUNT];
    const dx = nextT.x - prevT.x;
    const dz = nextT.z - prevT.z;
    const t = rawTan[i];
    // Right vector in XZ plane: (-t.z, 0, t.x)
    const rx = -t.z;
    const rz = t.x;
    const latChange = dx * rx + dz * rz;
    curvatures[i] = latChange / (4 * stepLen);
  }

  // Smooth banking array & keep start/finish straight completely level
  const banks = new Float32Array(SAMPLE_COUNT);
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    let acc = 0;
    for (let k = -6; k <= 6; k++) {
      acc += curvatures[(i + k + SAMPLE_COUNT) % SAMPLE_COUNT];
    }
    const avgCurv = acc / 13;
    const u = i / SAMPLE_COUNT;
    // Level near finish line (u < 0.08 or u > 0.92)
    const straightDamp = u < 0.07 || u > 0.93 ? 0 : 1;
    banks[i] = Math.max(-0.15, Math.min(0.15, avgCurv * 14.5)) * straightDamp;
  }

  const samples = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const pos = rawPos[i];
    const tangent = rawTan[i];
    const flatRight = new THREE.Vector3().crossVectors(tangent, worldUp).normalize();
    const bank = banks[i];

    // Roll flatRight around tangent by bank angle
    const right = flatRight.clone().applyAxisAngle(tangent, bank).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

    if (pos.x < minX) minX = pos.x;
    if (pos.x > maxX) maxX = pos.x;
    if (pos.z < minZ) minZ = pos.z;
    if (pos.z > maxZ) maxZ = pos.z;

    samples.push({
      s: (i / SAMPLE_COUNT) * totalLength,
      u: i / SAMPLE_COUNT,
      pos,
      tangent,
      right,
      up,
      bank,
      curvature: curvatures[i],
      isBridge: pos.y > def.groundY + 3.2,
    });
  }

  // Build boost pads
  const boostPads = def.boostFracs.map((frac, idx) => ({
    id: idx,
    s: frac * totalLength,
    d: idx % 2 === 0 ? -3.0 * mirrorSign : 3.0 * mirrorSign,
    width: 4.8,
    length: 11.5,
  }));

  // Build Solar Apex Gates (glowing energy arches that grant Overdrive charge & mini-surge)
  const apexGates = def.apexGateFracs.map((frac, idx) => ({
    id: idx,
    s: frac * totalLength,
    d: 0,
    width: 14.5,
  }));

  // Build item crate rows (4 rotating holographic '?' cubes spanning the track)
  const itemCrates = [];
  let crateId = 0;
  for (const frac of def.itemRowFracs) {
    const rowS = frac * totalLength;
    for (const laneD of [-5.7, -1.9, 1.9, 5.7]) {
      itemCrates.push({
        id: crateId++,
        s: rowS,
        d: laneD * mirrorSign,
        respawnTimer: 0,
      });
    }
  }

  return {
    def,
    mirror,
    totalLength,
    sampleCount: SAMPLE_COUNT,
    samples,
    bounds: { minX, maxX, minZ, maxZ },
    boostPads,
    apexGates,
    itemCrates,
  };
}

// Fast O(1) interpolated track frame lookup for any spline distance s
export function sampleTrack(track, s) {
  const len = track.totalLength;
  const wrapped = ((s % len) + len) % len;
  const fIdx = (wrapped / len) * track.sampleCount;
  const i0 = Math.floor(fIdx) % track.sampleCount;
  const i1 = (i0 + 1) % track.sampleCount;
  const alpha = fIdx - Math.floor(fIdx);

  const a = track.samples[i0];
  const b = track.samples[i1];

  const pos = new THREE.Vector3().lerpVectors(a.pos, b.pos, alpha);
  const tangent = new THREE.Vector3().lerpVectors(a.tangent, b.tangent, alpha).normalize();
  const right = new THREE.Vector3().lerpVectors(a.right, b.right, alpha).normalize();
  const up = new THREE.Vector3().lerpVectors(a.up, b.up, alpha).normalize();

  return {
    s: wrapped,
    pos,
    tangent,
    right,
    up,
    bank: a.bank + (b.bank - a.bank) * alpha,
    curvature: a.curvature + (b.curvature - a.curvature) * alpha,
    isBridge: a.isBridge,
  };
}

// Convert spline coordinates (s, d, h) into exact 3D world position + basis
export function trackToWorld(track, s, d, h = 0) {
  const frame = sampleTrack(track, s);
  const worldPos = frame.pos
    .clone()
    .addScaledVector(frame.right, d)
    .addScaledVector(frame.up, h);
  return { worldPos, frame };
}
