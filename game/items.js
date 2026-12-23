// Solaris GP: Apex — Comeback Item Table, Telegraphed Projectiles & Incoming Threat Detection
// Position-weighted comeback items create dramatic swings; every attack telegraphs before impact.

import { applyBoostImpulse, triggerSingleSpinHit, wrapDeltaS } from './physics.js';

export const ITEMS = {
  SOLAR_SURGE: {
    id: 'SOLAR_SURGE',
    name: 'SOLAR SURGE',
    short: 'SURGE',
    color: '#ffaa00',
    desc: 'Comeback Turbo',
    comebackWeight: 3,
  },
  PULSE_ORB: {
    id: 'PULSE_ORB',
    name: 'PULSE ORB',
    short: 'ORB',
    color: '#00f2ff',
    desc: 'Homing Plasma',
    comebackWeight: 3,
  },
  CRYO_MINE: {
    id: 'CRYO_MINE',
    name: 'CRYO MINE',
    short: 'CRYO',
    color: '#7dd3fc',
    desc: 'Ice Trap',
    comebackWeight: 1,
  },
  AEGIS_DOME: {
    id: 'AEGIS_DOME',
    name: 'AEGIS DOME',
    short: 'AEGIS',
    color: '#34d399',
    desc: 'Hex Shield',
    comebackWeight: 1,
  },
  SLIP_MAGNET: {
    id: 'SLIP_MAGNET',
    name: 'SLIP MAGNET',
    short: 'MAGNET',
    color: '#ff3dc8',
    desc: 'Comeback Pull',
    comebackWeight: 4,
  },
  EMP_RING: {
    id: 'EMP_RING',
    name: 'EMP RING',
    short: 'EMP',
    color: '#c084fc',
    desc: 'Shockwave',
    comebackWeight: 2,
  },
};

// Position-weighted comeback table: trailing racers pull high-impact comeback swings!
export function rollComebackItem(position, totalRacers, rng) {
  const r = rng();
  if (position <= 2) {
    // Frontrunners get tactical defense & traps
    if (r < 0.36) return { itemId: 'AEGIS_DOME', charges: 1 };
    if (r < 0.72) return { itemId: 'CRYO_MINE', charges: 1 };
    if (r < 0.90) return { itemId: 'SOLAR_SURGE', charges: 1 };
    return { itemId: 'EMP_RING', charges: 1 };
  }
  if (position >= Math.max(5, totalRacers - 2)) {
    // Back-of-pack racers get dramatic comeback items (multi-charge surge, slip magnet, homing orb!)
    if (r < 0.36) return { itemId: 'SOLAR_SURGE', charges: 2 };
    if (r < 0.68) return { itemId: 'SLIP_MAGNET', charges: 1 };
    if (r < 0.88) return { itemId: 'PULSE_ORB', charges: 1 };
    return { itemId: 'EMP_RING', charges: 1 };
  }
  // Mid-pack balanced mix
  if (r < 0.28) return { itemId: 'PULSE_ORB', charges: 1 };
  if (r < 0.52) return { itemId: 'SOLAR_SURGE', charges: 1 };
  if (r < 0.70) return { itemId: 'SLIP_MAGNET', charges: 1 };
  if (r < 0.86) return { itemId: 'EMP_RING', charges: 1 };
  return { itemId: 'AEGIS_DOME', charges: 1 };
}

export function activateKartItem(kart, race) {
  const itemId = kart.heldItem;
  if (!itemId) return;

  kart.itemCharges -= 1;
  if (kart.itemCharges <= 0) {
    kart.heldItem = null;
    kart.itemCharges = 1;
  }

  const len = race.track.totalLength;

  if (itemId === 'SOLAR_SURGE') {
    const isComeback = kart.position >= 4;
    applyBoostImpulse(kart, isComeback ? 1.95 : 1.55, isComeback ? 1.54 : 1.44, {
      race,
      label: isComeback ? 'COMEBACK BOOST!' : 'SOLAR SURGE!',
      sub: isComeback ? 'CLOSING THE GAP' : '+18% OVERDRIVE',
      color: '#ffd24c',
      overdriveGain: 18,
    });
  } else if (itemId === 'AEGIS_DOME') {
    kart.shieldTimer = 6.5;
    if (kart.isPlayer && race.sound) race.sound.playShield();
  } else if (itemId === 'CRYO_MINE') {
    race.mines.push({
      id: Math.random(),
      ownerIndex: kart.index,
      s: ((kart.s - 4.4) % len + len) % len,
      d: kart.d,
      life: 24.0,
    });
    if (kart.isPlayer && race.sound) race.sound.playHop();
  } else if (itemId === 'PULSE_ORB') {
    let targetIdx = null;
    let bestDist = Infinity;
    for (const other of race.karts) {
      if (other === kart || other.finished) continue;
      const ds = wrapDeltaS(kart.s, other.s, len);
      if (ds > 2.5 && ds < bestDist) {
        bestDist = ds;
        targetIdx = other.index;
      }
    }
    race.orbs.push({
      id: Math.random(),
      ownerIndex: kart.index,
      targetIndex: targetIdx,
      s: (kart.s + 3.8) % len,
      d: kart.d,
      speed: Math.max(122, kart.speed + 40),
      life: 6.5,
      originS: kart.s,
      originD: kart.d,
    });
    if (kart.isPlayer && race.sound) race.sound.playOrbLaunch();
  } else if (itemId === 'SLIP_MAGNET') {
    kart.magnetTimer = 2.8;
    applyBoostImpulse(kart, 1.5, 1.38, {
      race,
      label: 'SLIP MAGNET!',
      sub: 'COMEBACK DRAFT SURGE',
      color: '#ff3dc8',
      overdriveGain: 16,
    });
    let targetIdx = null;
    let bestDist = 95;
    for (const other of race.karts) {
      if (other === kart) continue;
      const ds = wrapDeltaS(kart.s, other.s, len);
      if (ds > 3 && ds < bestDist) {
        bestDist = ds;
        targetIdx = other.index;
      }
    }
    kart.magnetTarget = targetIdx;
    if (kart.isPlayer && race.sound) race.sound.playShield();
  } else if (itemId === 'EMP_RING') {
    race.empRings.push({
      id: Math.random(),
      ownerIndex: kart.index,
      s: kart.s,
      d: kart.d,
      radius: 1.5,
      maxRadius: 24.0,
      life: 0.78,
      hitSet: new Set(),
    });
    if (kart.isPlayer) {
      if (race.sound) race.sound.playEmp();
      race.events.push({ type: 'shake', strength: 0.36 });
    }
  }
}

// Telegraph any incoming homing orb or close hazard BEFORE it hits!
export function getIncomingThreatForKart(kart, race) {
  const len = race.track.totalLength;
  let closest = null;

  for (const orb of race.orbs) {
    if (orb.ownerIndex === kart.index) continue;
    const ds = wrapDeltaS(orb.s, kart.s, len);
    if (ds > 0 && ds < 68 && (orb.targetIndex === kart.index || Math.abs(orb.d - kart.d) < 3.6)) {
      if (!closest || ds < closest.dist) {
        closest = {
          type: 'PULSE_ORB',
          label: '! INCOMING ORB',
          dist: Math.round(ds),
          color: '#00f2ff',
        };
      }
    }
  }

  for (const mine of race.mines) {
    const ds = wrapDeltaS(kart.s, mine.s, len);
    if (ds > 3 && ds < 36 && Math.abs(kart.d - mine.d) < 3.2) {
      if (!closest || ds < closest.dist) {
        closest = {
          type: 'CRYO_MINE',
          label: '! CRYO MINE AHEAD',
          dist: Math.round(ds),
          color: '#7dd3fc',
        };
      }
    }
  }

  return closest;
}

export function stepItemEntities(dt, race) {
  const len = race.track.totalLength;

  // Play incoming warning chime once when a threat locks onto player
  const threat = getIncomingThreatForKart(race.player, race);
  if (threat && !race.hadIncomingThreat && race.sound) {
    race.sound.playWarning();
  }
  race.incomingThreat = threat;
  race.hadIncomingThreat = !!threat;

  // Homing Pulse Orbs
  for (let i = race.orbs.length - 1; i >= 0; i--) {
    const orb = race.orbs[i];
    orb.life -= dt;
    orb.s = (orb.s + orb.speed * dt) % len;
    if (orb.targetIndex !== null && race.karts[orb.targetIndex]) {
      const target = race.karts[orb.targetIndex];
      orb.d += (target.d - orb.d) * Math.min(1, dt * 6.5);
    }

    let hit = false;
    for (const kart of race.karts) {
      if (kart.index === orb.ownerIndex || kart.activeShortcut) continue;
      const ds = Math.abs(wrapDeltaS(orb.s, kart.s, len));
      if (ds < 2.8 && Math.abs(orb.d - kart.d) < 2.4) {
        triggerSingleSpinHit(kart, 'PULSE ORB HIT!', race);
        hit = true;
        break;
      }
    }
    if (hit || orb.life <= 0) race.orbs.splice(i, 1);
  }

  // Cryo Mines
  for (let i = race.mines.length - 1; i >= 0; i--) {
    const m = race.mines[i];
    m.life -= dt;
    let hit = false;
    for (const kart of race.karts) {
      if (kart.activeShortcut) continue;
      const ds = Math.abs(wrapDeltaS(m.s, kart.s, len));
      if (ds < 2.4 && Math.abs(m.d - kart.d) < 2.2) {
        triggerSingleSpinHit(kart, 'CRYO MINE!', race);
        hit = true;
        break;
      }
    }
    if (hit || m.life <= 0) race.mines.splice(i, 1);
  }

  // EMP Shockwave Rings
  for (let i = race.empRings.length - 1; i >= 0; i--) {
    const ring = race.empRings[i];
    ring.life -= dt;
    ring.radius += dt * 34.0;
    const owner = race.karts[ring.ownerIndex];
    if (owner) {
      ring.s = owner.s;
      ring.d = owner.d;
    }
    for (const kart of race.karts) {
      if (kart.index === ring.ownerIndex || ring.hitSet.has(kart.index) || kart.activeShortcut) continue;
      const ds = wrapDeltaS(ring.s, kart.s, len);
      const dist = Math.hypot(ds, kart.d - ring.d);
      if (dist <= ring.radius) {
        ring.hitSet.add(kart.index);
        triggerSingleSpinHit(kart, 'EMP SHOCKWAVE!', race);
      }
    }
    if (ring.life <= 0) race.empRings.splice(i, 1);
  }
}
