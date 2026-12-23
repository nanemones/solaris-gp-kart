// Solaris GP: Apex — 4 Original 3D Closed-Loop Spline Circuits & Playable Branching Shortcuts
// Each circuit features high-contrast kerbed edges, elevation viaducts, boost pads,
// Solar Apex Gates, item rows, and 2 discoverable branching shortcut ramps that cut corners.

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
    secondary: '#00e5ff',
    fogColor: 0xe98b60,
    fogNear: 170,
    fogFar: 680,
    sunColor: 0xffd79b,
    sunIntensity: 2.4,
    sunDir: [110, 62, -155],
    ambientSky: 0x82c0ff,
    ambientGround: 0xd97d4a,
    ambientIntensity: 1.0,
    groundY: -7.5,
    groundType: 'ocean',
    weather: 'none',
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
    apexGateFracs: [0.22, 0.45, 0.69, 0.87],
    itemRowFracs: [0.065, 0.35, 0.60, 0.82],
    shortcuts: [
      {
        id: 'marina-pier-jump',
        name: 'Marina Pier Jump',
        entryFrac: 0.088,
        exitFrac: 0.168,
        entryLane: 5.4,
        exitLane: 3.0,
        arcHeight: 4.8,
        lateralBow: -16.0,
      },
      {
        id: 'harbor-bay-cut',
        name: 'Harbor Bay Cut',
        entryFrac: 0.635,
        exitFrac: 0.725,
        entryLane: -5.4,
        exitLane: -2.8,
        arcHeight: 5.2,
        lateralBow: -18.0,
      },
    ],
  },
  {
    id: 1,
    slug: 'neon-rain',
    name: 'Neon Rain Expressway',
    subtitle: 'Midnight Cyberpunk Skyway',
    difficulty: 'CLASS S',
    accent: '#00f2ff',
    secondary: '#ff3dc8',
    fogColor: 0x0e122c,
    fogNear: 125,
    fogFar: 540,
    sunColor: 0x99dcff,
    sunIntensity: 1.65,
    sunDir: [-95, 112, -120],
    ambientSky: 0x4b6aff,
    ambientGround: 0x611a5c,
    ambientIntensity: 1.2,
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
    apexGateFracs: [0.16, 0.39, 0.62, 0.83],
    itemRowFracs: [0.12, 0.34, 0.57, 0.78],
    shortcuts: [
      {
        id: 'neon-sky-ramp',
        name: 'Neon Skyway Ramp',
        entryFrac: 0.215,
        exitFrac: 0.295,
        entryLane: -5.4,
        exitLane: -2.8,
        arcHeight: 5.5,
        lateralBow: -17.0,
      },
      {
        id: 'cyber-deck-drop',
        name: 'Cyber Deck Drop',
        entryFrac: 0.64,
        exitFrac: 0.73,
        entryLane: 5.2,
        exitLane: 2.5,
        arcHeight: 4.8,
        lateralBow: 16.0,
      },
    ],
  },
  {
    id: 2,
    slug: 'alpine-aurora',
    name: 'Alpine Aurora Pass',
    subtitle: 'Polar Twilight Glacier Circuit',
    difficulty: 'CLASS A+',
    accent: '#4effc8',
    secondary: '#9c7aff',
    fogColor: 0x1a365c,
    fogNear: 150,
    fogFar: 620,
    sunColor: 0xc8f4ff,
    sunIntensity: 1.9,
    sunDir: [85, 88, -140],
    ambientSky: 0x62ffd0,
    ambientGround: 0x436094,
    ambientIntensity: 1.15,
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
    itemRowFracs: [0.15, 0.40, 0.63, 0.84],
    shortcuts: [
      {
        id: 'glacier-crest-jump',
        name: 'Glacier Crest Jump',
        entryFrac: 0.19,
        exitFrac: 0.275,
        entryLane: 5.4,
        exitLane: 2.5,
        arcHeight: 5.6,
        lateralBow: 16.5,
      },
      {
        id: 'aurora-ridge-cut',
        name: 'Aurora Ridge Cut',
        entryFrac: 0.65,
        exitFrac: 0.74,
        entryLane: -5.4,
        exitLane: -2.5,
        arcHeight: 4.8,
        lateralBow: -16.0,
      },
    ],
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
    fogNear: 130,
    fogFar: 580,
    sunColor: 0xffa45b,
    sunIntensity: 2.1,
    sunDir: [-100, 68, -145],
    ambientSky: 0xff7b3c,
    ambientGround: 0x9c280c,
    ambientIntensity: 1.1,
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
    shortcuts: [
      {
        id: 'obsidian-leap',
        name: 'Obsidian Leap',
        entryFrac: 0.20,
        exitFrac: 0.285,
        entryLane: -5.4,
        exitLane: -2.8,
        arcHeight: 5.4,
        lateralBow: -16.5,
      },
      {
        id: 'caldera-vent-bridge',
        name: 'Caldera Vent Bridge',
        entryFrac: 0.62,
        exitFrac: 0.71,
        entryLane: 5.2,
        exitLane: 2.6,
        arcHeight: 5.0,
        lateralBow: 16.0,
      },
    ],
  },
];

// Build 3D branching shortcut splines that cut across inside corners
export function getTrackShortcuts(trackDef, samples, totalLength, mirror = false) {
  const mirrorSign = mirror ? -1 : 1;
  const count = samples.length;

  return (trackDef.shortcuts || []).map((sc, idx) => {
    const entryS = sc.entryFrac * totalLength;
    const exitS = sc.exitFrac * totalLength;
    const entryLane = sc.entryLane * mirrorSign;
    const exitLane = sc.exitLane * mirrorSign;

    const getFrameAt = (sVal) => {
      const wrapped = ((sVal % totalLength) + totalLength) % totalLength;
      const i = Math.floor((wrapped / totalLength) * count) % count;
      return samples[i];
    };

    const fStart = getFrameAt(entryS);
    const fEnd = getFrameAt(exitS);
    const pStart = fStart.pos.clone().addScaledVector(fStart.right, entryLane);
    const pEnd = fEnd.pos.clone().addScaledVector(fEnd.right, exitLane);

    // Build an elevated curved deck cutting across the inside chord of the turn
    const mid1 = new THREE.Vector3().lerpVectors(pStart, pEnd, 0.32);
    const mid2 = new THREE.Vector3().lerpVectors(pStart, pEnd, 0.68);
    mid1.y += sc.arcHeight * 0.85;
    mid2.y += sc.arcHeight * 0.65;

    const spline = new THREE.CatmullRomCurve3([pStart, mid1, mid2, pEnd], false, 'centripetal', 0.5);
    const pathPoints = spline.getPoints(28);
    const shortcutLength = spline.getLength();
    const mainDelta = ((exitS - entryS) % totalLength + totalLength) % totalLength;

    return {
      index: idx,
      id: sc.id,
      name: sc.name,
      entryS,
      exitS,
      entryLane,
      exitLane,
      arcHeight: sc.arcHeight,
      mainDelta,
      shortcutLength,
      timeSavedMeters: Math.max(8, mainDelta - shortcutLength),
      spline,
      pathPoints,
      rampPos: pStart,
      rampFrame: fStart,
      landingPos: pEnd,
    };
  });
}

// Check whether a kart has entered a discoverable shortcut jump ramp
export function evaluateShortcutEntry(track, kart) {
  if (kart.activeShortcut) return null;
  const len = track.totalLength;
  for (const sc of track.shortcuts) {
    let ds = (kart.s - sc.entryS) % len;
    if (ds < -len * 0.5) ds += len;
    if (ds > len * 0.5) ds -= len;
    if (Math.abs(ds) < 4.4 && Math.abs(kart.d - sc.entryLane) < 3.4 && kart.speed > 42) {
      return sc;
    }
  }
  return null;
}

export function buildCircuitSpline(trackId, mirror = false) {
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

  const curvatures = new Float32Array(SAMPLE_COUNT);
  const stepLen = totalLength / SAMPLE_COUNT;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prevT = rawTan[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const nextT = rawTan[(i + 2) % SAMPLE_COUNT];
    const dx = nextT.x - prevT.x;
    const dz = nextT.z - prevT.z;
    const t = rawTan[i];
    const rx = -t.z;
    const rz = t.x;
    curvatures[i] = (dx * rx + dz * rz) / (4 * stepLen);
  }

  const banks = new Float32Array(SAMPLE_COUNT);
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    let acc = 0;
    for (let k = -6; k <= 6; k++) {
      acc += curvatures[(i + k + SAMPLE_COUNT) % SAMPLE_COUNT];
    }
    const avgCurv = acc / 13;
    const u = i / SAMPLE_COUNT;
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

  const boostPads = def.boostFracs.map((frac, idx) => ({
    id: idx,
    s: frac * totalLength,
    d: idx % 2 === 0 ? -3.0 * mirrorSign : 3.0 * mirrorSign,
    width: 4.8,
    length: 11.5,
  }));

  const apexGates = def.apexGateFracs.map((frac, idx) => ({
    id: idx,
    s: frac * totalLength,
    d: 0,
    width: 14.5,
  }));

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

  const shortcuts = getTrackShortcuts(def, samples, totalLength, mirror);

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
    shortcuts,
  };
}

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

export function trackToWorld(track, s, d, h = 0) {
  const frame = sampleTrack(track, s);
  const worldPos = frame.pos
    .clone()
    .addScaledVector(frame.right, d)
    .addScaledVector(frame.up, h);
  return { worldPos, frame };
}
