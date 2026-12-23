// Solaris GP: Apex — Kart Kinematics, 3-Tier Intent Drift, Apex Racing-Line Grip & Single-Spin Hit Physics

import { evaluateShortcutEntry, ROAD_HALF, sampleTrack } from './tracks.js';

export const SINGLE_SPIN_DURATION = 0.85;
export const POST_HIT_INVULN = 1.45;

export function wrapDeltaS(fromS, toS, len) {
  let d = (toS - fromS) % len;
  if (d < -len * 0.5) d += len;
  if (d > len * 0.5) d -= len;
  return d;
}

export function computeRacingLineApexBonus(kart, frame) {
  if (Math.abs(frame.curvature) < 0.0045 || kart.speed < 48) { kart.apexBonusActive = false; return 0; }
  const onApex = kart.d * Math.sign(frame.curvature) > 1.8 && Math.abs(kart.d) < ROAD_HALF - 1.1;
  kart.apexBonusActive = onApex;
  return onApex ? 5.2 : 0;
}

export function applyBoostImpulse(kart, duration, power, { race, label = null, sub = '', color = '#00f2ff', overdriveGain = 0 } = {}) {
  kart.boostTimer = Math.max(kart.boostTimer, duration);
  kart.boostPower = Math.max(kart.boostPower, power);
  kart.speed = Math.max(kart.speed, Math.min(126, kart.speed + 12 * power));
  if (overdriveGain > 0 && kart.overdriveTimer <= 0) kart.overdrive = Math.min(100, kart.overdrive + overdriveGain);
  if (kart.isPlayer && race) {
    if (label) race.showBanner(label, sub, color, 1.05);
    if (race.sound) race.sound.playBoost(power);
  }
}

export function triggerSingleSpinHit(kart, reason, race) {
  if (kart.invulnTimer > 0 || kart.spinTimer > 0) return false;
  if (kart.shieldTimer > 0 || kart.overdriveTimer > 0) {
    if (kart.overdriveTimer <= 0) kart.shieldTimer = 0;
    kart.invulnTimer = 0.9;
    if (kart.isPlayer && race) { race.showBanner('AEGIS DEFLECT!', 'ATTACK BLOCKED', '#34d399', 1.1); race.sound?.playShield(); }
    return false;
  }
  kart.spinTimer = kart.spinDuration = SINGLE_SPIN_DURATION;
  kart.spinAngle = 0;
  kart.invulnTimer = SINGLE_SPIN_DURATION + POST_HIT_INVULN;
  kart.speed = Math.max(22, kart.speed * 0.46);
  kart.isDrifting = false; kart.driftCharge = 0; kart.driftTier = 0;
  if (kart.isPlayer && race) {
    race.showBanner(reason || 'HIT! 360° SPIN', 'RECOVERING...', '#ff4d6d', 1.1);
    race.sound?.playSpinout();
    race.events.push({ type: 'shake', strength: 0.48 });
  }
  return true;
}

export function updateDriftPhysics(kart, input, steer, dt, race) {
  if (input.drift && !kart.isDrifting && kart.speed > 34 && kart.h <= 0.05 && kart.spinTimer <= 0 && !kart.activeShortcut) {
    kart.vy = 6.9;
    if (kart.isPlayer) race?.sound?.playHop();
    if (steer !== 0) { kart.isDrifting = true; kart.driftDir = steer; kart.driftCharge = 0; kart.driftTier = 0; }
  } else if (input.drift && !kart.isDrifting && kart.h > 0.05 && steer !== 0 && kart.speed > 34) {
    kart.isDrifting = true; kart.driftDir = steer;
  }
  if (!kart.isDrifting) return;
  if (!input.drift || kart.speed < 28 || kart.spinTimer > 0) {
    if (kart.driftTier > 0) {
      const t = kart.driftTier;
      applyBoostImpulse(kart, [0, 0.8, 1.35, 1.95][t], [0, 1.18, 1.35, 1.56][t], {
        race, label: ['', 'MINI TURBO!', 'SUPER TURBO!', 'ULTRA APEX TURBO!'][t],
        sub: `+${[0, 14, 24, 36][t]}% OVERDRIVE`, color: ['', '#00f2ff', '#ffd24c', '#ff3dc8'][t], overdriveGain: [0, 14, 24, 36][t],
      });
    }
    kart.isDrifting = false; kart.driftDir = 0; kart.driftCharge = 0; kart.driftTier = 0;
    return;
  }
  kart.driftCharge += dt * (steer === kart.driftDir ? 1.42 : steer === 0 ? 0.92 : 0.45);
  const prev = kart.driftTier;
  kart.driftTier = kart.driftCharge >= 2.15 ? 3 : kart.driftCharge >= 1.18 ? 2 : kart.driftCharge >= 0.44 ? 1 : 0;
  if (kart.driftTier > prev && kart.isPlayer) race?.sound?.playDriftTier(kart.driftTier);
}

export function stepKartPhysics(kart, dt, input, race) {
  const track = race.track, len = track.totalLength, frame = sampleTrack(track, kart.s);
  kart.boostTimer = Math.max(0, kart.boostTimer - dt);
  kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
  kart.magnetTimer = Math.max(0, kart.magnetTimer - dt);
  kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
  kart.lastGateCooldown = Math.max(0, kart.lastGateCooldown - dt);
  if (kart.overdriveTimer > 0) { kart.overdriveTimer = Math.max(0, kart.overdriveTimer - dt); kart.overdrive = (kart.overdriveTimer / 4.5) * 100; }

  if (kart.spinTimer > 0) {
    kart.spinTimer = Math.max(0, kart.spinTimer - dt);
    kart.spinAngle = Math.min(Math.PI * 2, (1 - kart.spinTimer / (kart.spinDuration || SINGLE_SPIN_DURATION)) * Math.PI * 2);
  } else kart.spinAngle = 0;

  if (input.overdrive && kart.overdrive >= 100 && kart.overdriveTimer <= 0 && kart.spinTimer <= 0) {
    kart.overdriveTimer = 4.5; kart.shieldTimer = Math.max(kart.shieldTimer, 4.5);
    applyBoostImpulse(kart, 1.5, 1.48, { race, label: 'SOLAR OVERDRIVE!', sub: '+35% SPEED • PLASMA SHIELD', color: '#ffd24c' });
    if (kart.isPlayer) { race.sound?.playOverdrive(); race.events.push({ type: 'shake', strength: 0.42 }); }
  }

  if (kart.activeShortcut) {
    const sc = kart.activeShortcut, spd = Math.max(96, kart.speed * 1.12);
    kart.shortcutT += (spd * dt) / sc.shortcutLength; kart.wheelSpin += spd * dt * 0.85;
    kart.h = Math.sin(Math.min(1, kart.shortcutT) * Math.PI) * 1.8;
    if (kart.shortcutT >= 1) {
      kart.s = sc.exitS; kart.d = sc.exitLane; kart.h = 0; kart.totalProgress += sc.mainDelta;
      kart.activeShortcut = null; kart.shortcutT = 0;
      applyBoostImpulse(kart, 0.9, 1.32, { race, overdriveGain: 15 });
    }
    return;
  }

  const entered = evaluateShortcutEntry(track, kart);
  if (entered && kart.spinTimer <= 0) {
    kart.activeShortcut = entered; kart.shortcutT = 0.01; kart.isDrifting = false; kart.driftTier = 0;
    kart.boostTimer = Math.max(kart.boostTimer, 1.15); kart.boostPower = Math.max(kart.boostPower, 1.35);
    if (kart.isPlayer) { race.showBanner('SHORTCUT!', entered.name.toUpperCase(), '#ffd24c', 1.5); race.sound?.playShortcut(); }
    return;
  }

  const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  updateDriftPhysics(kart, input, steer, dt, race);
  if (kart.h > 0 || kart.vy !== 0) { kart.h += kart.vy * dt; kart.vy -= 28 * dt; if (kart.h <= 0) { kart.h = 0; kart.vy = 0; } }

  kart.slipstreamTarget = null; let slipBonus = 0;
  if (kart.speed > 42 && kart.spinTimer <= 0) {
    let best = 34;
    for (const o of race.karts) {
      if (o === kart || o.activeShortcut) continue;
      const ds = wrapDeltaS(kart.s, o.s, len);
      if (ds > 4.5 && ds < best && Math.abs(kart.d - o.d) < 3.8) { best = ds; kart.slipstreamTarget = o.index; }
    }
    if (kart.slipstreamTarget !== null) {
      kart.slipstreamAmount = Math.min(1, kart.slipstreamAmount + dt * 1.45); slipBonus = 7.8 * kart.slipstreamAmount;
      if (kart.overdriveTimer <= 0) kart.overdrive = Math.min(100, kart.overdrive + dt * 15);
    } else kart.slipstreamAmount = Math.max(0, kart.slipstreamAmount - dt * 2.2);
  } else kart.slipstreamAmount = 0;

  let maxSpd = kart.isPlayer ? 88.5 : 84.5 * kart.skill;
  if (!kart.isPlayer && race.mode !== 'timetrial') {
    const gap = race.player.totalProgress - kart.totalProgress;
    if (gap > 36) maxSpd += Math.min(10.5, (gap - 36) * 0.11);
    else if (gap < -48) maxSpd -= Math.min(8.5, (-gap - 48) * 0.09);
  }
  if (kart.overdriveTimer > 0) maxSpd *= 1.35;
  else if (kart.boostTimer > 0) maxSpd *= Math.max(1.2, kart.boostPower);
  if (kart.magnetTimer > 0) maxSpd += 15;
  maxSpd += slipBonus + computeRacingLineApexBonus(kart, frame);
  if (Math.abs(kart.d) > ROAD_HALF - 1.25 && kart.boostTimer <= 0 && kart.overdriveTimer <= 0) maxSpd *= 0.84;

  if (kart.spinTimer <= 0) {
    if (input.up) kart.speed = kart.speed < maxSpd ? Math.min(maxSpd, kart.speed + ((kart.boostTimer > 0 || kart.overdriveTimer > 0) ? 96 : 50) * dt) : Math.max(maxSpd, kart.speed - 30 * dt);
    else if (input.down) kart.speed = Math.max(-16, kart.speed - 66 * dt);
    else { kart.speed *= Math.pow(0.36, dt); if (Math.abs(kart.speed) < 0.3) kart.speed = 0; }
  }

  const sf = Math.min(1, Math.abs(kart.speed) / 36);
  const tLat = (kart.isDrifting ? (kart.driftDir * 0.88 + steer * 0.68) * 15.2 : steer * 16.8) * sf + (-frame.curvature * kart.speed * kart.speed * 0.045 + frame.bank * 14.5) * 0.3;
  kart.lateralVel += (tLat - kart.lateralVel) * Math.min(1, dt * 10);
  kart.d += kart.lateralVel * dt;
  const maxD = ROAD_HALF - 1.12;
  if (Math.abs(kart.d) > maxD) { kart.d = Math.sign(kart.d) * maxD; kart.lateralVel *= -0.35; kart.speed *= 0.97; }

  kart.steerAngle += (steer * 0.44 - kart.steerAngle) * Math.min(1, dt * 12);
  kart.visualYaw += ((kart.isDrifting ? kart.driftDir * 0.38 + steer * 0.14 : steer * 0.11) - kart.visualYaw) * Math.min(1, dt * 9.5);
  kart.bodyRoll += (((kart.isDrifting ? -kart.driftDir * 0.15 : -steer * 0.08) * sf) - kart.bodyRoll) * Math.min(1, dt * 10);
  kart.wheelSpin += kart.speed * dt * 0.85;

  const prevS = kart.s, ds = kart.speed * dt;
  kart.s = ((kart.s + ds) % len + len) % len;
  kart.totalProgress += ds;
  race.onKartProgress(kart, prevS);
}

export function resolveKartCollisions(race) {
  const len = race.track.totalLength, ks = race.karts;
  for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
    const a = ks[i], b = ks[j]; if (a.activeShortcut || b.activeShortcut) continue;
    const ds = wrapDeltaS(a.s, b.s, len), dd = b.d - a.d;
    if (Math.abs(ds) < 3.4 && Math.abs(dd) < 2.25) {
      const push = (2.25 - Math.abs(dd)) * 0.55, s = dd >= 0 ? 1 : -1;
      a.d -= s * push; b.d += s * push; a.lateralVel -= s * 4.2; b.lateralVel += s * 4.2;
      if (a.overdriveTimer > 0 && b.overdriveTimer <= 0) triggerSingleSpinHit(b, 'OVERDRIVE BUMP!', race);
      else if (b.overdriveTimer > 0 && a.overdriveTimer <= 0) triggerSingleSpinHit(a, 'OVERDRIVE BUMP!', race);
    }
  }
}
