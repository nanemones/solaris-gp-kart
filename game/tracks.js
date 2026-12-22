// Solaris GP: Sunset Circuit — Track Definitions & Procedural Spline Builder

export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 2200;
export const RUMBLE_LENGTH = 3;

export const LIVERIES = [
  {
    id: 'solaris-gold',
    name: 'Solaris Gold',
    primary: '#ffb830',
    secondary: '#182648',
    accent: '#fff3c4',
    helmet: '#ff5238',
    visor: '#28e7ff',
  },
  {
    id: 'apex-crimson',
    name: 'Apex Crimson',
    primary: '#ff3455',
    secondary: '#1c1828',
    accent: '#ffd0d8',
    helmet: '#ffffff',
    visor: '#ffbe30',
  },
  {
    id: 'cobalt-pulse',
    name: 'Cobalt Pulse',
    primary: '#12c2ff',
    secondary: '#102448',
    accent: '#d6f7ff',
    helmet: '#ff8a1f',
    visor: '#141c33',
  },
  {
    id: 'emerald-volt',
    name: 'Emerald Volt',
    primary: '#1ee689',
    secondary: '#12292a',
    accent: '#d7ffec',
    helmet: '#ffe138',
    visor: '#142030',
  },
];

export const TRACK_CONFIGS = [
  {
    id: 'sunset-coastline',
    name: 'Sunset Coastline',
    subtitle: 'Golden-hour Pacific highway with sweeping ocean bends & roller hills',
    difficulty: 1,
    laps: 3,
    swatch: ['#ff7b47', '#ffb84d', '#1d8fb8'],
    theme: {
      skyTop: '#1c2459',
      skyMid: '#91386c',
      skyHorizon: '#ff8e52',
      skyGlow: '#ffd77a',
      sunColor: '#fff4c7',
      sunHalo: 'rgba(255, 195, 95, 0.42)',
      sunX: 0.62,
      sunY: 0.34,
      oceanTop: '#24669c',
      oceanBottom: '#0f3d6e',
      oceanShimmer: '#ffd88a',
      mountainFar: '#542c5c',
      mountainNear: '#7d3960',
      cloudColor: 'rgba(255, 212, 168, 0.65)',
      cloudShadow: 'rgba(176, 82, 118, 0.38)',
      asphaltLight: '#3a3d4d',
      asphaltDark: '#333645',
      rumbleLight: '#ff424e',
      rumbleDark: '#f7f8fc',
      laneColor: '#ffe399',
      grassLight: '#2aa66e',
      grassDark: '#23915f',
      shoulderLight: '#f0c98d',
      shoulderDark: '#e3b878',
      fogColor: 'rgba(255, 152, 92, 0.24)',
      style: 'coast',
    },
    sections: [
      { enter: 18, hold: 62, leave: 24, curve: 0, hill: 0 },
      { enter: 24, hold: 55, leave: 26, curve: 3.1, hill: 22 },
      { enter: 22, hold: 46, leave: 22, curve: -2.2, hill: 38 },
      { enter: 20, hold: 52, leave: 24, curve: 4.0, hill: -32 },
      { enter: 18, hold: 40, leave: 20, curve: -3.6, hill: -26 },
      { enter: 24, hold: 64, leave: 24, curve: 2.8, hill: 46 },
      { enter: 20, hold: 48, leave: 24, curve: -4.2, hill: -18 },
      { enter: 22, hold: 54, leave: 22, curve: 1.9, hill: -30 },
      { enter: 24, hold: 58, leave: 24, curve: -2.9, hill: 28 },
      { enter: 22, hold: 46, leave: 22, curve: 3.6, hill: 14 },
      { enter: 20, hold: 54, leave: 20, curve: -1.8, hill: -42 },
      { enter: 24, hold: 64, leave: 22, curve: 0, hill: 0 },
    ],
  },
  {
    id: 'cobalt-harbor',
    name: 'Cobalt Harbor',
    subtitle: 'Sun-drenched Mediterranean marina with fast S-chicanes & coastal crests',
    difficulty: 2,
    laps: 3,
    swatch: ['#1598f5', '#2fe0d0', '#ffe380'],
    theme: {
      skyTop: '#0b4fa8',
      skyMid: '#2399e8',
      skyHorizon: '#9be7ff',
      skyGlow: '#e9fbff',
      sunColor: '#fffde6',
      sunHalo: 'rgba(255, 250, 200, 0.45)',
      sunX: 0.34,
      sunY: 0.25,
      oceanTop: '#0e8ec9',
      oceanBottom: '#0a5e99',
      oceanShimmer: '#c9f8ff',
      mountainFar: '#3d7db0',
      mountainNear: '#2d6896',
      cloudColor: 'rgba(255, 255, 255, 0.85)',
      cloudShadow: 'rgba(130, 195, 235, 0.45)',
      asphaltLight: '#404859',
      asphaltDark: '#384050',
      rumbleLight: '#17b5ff',
      rumbleDark: '#ffffff',
      laneColor: '#ffffff',
      grassLight: '#36ba6f',
      grassDark: '#2ca660',
      shoulderLight: '#f5e1b5',
      shoulderDark: '#ebd29d',
      fogColor: 'rgba(155, 231, 255, 0.22)',
      style: 'harbor',
    },
    sections: [
      { enter: 16, hold: 56, leave: 22, curve: 0, hill: 0 },
      { enter: 20, hold: 44, leave: 20, curve: -3.5, hill: 30 },
      { enter: 18, hold: 44, leave: 18, curve: 4.3, hill: 18 },
      { enter: 22, hold: 58, leave: 22, curve: -4.4, hill: -44 },
      { enter: 18, hold: 36, leave: 18, curve: 2.6, hill: 34 },
      { enter: 20, hold: 48, leave: 20, curve: 4.6, hill: -20 },
      { enter: 22, hold: 52, leave: 22, curve: -3.9, hill: -36 },
      { enter: 18, hold: 42, leave: 18, curve: 3.1, hill: 48 },
      { enter: 22, hold: 50, leave: 22, curve: -2.5, hill: -12 },
      { enter: 20, hold: 46, leave: 20, curve: -4.1, hill: -18 },
      { enter: 22, hold: 58, leave: 22, curve: 2.2, hill: 0 },
      { enter: 20, hold: 56, leave: 20, curve: 0, hill: 0 },
    ],
  },
  {
    id: 'ember-canyon',
    name: 'Ember Canyon',
    subtitle: 'Red-rock desert speedway with steep canyon drops & hairpin switchbacks',
    difficulty: 3,
    laps: 3,
    swatch: ['#ff5a26', '#d93848', '#ffcf54'],
    theme: {
      skyTop: '#26143b',
      skyMid: '#b53a3a',
      skyHorizon: '#ff9f43',
      skyGlow: '#ffe082',
      sunColor: '#fff0b3',
      sunHalo: 'rgba(255, 160, 68, 0.45)',
      sunX: 0.72,
      sunY: 0.30,
      oceanTop: '#c45e3b',
      oceanBottom: '#9e432a',
      oceanShimmer: '#ffb86b',
      mountainFar: '#6e283c',
      mountainNear: '#9e3e36',
      cloudColor: 'rgba(255, 200, 145, 0.6)',
      cloudShadow: 'rgba(155, 62, 68, 0.4)',
      asphaltLight: '#3d373d',
      asphaltDark: '#352f35',
      rumbleLight: '#ff9d1c',
      rumbleDark: '#fff3db',
      laneColor: '#ffd45e',
      grassLight: '#d9763d',
      grassDark: '#c76732',
      shoulderLight: '#e89958',
      shoulderDark: '#d98848',
      fogColor: 'rgba(255, 145, 72, 0.24)',
      style: 'canyon',
    },
    sections: [
      { enter: 16, hold: 54, leave: 20, curve: 0, hill: 0 },
      { enter: 20, hold: 50, leave: 20, curve: 4.2, hill: 44 },
      { enter: 18, hold: 40, leave: 18, curve: -4.8, hill: -52 },
      { enter: 20, hold: 54, leave: 20, curve: 3.4, hill: 36 },
      { enter: 18, hold: 46, leave: 18, curve: -3.2, hill: 22 },
      { enter: 20, hold: 52, leave: 20, curve: 5.0, hill: -46 },
      { enter: 20, hold: 48, leave: 20, curve: -4.5, hill: -28 },
      { enter: 18, hold: 44, leave: 18, curve: 3.8, hill: 54 },
      { enter: 22, hold: 52, leave: 22, curve: -4.0, hill: -18 },
      { enter: 18, hold: 44, leave: 18, curve: 4.4, hill: -24 },
      { enter: 20, hold: 48, leave: 20, curve: -2.4, hill: 12 },
      { enter: 20, hold: 58, leave: 20, curve: 0, hill: 0 },
    ],
  },
];

function easeIn(a, b, pct) {
  return a + (b - a) * Math.pow(pct, 2);
}

function easeInOut(a, b, pct) {
  return a + (b - a) * (-Math.cos(pct * Math.PI) / 2 + 0.5);
}

export function buildTrack(trackId) {
  const config = TRACK_CONFIGS.find((t) => t.id === trackId) || TRACK_CONFIGS[0];
  const segments = [];

  const lastY = () => (segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y);

  const addSegment = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n,
      p1: { world: { x: 0, y: lastY(), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      curve,
      sprites: [],
      cars: [],
      boostPad: null,
      itemRow: null,
      clip: 0,
      rumbleGroup: Math.floor(n / RUMBLE_LENGTH) % 2,
    });
  };

  const addRoadSection = (enter, hold, leave, curve, hillDelta) => {
    const startY = lastY();
    const endY = startY + hillDelta * SEGMENT_LENGTH * 0.45;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
    }
  };

  // Build sections and smoothly return elevation to 0 on final closing section
  const secs = config.sections;
  for (let i = 0; i < secs.length - 1; i++) {
    const s = secs[i];
    addRoadSection(s.enter, s.hold, s.leave, s.curve, s.hill);
  }
  const finalSec = secs[secs.length - 1];
  const closingDelta = -lastY() / (SEGMENT_LENGTH * 0.45);
  addRoadSection(finalSec.enter, finalSec.hold, finalSec.leave, finalSec.curve, closingDelta);

  // Ensure exact seamless elevation closure on last segment
  if (segments.length > 0) {
    segments[segments.length - 1].p2.world.y = 0;
  }

  const totalSegments = segments.length;
  const trackLength = totalSegments * SEGMENT_LENGTH;

  // Place roadside props, landmarks, boost pads, and item box rows
  populateTrackFeatures(segments, config.theme.style);

  // Build closed 2D minimap path from curvature integration (closed smoothly)
  const minimap = computeMinimap(segments);

  return {
    id: config.id,
    name: config.name,
    subtitle: config.subtitle,
    difficulty: config.difficulty,
    laps: config.laps,
    theme: config.theme,
    segments,
    totalSegments,
    trackLength,
    minimap,
  };
}

function populateTrackFeatures(segments, style) {
  const N = segments.length;

  // Start / Finish overhead gantry arch at segment 2 (visible right ahead from grid)
  segments[2].sprites.push({ type: 'gantry', offset: 0, scale: 1 });

  // Grandstands flanking the start/finish straight
  for (let i = 10; i < 66; i += 14) {
    segments[i].sprites.push({ type: 'grandstand', offset: -2.05, flip: false });
    segments[i].sprites.push({ type: 'grandstand', offset: 2.05, flip: true });
  }
  for (let i = N - 56; i < N - 8; i += 16) {
    segments[i].sprites.push({ type: 'grandstand', offset: -2.05, flip: false });
    segments[i].sprites.push({ type: 'grandstand', offset: 2.05, flip: true });
  }

  // Sponsor arches spaced around the circuit
  const archNames = ['SOLARIS', 'APEX GP', 'TURBO', 'DRIFT ZONE'];
  for (let k = 1; k <= 4; k++) {
    const idx = Math.floor((N * k) / 5);
    segments[idx].sprites.push({
      type: 'arch',
      offset: 0,
      label: archNames[(k - 1) % archNames.length],
    });
  }

  // Boost Pads embedded in asphalt (9 exhilarating pads around the lap!)
  const boostPositions = [
    { frac: 0.08, lane: -0.35 },
    { frac: 0.16, lane: 0.32 },
    { frac: 0.27, lane: 0.0 },
    { frac: 0.39, lane: -0.28 },
    { frac: 0.51, lane: 0.28 },
    { frac: 0.62, lane: 0.0 },
    { frac: 0.74, lane: -0.34 },
    { frac: 0.85, lane: 0.25 },
    { frac: 0.94, lane: 0.0 },
  ];
  for (const bp of boostPositions) {
    const startIdx = Math.floor(N * bp.frac);
    for (let j = 0; j < 7; j++) {
      const seg = segments[(startIdx + j) % N];
      seg.boostPad = { lane: bp.lane, width: 0.42, phase: j };
    }
  }

  // Holographic Item Box Rows (5 rows per lap, 4 floating crates across road)
  const itemFracs = [0.12, 0.32, 0.54, 0.72, 0.89];
  const itemRows = [];
  for (let r = 0; r < itemFracs.length; r++) {
    const segIdx = Math.floor(N * itemFracs[r]);
    const boxes = [-0.62, -0.21, 0.21, 0.62].map((lane, idx) => ({
      id: r * 10 + idx,
      lane,
      respawnTimer: 0,
    }));
    segments[segIdx].itemRow = { segIdx, boxes };
    itemRows.push(segments[segIdx].itemRow);
  }

  // Roadside flora, landmarks & curve chevron signs
  const primaryTree =
    style === 'coast' ? 'palm' : style === 'harbor' ? 'pine' : 'cactus';
  const secondaryProp =
    style === 'coast' ? 'palm' : style === 'harbor' ? 'palm' : 'mesa';

  for (let i = 72; i < N - 60; i++) {
    const seg = segments[i];

    // Curve chevron warning signs on outside of sharp turns
    if (Math.abs(seg.curve) > 2.6 && i % 9 === 0) {
      const side = seg.curve > 0 ? -1.42 : 1.42;
      seg.sprites.push({
        type: 'chevron',
        offset: side,
        dir: seg.curve > 0 ? 1 : -1,
      });
    }

    // Scenic trees & roadside props with balanced rhythm
    if (i % 7 === 0) {
      const leftDist = 1.6 + ((i * 17) % 10) * 0.14;
      const rightDist = 1.65 + ((i * 23) % 10) * 0.14;
      seg.sprites.push({
        type: i % 21 === 0 ? secondaryProp : primaryTree,
        offset: -leftDist,
        scale: 0.9 + ((i * 13) % 5) * 0.08,
        seed: i * 1.37,
      });
      if (i % 14 === 0) {
        seg.sprites.push({
          type: primaryTree,
          offset: rightDist,
          scale: 0.92 + ((i * 7) % 5) * 0.07,
          seed: i * 2.11,
        });
      }
    }

    // Coastal lighthouses / harbor sailboats / canyon rock spires at scenic spots
    if (i % 95 === 30) {
      const landmark =
        style === 'coast'
          ? 'lighthouse'
          : style === 'harbor'
            ? 'lighthouse'
            : 'mesa';
      seg.sprites.push({
        type: landmark,
        offset: i % 190 === 30 ? 2.8 : -2.8,
        scale: 1.15,
      });
    }

    // Sponsor billboards along straights & mild bends
    if (i % 68 === 18 && Math.abs(seg.curve) < 2.2) {
      const side = (i / 68) % 2 < 1 ? -1.78 : 1.78;
      const labels = ['SOLARIS OIL', 'NITRO DRIFT', 'APEX TIRES', 'SUNSET GP'];
      seg.sprites.push({
        type: 'billboard',
        offset: side,
        label: labels[(Math.floor(i / 68)) % labels.length],
        accentIdx: Math.floor(i / 68) % 4,
      });
    }
  }
}

function computeMinimap(segments) {
  // Integrate heading around the loop, then close start/end cleanly so the minimap forms a crisp circuit
  const N = segments.length;
  const raw = [];
  let heading = -Math.PI / 2;
  let x = 0;
  let z = 0;

  // Normalize total heading change so it closes to exactly -2*PI (clockwise loop)
  let totalCurve = 0;
  for (let i = 0; i < N; i++) {
    totalCurve += segments[i].curve;
  }
  const headingStepBase = (Math.PI * 2) / N;
  const curveScale = 0.0046;

  for (let i = 0; i < N; i++) {
    raw.push({ x, z });
    const dTheta = headingStepBase + (segments[i].curve - totalCurve / N) * curveScale;
    heading += dTheta;
    x += Math.cos(heading);
    z += Math.sin(heading);
  }

  // Distribute closing residual smoothly so endpoint connects cleanly to point 0
  const errX = x - raw[0].x;
  const errZ = z - raw[0].z;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const points = raw.map((pt, i) => {
    const t = i / N;
    const cx = pt.x - errX * t;
    const cz = pt.z - errZ * t;
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cz < minZ) minZ = cz;
    if (cz > maxZ) maxZ = cz;
    return { x: cx, z: cz };
  });

  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const scale = 1 / Math.max(spanX, spanZ);
  const offsetX = (1 - spanX * scale) * 0.5;
  const offsetZ = (1 - spanZ * scale) * 0.5;

  const normalized = points.map((pt) => ({
    x: (pt.x - minX) * scale + offsetX,
    y: (pt.z - minZ) * scale + offsetZ,
  }));

  // Sample every 6th point for smooth crisp minimap stroke
  const polyline = [];
  for (let i = 0; i < N; i += 6) {
    polyline.push(normalized[i]);
  }

  return { points: normalized, polyline };
}
