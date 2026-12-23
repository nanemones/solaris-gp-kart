// Solaris GP: Apex — Kart Kinematics, 3-Tier Intent Drift, Apex Racing-Line Grip & Single-Spin Hit Physics
// Guarantees crisp drift feel, readable boost impulses, rewarding apex lines, and
// exact 360-degree single-spin hit recovery with post-hit invulnerability (never double-spinning).

import { evaluateShortcutEntry, ROAD_HALF, sampleTrack } from './tracks.js';

export const SINGLE_SPIN_DURATION = 0.85;
export const POST_HIT_INVULN = 1.45;

export function wrapDeltaS(fromS, toS, len) {
  let diff = (toS - fromS) % len;
  if (diff < -len * 0.5) diff += len;
  if (diff > len * 0.5) diff -= len;
  return diff;
}

// Reward players who learn and hug the inside apex of sweeping turns
export function computeRacingLineApexBonus(kart, frame) {
  if (Math.abs(frame.curvature) < 0.0045 || kart.speed < 48) {
    kart.apexBonusActive = false;
    return 0;
  }
  const idealInsideSign = Math.sign(frame.curvature);
  const onInsideApex = kart.d * idealInsideSign > 1.8 && Math.abs(kart.d) < ROAD_HALF - 1.1;
  kart.apexBonusActive = onInsideApex;
  return onInsideApex ? 5.2 : 0;
}

// Readable arcade boost impulse with immediate speed kick & FOV/audio cue
export function applyBoostImpulse(kart, duration, power, { race, label = null, sub = '', color = '#00f2ff', overdriveGain = 0 } = {}) {
  kart.boostTimer = Math.max(kart.boostTimer, duration);
  kart.boostPower = Math.max(kart.boostPower, power);
  kart.speed = Math.max(kart.speed, Math.min(126, kart.speed + 12.0 * power));

  if (overdriveGain > 0 && kart.overdriveTimer <= 0) {
    kart.overdrive = Math.min(100, kart.overdrive + overdriveGain);
  }
  if (kart.isPlayer && race) {
    if (label) race.showBanner(label, sub, color, 1.05);
    if (race.sound) race.sound.playBoost(power);
  }
}

// Exact single 360-degree spin over 0.85s + 1.45s invulnerability blink — NEVER double-spins or stun-locks!
export function triggerSingleSpinHit(kart, reason, race) {
  if (kart.invulnTimer > 0 || kart.spinTimer > 0) return false;

  if (kart.shieldTimer > 0 || kart.overdriveTimer > 0) {
    if (kart.overdriveTimer <= 0) kart.shieldTimer = 0;
    kart.invulnTimer = 0.9;
    if (kart.isPlayer && race) {
      race.showBanner('AEGIS DEFLECT!', 'ATTACK BLOCKED', '#34d399', 1.1);
      if (race.sound) race.sound.playShield();
    }
    return false;
  }

  kart.spinTimer = SINGLE_SPIN_DURATION;
  kart.spinDuration = SINGLE_SPIN_DURATION;
  kart.spinAngle = 0;
  kart.invulnTimer = SINGLE_SPIN_DURATION + POST_HIT_INVULN;
  kart.speed = Math.max(22, kart.speed * 0.46);
  kart.isDrifting = false;
  kart.driftCharge = 0;
  kart.driftTier = 0;

  if (kart.isPlayer && race) {
    race.showBanner(reason || 'HIT! 360° SPIN', 'RECOVERING...', '#ff4d6d', 1.1);
    if (race.sound) race.sound.playSpinout();
    race.events.push({ type: 'shake', strength: 0.48 });
  }
  return true;
}

// Responsive Hop + 3-Tier Intent Drift (Cyan -> Gold -> Magenta)
export function updateDriftPhysics(kart, input, steerInput, dt, race) {
  if (input.drift && !kart.isDrifting && kart.speed > 34 && kart.h <= 0.05 && kart.spinTimer <= 0 && !kart.activeShortcut) {
    kart.vy = 6.9; // Crisp hop cue
    if (kart.isPlayer && race?.sound) race.sound.playHop();
    if (steerInput !== 0) {
      kart.isDrifting = true;
      kart.driftDir = steerInput;
      kart.driftCharge = 0;
      kart.driftTier = 0;
    }
  } else if (input.drift && !kart.isDrifting && kart.h > 0.05 && steerInput !== 0 && kart.speed > 34) {
    kart.isDrifting = true;
    kart.driftDir = steerInput;
  }

  if (!kart.isDrifting) return;

  if (!input.drift || kart.speed < 28 || kart.spinTimer > 0) {
    // Release drift -> unleash crisp mini-turbo boost!
    if (kart.driftTier > 0) {
      const durations = [0, 0.8, 1.35, 1.95];
      const powers = [0, 1.18, 1.35, 1.56];
      const odBonuses = [0, 14, 24, 36];
      const labels = ['', 'MINI TURBO!', 'SUPER TURBO!', 'ULTRA APEX TURBO!'];
      const cols = ['', '#00f2ff', '#ffd24c', '#ff3dc8'];
      applyBoostImpulse(kart, durations[kart.driftTier], powers[kart.driftTier], {
        race,
        label: labels[kart.driftTier],
        sub: `+${odBonuses[kart.driftTier]}% OVERDRIVE`,
        color: cols[kart.driftTier],
        overdriveGain: odBonuses[kart.driftTier],
      });
    }
    kart.isDrifting = false;
    kart.driftDir = 0;
    kart.driftCharge = 0;
    kart.driftTier = 0;
    return;
  }

  // Carving into the drift direction charges significantly faster than counter-steering
  const rate = steerInput === kart.driftDir ? 1.42 : (steerInput === 0 ? 0.92 : 0.45);
  kart.driftCharge += dt * rate;
  const prevTier = kart.driftTier;
  if (kart.driftCharge >= 2.15) kart.driftTier = 3;
  else if (kart.driftCharge >= 1.18) kart.driftTier = 2;
  else if (kart.driftCharge >= 0.44) kart.driftTier = 1;

  if (kart.driftTier > prevTier && kart.isPlayer && race?.sound) {
    race.sound.playDriftTier(kart.driftTier);
  }
}

export function stepKartPhysics(kart, dt, input, race) {
  const track = race.track;
  const len = track.totalLength;
  const frame = sampleTrack(track, kart.s);

  // Timers
  if (kart.boostTimer > 0) kart.boostTimer = Math.max(0, kart.boostTimer - dt);
  if (kart.shieldTimer > 0) kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
  if (kart.magnetTimer > 0) kart.magnetTimer = Math.max(0, kart.magnetTimer - dt);
  if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
  if (kart.lastGateCooldown > 0) kart.lastGateCooldown = Math.max(0, kart.lastGateCooldown - dt);

  if (kart.overdriveTimer > 0) {
    kart.overdriveTimer = Math.max(0, kart.overdriveTimer - dt);
    kart.overdrive = (kart.overdriveTimer / 4.5) * 100;
  }

  // Exact single 360° spin interpolation
  if (kart.spinTimer > 0) {
    kart.spinTimer = Math.max(0, kart.spinTimer - dt);
    const frac = 1 - kart.spinTimer / (kart.spinDuration || SINGLE_SPIN_DURATION);
    kart.spinAngle = Math.min(Math.PI * 2, frac * Math.PI * 2);
  } else {
    kart.spinAngle = 0;
  }

  // Activate Solar Overdrive if charged
  if (input.overdrive && kart.overdrive >= 100 && kart.overdriveTimer <= 0 && kart.spinTimer <= 0) {
    kart.overdriveTimer = 4.5;
    kart.shieldTimer = Math.max(kart.shieldTimer, 4.5);
    applyBoostImpulse(kart, 1.5, 1.48, {
      race,
      label: 'SOLAR OVERDRIVE!',
      sub: '+35% SPEED • PLASMA SHIELD',
      color: '#ffd24c',
    });
    if (kart.isPlayer && race.sound) race.sound.playOverdrive();
    if (kart.isPlayer) race.events.push({ type: 'shake', strength: 0.42 });
  }

  // Active playable shortcut traversal (soaring across the shortcut bridge/ramp!)
  if (kart.activeShortcut) {
    const sc = kart.activeShortcut;
    const travelSpeed = Math.max(96, kart.speed * 1.12);
    kart.shortcutT += (travelSpeed * dt) / sc.shortcutLength;
    kart.wheelSpin += travelSpeed * dt * 0.85;
    kart.h = Math.sin(Math.min(1, kart.shortcutT) * Math.PI) * 1.8;

    if (kart.shortcutT >= 1.0) {
      // Rejoin main circuit at exitS with full shortcut progress credited!
      const gained = sc.mainDelta;
      kart.s = sc.exitS;
      kart.d = sc.exitLane;
      kart.h = 0;
      kart.totalProgress += gained;
      kart.activeShortcut = null;
      kart.shortcutT = 0;
      applyBoostImpulse(kart, 0.9, 1.32, { race, overdriveGain: 15 });
    }
    return;
  }

  // Check if player or AI launched onto a discoverable shortcut jump ramp!
  const enteredShortcut = evaluateShortcutEntry(track, kart);
  if (enteredShortcut && kart.spinTimer <= 0) {
    kart.activeShortcut = enteredShortcut;
    kart.shortcutT = 0.01;
    kart.isDrifting = false;
    kart.driftTier = 0;
    kart.boostTimer = Math.max(kart.boostTimer, 1.15);
    kart.boostPower = Math.max(kart.boostPower, 1.35);
    if (kart.isPlayer) {
      race.showBanner('SHORTCUT!', enteredShortcut.name.toUpperCase(), '#ffd24c', 1.5);
      if (race.sound) race.sound.playShortcut();
    }
    return;
  }

  const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  updateDriftPhysics(kart, input, steerInput, dt, race);

  // Vertical hop gravity
  if (kart.h > 0 || kart.vy !== 0) {
    kart.h += kart.vy * dt;
    kart.vy -= 28.0 * dt;
    if (kart.h <= 0) {
      kart.h = 0;
      kart.vy = 0;
    }
  }

  // Solar Slipstream drafting behind a rival ahead
  kart.slipstreamTarget = null;
  let slipBonus = 0;
  if (kart.speed > 42 && kart.spinTimer <= 0) {
    let bestDist = 34;
    for (const other of race.karts) {
      if (other === kart || other.activeShortcut) continue;
      const ds = wrapDeltaS(kart.s, other.s, len);
      if (ds > 4.5 && ds < bestDist && Math.abs(kart.d - other.d) < 3.8) {
        bestDist = ds;
        kart.slipstreamTarget = other.index;
      }
    }
    if (kart.slipstreamTarget !== null) {
      kart.slipstreamAmount = Math.min(1, kart.slipstreamAmount + dt * 1.45);
      slipBonus = 7.8 * kart.slipstreamAmount;
      if (kart.overdriveTimer <= 0) {
        kart.overdrive = Math.min(100, kart.overdrive + dt * 15.0);
      }
    } else {
      kart.slipstreamAmount = Math.max(0, kart.slipstreamAmount - dt * 2.2);
    }
  } else {
    kart.slipstreamAmount = 0;
  }

  // Apex racing line bonus
  const apexBonus = computeRacingLineApexBonus(kart, frame);

  // Top speed with fair rubber-banding so battles stay intense
  let maxSpeed = kart.isPlayer ? 88.5 : 84.5 * kart.skill;
  if (!kart.isPlayer && race.mode !== 'timetrial') {
    const gapToPlayer = race.player.totalProgress - kart.totalProgress;
    if (gapToPlayer > 36) maxSpeed += Math.min(10.5, (gapToPlayer - 36) * 0.11);
    else if (gapToPlayer < -48) maxSpeed -= Math.min(8.5, (-gapToPlayer - 48) * 0.09);
  }

  if (kart.overdriveTimer > 0) maxSpeed *= 1.35;
  else if (kart.boostTimer > 0) maxSpeed *= Math.max(1.2, kart.boostPower);
  if (kart.magnetTimer > 0) maxSpeed += 15.0;
  maxSpeed += slipBonus + apexBonus;

  const offRoad = Math.abs(kart.d) > ROAD_HALF - 1.25;
  if (offRoad && kart.boostTimer <= 0 && kart.overdriveTimer <= 0) {
    maxSpeed *= 0.84;
  }

  // Longitudinal speed integration
  if (kart.spinTimer <= 0) {
    if (input.up) {
      const accel = (kart.boostTimer > 0 || kart.overdriveTimer > 0) ? 96.0 : 50.0;
      if (kart.speed < maxSpeed) {
        kart.speed = Math.min(maxSpeed, kart.speed + accel * dt);
      } else {
        kart.speed = Math.max(maxSpeed, kart.speed - 30.0 * dt);
      }
    } else if (input.down) {
      kart.speed = Math.max(-16, kart.speed - 66.0 * dt);
    } else {
      kart.speed *= Math.pow(0.36, dt);
      if (Math.abs(kart.speed) < 0.3) kart.speed = 0;
    }
  }

  // Lateral carving & banked centrifugal handling
  const speedFactor = Math.min(1, Math.abs(kart.speed) / 36);
  let targetLatVel = kart.isDrifting
    ? (kart.driftDir * 0.88 + steerInput * 0.68) * 15.2 * speedFactor
    : steerInput * 16.8 * speedFactor;

  const centrifugal = -frame.curvature * kart.speed * kart.speed * 0.045;
  const bankAssist = frame.bank * 14.5;
  targetLatVel += (centrifugal + bankAssist) * 0.3;

  kart.lateralVel += (targetLatVel - kart.lateralVel) * Math.min(1, dt * 10.0);
  kart.d += kart.lateralVel * dt;

  // Guardrail containment
  const maxD = ROAD_HALF - 1.12;
  if (kart.d > maxD) {
    kart.d = maxD;
    kart.lateralVel = Math.min(0, kart.lateralVel * -0.35);
    kart.speed *= 0.97;
  } else if (kart.d < -maxD) {
    kart.d = -maxD;
    kart.lateralVel = Math.max(0, kart.lateralVel * -0.35);
    kart.speed *= 0.97;
  }

  // Visual steer, drift slip angle, corner lean & wheel spin
  kart.steerAngle += (steerInput * 0.44 - kart.steerAngle) * Math.min(1, dt * 12);
  const targetYaw = kart.isDrifting ? kart.driftDir * 0.38 + steerInput * 0.14 : steerInput * 0.11;
  kart.visualYaw += (targetYaw - kart.visualYaw) * Math.min(1, dt * 9.5);
  const targetRoll = (kart.isDrifting ? -kart.driftDir * 0.15 : -steerInput * 0.08) * speedFactor;
  kart.bodyRoll += (targetRoll - kart.bodyRoll) * Math.min(1, dt * 10);
  kart.wheelSpin += kart.speed * dt * 0.85;

  // Advance spline progress & detect lap crossings
  const prevS = kart.s;
  const ds = kart.speed * dt;
  kart.s = ((kart.s + ds) % len + len) % len;
  kart.totalProgress += ds;

  race.onKartProgress(kart, prevS);
}

export function resolveKartCollisions(race) {
  const len = race.track.totalLength;
  const karts = race.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      if (a.activeShortcut || b.activeShortcut) continue;
      const ds = wrapDeltaS(a.s, b.s, len);
      const dd = b.d - a.d;
      if (Math.abs(ds) < 3.4 && Math.abs(dd) < 2.25) {
        const push = (2.25 - Math.abs(dd)) * 0.55;
        const sign = dd >= 0 ? 1 : -1;
        a.d -= sign * push;
        b.d += sign * push;
        a.lateralVel -= sign * 4.2;
        b.lateralVel += sign * 4.2;

        if (a.overdriveTimer > 0 && b.overdriveTimer <= 0) {
          triggerSingleSpinHit(b, 'OVERDRIVE BUMP!', race);
        } else if (b.overdriveTimer > 0 && a.overdriveTimer <= 0) {
          triggerSingleSpinHit(a, 'OVERDRIVE BUMP!', race);
        }
      }
    }
  }
}
