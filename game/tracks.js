// Solaris GP: Apex — 4 Original 3D Spline Circuits, 24 Named Signature Corners & 8 Playable Shortcuts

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
    accent: '#ff9f1c',
    secondary: '#00e5ff',
    fogColor: 0xe98b60,
    fogNear: 180,
    fogFar: 700,
    sunColor: 0xffd79b,
    sunIntensity: 2.45,
    sunDir: [110, 62, -155],
    ambientSky: 0x86c4ff,
    ambientGround: 0xd97d4a,
    ambientIntensity: 1.05,
    groundY: -7.5,
    groundType: 'ocean',
    weather: 'none',
    corners: ['Marina Launch Straight', 'Lighthouse Hairpin', 'Villa Cliff Sweep', 'Harbor S-Bends', 'Palm Causeway', 'Viaduct Finale'],
    controlPoints: [
      [0, 6, -10], [0, 6, -110], [34, 11, -198], [112, 18, -224], [186, 13.5, -176],
      [212, 5.5, -96], [166, 2.5, -22], [194, 9, 56], [228, 16.5, 136], [176, 12, 204],
      [88, 6.8, 208], [18, 6, 152], [0, 6, 72],
    ],
    boostFracs: [0.11, 0.31, 0.54, 0.78, 0.91],
    apexGateFracs: [0.22, 0.45, 0.69, 0.87],
    itemRowFracs: [0.065, 0.35, 0.60, 0.82],
    shortcuts: [
      { id: 'marina-pier-jump', name: 'Marina Pier Jump', entryFrac: 0.088, exitFrac: 0.168, entryLane: 5.4, exitLane: 3.0, arcHeight: 4.8 },
      { id: 'harbor-bay-cut', name: 'Harbor Bay Cut', entryFrac: 0.635, exitFrac: 0.725, entryLane: -5.4, exitLane: -2.8, arcHeight: 5.2 },
    ],
  },
  {
    id: 1,
    slug: 'neon-rain',
    name: 'Neon Rain Expressway',
    subtitle: 'Midnight Cyberpunk Skyway',
    accent: '#00f2ff',
    secondary: '#ff3dc8',
    fogColor: 0x0e122c,
    fogNear: 135,
    fogFar: 560,
    sunColor: 0x99dcff,
    sunIntensity: 1.7,
    sunDir: [-95, 112, -120],
    ambientSky: 0x5272ff,
    ambientGround: 0x6b1d66,
    ambientIntensity: 1.25,
    groundY: -12.0,
    groundType: 'city-abyss',
    weather: 'rain',
    corners: ['Cyber Boulevard', 'Skyway Apex', 'Neon Drop', 'Holosign Chicane', 'Tower Overpass', 'Midnight Straight'],
    controlPoints: [
      [0, 8, -10], [0, 8, -108], [-44, 16.5, -194], [-128, 22, -208], [-204, 15, -148],
      [-194, 7, -58], [-134, 5, 10], [-172, 13.5, 88], [-206, 19.5, 168], [-134, 14, 218],
      [-46, 8.5, 188], [-10, 8, 136], [0, 8, 74],
    ],
    boostFracs: [0.10, 0.28, 0.49, 0.72, 0.89],
    apexGateFracs: [0.16, 0.39, 0.62, 0.83],
    itemRowFracs: [0.12, 0.34, 0.57, 0.78],
    shortcuts: [
      { id: 'neon-sky-ramp', name: 'Neon Skyway Ramp', entryFrac: 0.215, exitFrac: 0.295, entryLane: -5.4, exitLane: -2.8, arcHeight: 5.5 },
      { id: 'cyber-deck-drop', name: 'Cyber Deck Drop', entryFrac: 0.64, exitFrac: 0.73, entryLane: 5.2, exitLane: 2.5, arcHeight: 4.8 },
    ],
  },
  {
    id: 2,
    slug: 'alpine-aurora',
    name: 'Alpine Aurora Pass',
    subtitle: 'Polar Twilight Glacier Circuit',
    accent: '#4effc8',
    secondary: '#9c7aff',
    fogColor: 0x1a365c,
    fogNear: 155,
    fogFar: 640,
    sunColor: 0xc8f4ff,
    sunIntensity: 1.95,
    sunDir: [85, 88, -140],
    ambientSky: 0x62ffd0,
    ambientGround: 0x48669c,
    ambientIntensity: 1.2,
    groundY: -6.0,
    groundType: 'snow',
    weather: 'snow',
    corners: ['Chalet Finish Straight', 'Aurora Crest', 'Glacier Switchback', 'Frost Pine Canyon', 'Crystal Span', 'Summit Descent'],
    controlPoints: [
      [0, 5, -10], [0, 5, -110], [48, 14, -194], [134, 24, -206], [204, 20, -138],
      [178, 10, -54], [118, 4, 12], [164, 11.5, 92], [196, 18, 174], [116, 13.5, 214],
      [34, 6.5, 166], [6, 5, 124], [0, 5, 72],
    ],
    boostFracs: [0.12, 0.33, 0.56, 0.79, 0.92],
    apexGateFracs: [0.21, 0.45, 0.69, 0.86],
    itemRowFracs: [0.15, 0.40, 0.63, 0.84],
    shortcuts: [
      { id: 'glacier-crest-jump', name: 'Glacier Crest Jump', entryFrac: 0.19, exitFrac: 0.275, entryLane: 5.4, exitLane: 2.5, arcHeight: 5.6 },
      { id: 'aurora-ridge-cut', name: 'Aurora Ridge Cut', entryFrac: 0.65, exitFrac: 0.74, entryLane: -5.4, exitLane: -2.5, arcHeight: 4.8 },
    ],
  },
  {
    id: 3,
    slug: 'caldera-magma',
    name: 'Caldera Magma Run',
    subtitle: 'Volcanic Obsidian Skybridge',
    accent: '#ff6a1a',
    secondary: '#ffd24c',
    fogColor: 0x4b1512,
    fogNear: 135,
    fogFar: 600,
    sunColor: 0xffa85e,
    sunIntensity: 2.15,
    sunDir: [-100, 68, -145],
    ambientSky: 0xff8244,
    ambientGround: 0xa42a0d,
    ambientIntensity: 1.15,
    groundY: -9.5,
    groundType: 'lava',
    weather: 'embers',
    corners: ['Basalt Launch', 'Obsidian Arch', 'Magma Falls Curve', 'Caldera Hairpin', 'Ember Skybridge', 'Crater Exit'],
    controlPoints: [
      [0, 8.5, -10], [0, 8.5, -110], [-52, 16, -196], [-136, 21.5, -214], [-212, 13, -158],
      [-186, 6.5, -72], [-120, 4.5, 2], [-168, 12.5, 86], [-212, 19, 168], [-134, 14, 216],
      [-46, 9, 182], [-8, 8.5, 130], [0, 8.5, 74],
    ],
    boostFracs: [0.09, 0.27, 0.48, 0.71, 0.89],
    apexGateFracs: [0.16, 0.37, 0.60, 0.81],
    itemRowFracs: [0.13, 0.33, 0.55, 0.77],
    shortcuts: [
      { id: 'obsidian-leap', name: 'Obsidian Leap', entryFrac: 0.20, exitFrac: 0.285, entryLane: -5.4, exitLane: -2.8, arcHeight: 5.4 },
      { id: 'caldera-vent-bridge', name: 'Caldera Vent Bridge', entryFrac: 0.62, exitFrac: 0.71, entryLane: 5.2, exitLane: 2.6, arcHeight: 5.0 },
    ],
  },
];

export function getCurrentCornerName(track, s) {
  const corners = track.def.corners || [];
  if (!corners.length) return '';
  const frac = (((s % track.totalLength) + track.totalLength) % track.totalLength) / track.totalLength;
  return corners[Math.floor(frac * corners.length) % corners.length];
}

export function getTrackShortcuts(trackDef, samples, totalLength, mirror = false) {
  const m = mirror ? -1 : 1;
  const count = samples.length;
  return (trackDef.shortcuts || []).map((sc, idx) => {
    const entryS = sc.entryFrac * totalLength;
    const exitS = sc.exitFrac * totalLength;
    const entryLane = sc.entryLane * m;
    const exitLane = sc.exitLane * m;
    const getF = (sVal) => samples[Math.floor((((sVal % totalLength) + totalLength) % totalLength / totalLength) * count) % count];
    const fStart = getF(entryS), fEnd = getF(exitS);
    const pStart = fStart.pos.clone().addScaledVector(fStart.right, entryLane);
    const pEnd = fEnd.pos.clone().addScaledVector(fEnd.right, exitLane);
    const mid1 = new THREE.Vector3().lerpVectors(pStart, pEnd, 0.32);
    const mid2 = new THREE.Vector3().lerpVectors(pStart, pEnd, 0.68);
    mid1.y += sc.arcHeight * 0.85;
    mid2.y += sc.arcHeight * 0.65;
    const spline = new THREE.CatmullRomCurve3([pStart, mid1, mid2, pEnd], false, 'centripetal', 0.5);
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
      shortcutLength: spline.getLength(),
      spline,
      pathPoints: spline.getPoints(28),
      rampPos: pStart,
      rampFrame: fStart,
      landingPos: pEnd,
    };
  });
}

export function evaluateShortcutEntry(track, kart) {
  if (kart.activeShortcut) return null;
  const len = track.totalLength;
  for (const sc of track.shortcuts) {
    let ds = (kart.s - sc.entryS) % len;
    if (ds < -len * 0.5) ds += len;
    if (ds > len * 0.5) ds -= len;
    if (Math.abs(ds) < 4.4 && Math.abs(kart.d - sc.entryLane) < 3.4 && kart.speed > 42) return sc;
  }
  return null;
}

export function buildCircuitSpline(trackId, mirror = false) {
  const def = TRACK_DEFS[trackId % TRACK_DEFS.length];
  const m = mirror ? -1 : 1;
  const curve = new THREE.CatmullRomCurve3(def.controlPoints.map(([x, y, z]) => new THREE.Vector3(x * m, y, z)), true, 'centripetal', 0.5);
  const totalLength = curve.getLength();
  const worldUp = new THREE.Vector3(0, 1, 0);
  const rawPos = [], rawTan = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    rawPos.push(curve.getPointAt(u));
    rawTan.push(curve.getTangentAt(u).normalize());
  }

  const curvatures = new Float32Array(SAMPLE_COUNT);
  const stepLen = totalLength / SAMPLE_COUNT;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const pT = rawTan[(i - 2 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const nT = rawTan[(i + 2) % SAMPLE_COUNT];
    const t = rawTan[i];
    curvatures[i] = ((nT.x - pT.x) * -t.z + (nT.z - pT.z) * t.x) / (4 * stepLen);
  }

  const banks = new Float32Array(SAMPLE_COUNT);
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    let acc = 0;
    for (let k = -6; k <= 6; k++) acc += curvatures[(i + k + SAMPLE_COUNT) % SAMPLE_COUNT];
    const u = i / SAMPLE_COUNT;
    banks[i] = (u < 0.07 || u > 0.93 ? 0 : 1) * Math.max(-0.15, Math.min(0.15, (acc / 13) * 14.5));
  }

  const samples = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const pos = rawPos[i], tangent = rawTan[i], bank = banks[i];
    const right = new THREE.Vector3().crossVectors(tangent, worldUp).normalize().applyAxisAngle(tangent, bank).normalize();
    const up = new THREE.Vector3().crossVectors(right, tangent).normalize();
    if (pos.x < minX) minX = pos.x; if (pos.x > maxX) maxX = pos.x;
    if (pos.z < minZ) minZ = pos.z; if (pos.z > maxZ) maxZ = pos.z;
    samples.push({ s: (i / SAMPLE_COUNT) * totalLength, u: i / SAMPLE_COUNT, pos, tangent, right, up, bank, curvature: curvatures[i], isBridge: pos.y > def.groundY + 3.2 });
  }

  const boostPads = def.boostFracs.map((f, id) => ({ id, s: f * totalLength, d: (id % 2 === 0 ? -3.0 : 3.0) * m, width: 4.8, length: 11.5 }));
  const apexGates = def.apexGateFracs.map((f, id) => ({ id, s: f * totalLength, d: 0, width: 14.5 }));
  const itemCrates = [];
  let cid = 0;
  for (const f of def.itemRowFracs) {
    for (const laneD of [-5.7, -1.9, 1.9, 5.7]) itemCrates.push({ id: cid++, s: f * totalLength, d: laneD * m, respawnTimer: 0 });
  }

  return {
    def, mirror, totalLength, sampleCount: SAMPLE_COUNT, samples,
    bounds: { minX, maxX, minZ, maxZ }, boostPads, apexGates, itemCrates,
    shortcuts: getTrackShortcuts(def, samples, totalLength, mirror),
  };
}

export function sampleTrack(track, s) {
  const len = track.totalLength;
  const w = ((s % len) + len) % len;
  const fIdx = (w / len) * track.sampleCount;
  const i0 = Math.floor(fIdx) % track.sampleCount;
  const i1 = (i0 + 1) % track.sampleCount;
  const a = track.samples[i0], b = track.samples[i1], t = fIdx - Math.floor(fIdx);
  return {
    s: w,
    pos: new THREE.Vector3().lerpVectors(a.pos, b.pos, t),
    tangent: new THREE.Vector3().lerpVectors(a.tangent, b.tangent, t).normalize(),
    right: new THREE.Vector3().lerpVectors(a.right, b.right, t).normalize(),
    up: new THREE.Vector3().lerpVectors(a.up, b.up, t).normalize(),
    bank: a.bank + (b.bank - a.bank) * t,
    curvature: a.curvature + (b.curvature - a.curvature) * t,
    isBridge: a.isBridge,
  };
}

export function trackToWorld(track, s, d, h = 0) {
  const frame = sampleTrack(track, s);
  return { worldPos: frame.pos.clone().addScaledVector(frame.right, d).addScaledVector(frame.up, h), frame };
}
