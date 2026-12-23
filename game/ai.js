// Solaris GP: Apex — 8 Distinct Color-Coded Racers & Smart Apex/Shortcut-Seeking AI

import { wrapDeltaS } from './physics.js';
import { ROAD_HALF, sampleTrack } from './tracks.js';

export const PLAYER_LIVERIES = [
  { id: 'solar', name: 'Solar Flare', primary: '#ff3b1f', secondary: '#ffd23f', accent: '#ffffff', helmet: '#ffd23f', rim: '#ffbe0b', num: '01' },
  { id: 'cobalt', name: 'Hyper Cobalt', primary: '#0070ff', secondary: '#00f2ff', accent: '#ffffff', helmet: '#00f2ff', rim: '#38bdf8', num: '01' },
  { id: 'emerald', name: 'Volt Apex', primary: '#00c86f', secondary: '#c8ff2e', accent: '#0d1b2a', helmet: '#b5ff3b', rim: '#4ade80', num: '01' },
  { id: 'nebula', name: 'Nebula Rose', primary: '#ff2488', secondary: '#ffd166', accent: '#ffffff', helmet: '#ff70c8', rim: '#f472b6', num: '01' },
];

// 7 vivid, instantly distinguishable AI rivals (each with unique primary hue, rim color & driving traits)
export const AI_ROSTER = [
  { id: 'valkyrie', name: 'VALKYRIE', primary: '#ff1e7a', secondary: '#ffffff', accent: '#ffd24c', helmet: '#ff5ca8', rim: '#ff4da6', num: '02', skill: 0.99, shortcutChance: 0.55 },
  { id: 'cobalt', name: 'COBALT', primary: '#0066ff', secondary: '#00f2ff', accent: '#ffffff', helmet: '#38bdf8', rim: '#00e5ff', num: '07', skill: 0.96, shortcutChance: 0.45 },
  { id: 'verdant', name: 'VERDANT', primary: '#00c964', secondary: '#d9ff3b', accent: '#0a1f16', helmet: '#4ade80', rim: '#a3e635', num: '14', skill: 0.94, shortcutChance: 0.40 },
  { id: 'nova', name: 'NOVA', primary: '#8b3dff', secondary: '#ff52e5', accent: '#00f2ff', helmet: '#c084fc', rim: '#d946ef', num: '23', skill: 0.92, shortcutChance: 0.35 },
  { id: 'blaze', name: 'BLAZE', primary: '#ff7a00', secondary: '#fff047', accent: '#1e1b4b', helmet: '#fb923c', rim: '#facc15', num: '44', skill: 0.90, shortcutChance: 0.30 },
  { id: 'zephyr', name: 'ZEPHYR', primary: '#00cfe8', secondary: '#f8fafc', accent: '#ff3dc8', helmet: '#67e8f9', rim: '#22d3ee', num: '77', skill: 0.88, shortcutChance: 0.25 },
  { id: 'onyx', name: 'ONYX', primary: '#2d3748', secondary: '#fbbf24', accent: '#ef4444', helmet: '#f59e0b', rim: '#fbbf24', num: '88', skill: 0.86, shortcutChance: 0.20 },
];

export function stepRivalAI(kart, dt, race) {
  const track = race.track;
  const len = track.totalLength;
  const lookFrame = sampleTrack(track, kart.s + 26);
  const farFrame = sampleTrack(track, kart.s + 54);

  kart.aiLaneTimer -= dt;
  if (kart.aiLaneTimer <= 0) {
    kart.aiLaneTimer = 1.1 + race.rng() * 1.8;
    // Hug the inside apex of upcoming corners
    const apexBias = Math.sign(farFrame.curvature) * 4.2;
    kart.aiTargetD = Math.max(-ROAD_HALF + 2.4, Math.min(ROAD_HALF - 2.4, apexBias + (race.rng() - 0.5) * 4.0));
  }

  // Opportunistically aim for discoverable shortcut ramps based on driver risk appetite
  for (const sc of track.shortcuts) {
    const ds = wrapDeltaS(kart.s, sc.entryS, len);
    if (ds > 6 && ds < 42 && kart.shortcutChance && race.rng() < kart.shortcutChance) {
      kart.aiTargetD = sc.entryLane;
      break;
    }
  }

  // Aim for boost pads if aligned ahead
  for (const pad of track.boostPads) {
    const ds = wrapDeltaS(kart.s, pad.s, len);
    if (ds > 4 && ds < 32) {
      kart.aiTargetD = pad.d;
      break;
    }
  }

  // Dodge Cryo Mines
  for (const mine of race.mines) {
    const ds = wrapDeltaS(kart.s, mine.s, len);
    if (ds > 2 && ds < 28 && Math.abs(kart.d - mine.d) < 3.5) {
      kart.aiTargetD = mine.d > 0 ? -4.8 : 4.8;
    }
  }

  const diffD = kart.aiTargetD - kart.d;
  const left = diffD < -0.6;
  const right = diffD > 0.6;
  const sharpCurve = Math.abs(lookFrame.curvature) > 0.008;
  const drift = sharpCurve && kart.speed > 54 && Math.abs(diffD) > 0.25;

  let useItem = false;
  let overdrive = false;
  if (kart.heldItem && !kart.finished) {
    kart.aiItemTimer -= dt;
    if (kart.aiItemTimer <= 0) {
      useItem = true;
      kart.aiItemTimer = 1.8 + race.rng() * 2.8;
    }
  }
  if (kart.overdrive >= 100 && !kart.finished && race.rng() < dt * 0.75) {
    overdrive = true;
  }

  return { up: true, down: false, left, right, drift, useItem, overdrive };
}
