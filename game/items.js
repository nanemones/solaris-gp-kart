// Solaris GP: Apex — Comeback Item Table, Telegraphed Projectiles & Incoming Threat Detection

import { applyBoostImpulse, triggerSingleSpinHit, wrapDeltaS } from './physics.js';

export const ITEMS = {
  SOLAR_SURGE: { id: 'SOLAR_SURGE', name: 'SOLAR SURGE', short: 'SURGE', color: '#ffaa00', desc: 'Comeback Turbo' },
  PULSE_ORB: { id: 'PULSE_ORB', name: 'PULSE ORB', short: 'ORB', color: '#00f2ff', desc: 'Homing Plasma' },
  CRYO_MINE: { id: 'CRYO_MINE', name: 'CRYO MINE', short: 'CRYO', color: '#7dd3fc', desc: 'Ice Trap' },
  AEGIS_DOME: { id: 'AEGIS_DOME', name: 'AEGIS DOME', short: 'AEGIS', color: '#34d399', desc: 'Hex Shield' },
  SLIP_MAGNET: { id: 'SLIP_MAGNET', name: 'SLIP MAGNET', short: 'MAGNET', color: '#ff3dc8', desc: 'Comeback Pull' },
  EMP_RING: { id: 'EMP_RING', name: 'EMP RING', short: 'EMP', color: '#c084fc', desc: 'Shockwave' },
};

export function rollComebackItem(position, totalRacers, rng) {
  const r = rng();
  if (position <= 2) return r < 0.36 ? { itemId: 'AEGIS_DOME', charges: 1 } : r < 0.72 ? { itemId: 'CRYO_MINE', charges: 1 } : r < 0.9 ? { itemId: 'SOLAR_SURGE', charges: 1 } : { itemId: 'EMP_RING', charges: 1 };
  if (position >= Math.max(5, totalRacers - 2)) return r < 0.36 ? { itemId: 'SOLAR_SURGE', charges: 2 } : r < 0.68 ? { itemId: 'SLIP_MAGNET', charges: 1 } : r < 0.88 ? { itemId: 'PULSE_ORB', charges: 1 } : { itemId: 'EMP_RING', charges: 1 };
  return r < 0.28 ? { itemId: 'PULSE_ORB', charges: 1 } : r < 0.52 ? { itemId: 'SOLAR_SURGE', charges: 1 } : r < 0.7 ? { itemId: 'SLIP_MAGNET', charges: 1 } : r < 0.86 ? { itemId: 'EMP_RING', charges: 1 } : { itemId: 'AEGIS_DOME', charges: 1 };
}

export function activateKartItem(kart, race) {
  const id = kart.heldItem;
  if (!id) return;
  if (--kart.itemCharges <= 0) { kart.heldItem = null; kart.itemCharges = 1; }
  const len = race.track.totalLength;
  const findAhead = (maxD = Infinity) => {
    let best = maxD, idx = null;
    for (const o of race.karts) {
      if (o === kart || o.finished) continue;
      const ds = wrapDeltaS(kart.s, o.s, len);
      if (ds > 2.5 && ds < best) { best = ds; idx = o.index; }
    }
    return idx;
  };

  if (id === 'SOLAR_SURGE') {
    const cb = kart.position >= 4;
    applyBoostImpulse(kart, cb ? 1.95 : 1.55, cb ? 1.54 : 1.44, { race, label: cb ? 'COMEBACK BOOST!' : 'SOLAR SURGE!', sub: cb ? 'CLOSING THE GAP' : '+18% OVERDRIVE', color: '#ffd24c', overdriveGain: 18 });
  } else if (id === 'AEGIS_DOME') { kart.shieldTimer = 6.5; if (kart.isPlayer) race.sound?.playShield(); }
  else if (id === 'CRYO_MINE') { race.mines.push({ id: Math.random(), ownerIndex: kart.index, s: ((kart.s - 4.4) % len + len) % len, d: kart.d, life: 24 }); if (kart.isPlayer) race.sound?.playHop(); }
  else if (id === 'PULSE_ORB') {
    race.orbs.push({ id: Math.random(), ownerIndex: kart.index, targetIndex: findAhead(), s: (kart.s + 3.8) % len, d: kart.d, speed: Math.max(122, kart.speed + 40), life: 6.5 });
    if (kart.isPlayer) race.sound?.playOrbLaunch();
  } else if (id === 'SLIP_MAGNET') {
    kart.magnetTimer = 2.8; kart.magnetTarget = findAhead(95);
    applyBoostImpulse(kart, 1.5, 1.38, { race, label: 'SLIP MAGNET!', sub: 'COMEBACK DRAFT SURGE', color: '#ff3dc8', overdriveGain: 16 });
    if (kart.isPlayer) race.sound?.playShield();
  } else if (id === 'EMP_RING') {
    race.empRings.push({ id: Math.random(), ownerIndex: kart.index, s: kart.s, d: kart.d, radius: 1.5, maxRadius: 24, life: 0.78, hitSet: new Set() });
    if (kart.isPlayer) { race.sound?.playEmp(); race.events.push({ type: 'shake', strength: 0.36 }); }
  }
}

export function getIncomingThreatForKart(kart, race) {
  const len = race.track.totalLength; let best = null;
  for (const o of race.orbs) {
    if (o.ownerIndex === kart.index) continue;
    const ds = wrapDeltaS(o.s, kart.s, len);
    if (ds > 0 && ds < 68 && (o.targetIndex === kart.index || Math.abs(o.d - kart.d) < 3.6) && (!best || ds < best.dist)) {
      best = { type: 'PULSE_ORB', label: '! INCOMING ORB', dist: Math.round(ds), color: '#00f2ff' };
    }
  }
  for (const m of race.mines) {
    const ds = wrapDeltaS(kart.s, m.s, len);
    if (ds > 3 && ds < 36 && Math.abs(kart.d - m.d) < 3.2 && (!best || ds < best.dist)) {
      best = { type: 'CRYO_MINE', label: '! CRYO MINE AHEAD', dist: Math.round(ds), color: '#7dd3fc' };
    }
  }
  return best;
}

export function stepItemEntities(dt, race) {
  const len = race.track.totalLength;
  const threat = getIncomingThreatForKart(race.player, race);
  if (threat && !race.hadIncomingThreat) race.sound?.playWarning();
  race.incomingThreat = threat; race.hadIncomingThreat = !!threat;

  for (let i = race.orbs.length - 1; i >= 0; i--) {
    const o = race.orbs[i]; o.life -= dt; o.s = (o.s + o.speed * dt) % len;
    if (o.targetIndex !== null && race.karts[o.targetIndex]) o.d += (race.karts[o.targetIndex].d - o.d) * Math.min(1, dt * 6.5);
    let hit = false;
    for (const k of race.karts) if (k.index !== o.ownerIndex && !k.activeShortcut && Math.abs(wrapDeltaS(o.s, k.s, len)) < 2.8 && Math.abs(o.d - k.d) < 2.4) { triggerSingleSpinHit(k, 'PULSE ORB HIT!', race); hit = true; break; }
    if (hit || o.life <= 0) race.orbs.splice(i, 1);
  }
  for (let i = race.mines.length - 1; i >= 0; i--) {
    const m = race.mines[i]; m.life -= dt; let hit = false;
    for (const k of race.karts) if (!k.activeShortcut && Math.abs(wrapDeltaS(m.s, k.s, len)) < 2.4 && Math.abs(m.d - k.d) < 2.2) { triggerSingleSpinHit(k, 'CRYO MINE!', race); hit = true; break; }
    if (hit || m.life <= 0) race.mines.splice(i, 1);
  }
  for (let i = race.empRings.length - 1; i >= 0; i--) {
    const r = race.empRings[i]; r.life -= dt; r.radius += dt * 34;
    const own = race.karts[r.ownerIndex]; if (own) { r.s = own.s; r.d = own.d; }
    for (const k of race.karts) if (k.index !== r.ownerIndex && !r.hitSet.has(k.index) && !k.activeShortcut && Math.hypot(wrapDeltaS(r.s, k.s, len), k.d - r.d) <= r.radius) { r.hitSet.add(k.index); triggerSingleSpinHit(k, 'EMP SHOCKWAVE!', race); }
    if (r.life <= 0) race.empRings.splice(i, 1);
  }
}
