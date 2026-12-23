// Solaris GP: Overdrive — 60fps Deterministic 3D Spline-Space Physics, AI & Item Engine
// Supports 8 Racers, Hop + 3-Tier Drift, Solar Slipstream & Overdrive, 6 Original Items,
// Grand Prix Cup / Single Race / Time Trial / Mirror Mode, and deterministic showcase states.

import { buildTrackData, ROAD_HALF, sampleTrack, TRACK_DEFS } from './tracks.js';

export const TOTAL_LAPS = 3;
export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

export const PLAYER_LIVERIES = [
  { id: 'solar', name: 'Solar Flare', primary: '#ff521b', secondary: '#ffd24c', accent: '#ffffff', helmet: '#ffbe0b', num: '01' },
  { id: 'cobalt', name: 'Hyper Cobalt', primary: '#0077ff', secondary: '#00f2ff', accent: '#ffffff', helmet: '#00f2ff', num: '01' },
  { id: 'emerald', name: 'Volt Apex', primary: '#00c975', secondary: '#c4ff3d', accent: '#0d1b2a', helmet: '#b5ff3b', num: '01' },
  { id: 'nebula', name: 'Nebula Rose', primary: '#ff2b8a', secondary: '#ffd166', accent: '#ffffff', helmet: '#ff70c8', num: '01' },
];

export const AI_ROSTER = [
  { id: 'valkyrie', name: 'VALKYRIE', primary: '#e6194b', secondary: '#ffffff', accent: '#ffd24c', helmet: '#ff477e', num: '02', skill: 0.99 },
  { id: 'cobalt', name: 'COBALT', primary: '#0066ff', secondary: '#00f2ff', accent: '#ffffff', helmet: '#38bdf8', num: '07', skill: 0.96 },
  { id: 'verdant', name: 'VERDANT', primary: '#10b981', secondary: '#d9f99d', accent: '#0f172a', helmet: '#34d399', num: '14', skill: 0.94 },
  { id: 'nova', name: 'NOVA', primary: '#8b5cf6', secondary: '#ff4fd8', accent: '#00f2ff', helmet: '#c084fc', num: '23', skill: 0.92 },
  { id: 'blaze', name: 'BLAZE', primary: '#f97316', secondary: '#fde047', accent: '#1e1b4b', helmet: '#fb923c', num: '44', skill: 0.90 },
  { id: 'zephyr', name: 'ZEPHYR', primary: '#06b6d4', secondary: '#f0f9ff', accent: '#ff3dc8', helmet: '#67e8f9', num: '77', skill: 0.88 },
  { id: 'onyx', name: 'ONYX', primary: '#334155', secondary: '#fbbf24', accent: '#ef4444', helmet: '#f59e0b', num: '88', skill: 0.86 },
];

export const ITEMS = {
  SOLAR_SURGE: { id: 'SOLAR_SURGE', name: 'SOLAR SURGE', short: 'SURGE', color: '#ffaa00', desc: 'Blazing Turbo' },
  PULSE_ORB: { id: 'PULSE_ORB', name: 'PULSE ORB', short: 'ORB', color: '#00f2ff', desc: 'Homing Plasma' },
  CRYO_MINE: { id: 'CRYO_MINE', name: 'CRYO MINE', short: 'CRYO', color: '#7dd3fc', desc: 'Ice Hazard' },
  AEGIS_DOME: { id: 'AEGIS_DOME', name: 'AEGIS DOME', short: 'AEGIS', color: '#34d399', desc: 'Hex Shield' },
  SLIP_MAGNET: { id: 'SLIP_MAGNET', name: 'SLIP MAGNET', short: 'MAGNET', color: '#ff3dc8', desc: 'Draft Pull' },
  EMP_RING: { id: 'EMP_RING', name: 'EMP RING', short: 'EMP', color: '#a855f7', desc: 'Shockwave' },
};

const ITEM_KEYS = Object.keys(ITEMS);

function createRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--:--.--';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function ordinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function wrapDeltaS(fromS, toS, len) {
  let diff = (toS - fromS) % len;
  if (diff < -len * 0.5) diff += len;
  if (diff > len * 0.5) diff -= len;
  return diff;
}

export class RaceEngine {
  constructor(soundEngine = null) {
    this.sound = soundEngine;
    this.mode = 'cup'; // 'cup' | 'single' | 'timetrial'
    this.mirror = false;
    this.trackId = 0;
    this.liveryIndex = 0;
    this.phase = 'title'; // 'title' | 'countdown' | 'racing' | 'paused' | 'finished'
    this.seed = 1;
    this.rng = createRng(1);

    this.track = buildTrackData(0, false);
    this.karts = [];
    this.orbs = [];
    this.mines = [];
    this.empRings = [];
    this.events = []; // Transient events consumed by renderer3d (sparks, confetti, camera shake)
    this.banner = { text: '', sub: '', color: '#ffd24c', timer: 0 };

    this.countdownTimer = 3.2;
    this.lastCountInt = 4;
    this.raceTime = 0;
    this.elapsedAnim = 0;
    this.cupStandings = {};
    this.cupRaceIndex = 0;
    this.isShowcase = false;
    this.showcaseType = null;

    this.setupRace(0, { phase: 'title' });
  }

  setMode(mode) {
    this.mode = mode;
  }

  setMirror(mirror) {
    this.mirror = !!mirror;
    this.setupRace(this.trackId, { phase: this.phase === 'title' ? 'title' : 'countdown' });
  }

  setLivery(idx) {
    this.liveryIndex = idx % PLAYER_LIVERIES.length;
    if (this.karts[0]) {
      const liv = PLAYER_LIVERIES[this.liveryIndex];
      Object.assign(this.karts[0], {
        primary: liv.primary,
        secondary: liv.secondary,
        accent: liv.accent,
        helmet: liv.helmet,
        num: liv.num,
      });
    }
  }

  resetCup() {
    this.cupStandings = {};
    this.cupStandings['SOLARIS'] = 0;
    for (const r of AI_ROSTER) this.cupStandings[r.name] = 0;
    this.cupRaceIndex = 0;
  }

  setupRace(trackId, { phase = 'countdown', seed = 1, keepCup = false } = {}) {
    this.trackId = trackId % TRACK_DEFS.length;
    this.seed = seed;
    this.rng = createRng(seed * 997 + this.trackId * 31);
    this.track = buildTrackData(this.trackId, this.mirror);
    this.phase = phase;
    this.countdownTimer = 3.2;
    this.lastCountInt = 4;
    this.raceTime = 0;
    this.orbs = [];
    this.mines = [];
    this.empRings = [];
    this.events = [];
    this.banner = { text: '', sub: '', color: '#ffd24c', timer: 0 };
    this.isShowcase = false;
    this.showcaseType = null;

    if (!keepCup && this.mode === 'cup' && Object.keys(this.cupStandings).length === 0) {
      this.resetCup();
    }

    // Reset item crates
    for (const c of this.track.itemCrates) c.respawnTimer = 0;

    const liv = PLAYER_LIVERIES[this.liveryIndex];
    const racers = this.mode === 'timetrial'
      ? [{ ...liv, id: 'player', name: 'SOLARIS', isPlayer: true, skill: 1.0 }]
      : [
          { ...liv, id: 'player', name: 'SOLARIS', isPlayer: true, skill: 1.0 },
          ...AI_ROSTER.map((r) => ({ ...r, isPlayer: false })),
        ];

    // Grid arrangement: 2 columns x 4 rows just behind s = 0
    // Player starts P6 (row 3 right) in full race for exciting overtakes
    const len = this.track.totalLength;
    this.karts = racers.map((r, idx) => {
      const gridSlot = r.isPlayer
        ? (this.mode === 'timetrial' ? 0 : 5)
        : (idx <= 5 ? idx - 1 : idx);
      const row = Math.floor(gridSlot / 2);
      const col = gridSlot % 2;
      const startS = ((len - 10 - row * 7.2) % len + len) % len;
      const startD = (col === 0 ? -3.3 : 3.3) * (this.mirror ? -1 : 1);

      return {
        index: idx,
        id: r.id,
        name: r.name,
        isPlayer: r.isPlayer,
        primary: r.primary,
        secondary: r.secondary,
        accent: r.accent,
        helmet: r.helmet,
        num: r.num,
        skill: r.skill,

        // Spline coordinates & dynamics
        s: startS,
        d: startD,
        h: 0,
        vy: 0,
        speed: 0,
        lateralVel: 0,
        steerAngle: 0,
        visualYaw: 0,
        bodyRoll: 0,
        wheelSpin: 0,

        // Drift & Boost mechanics
        isDrifting: false,
        driftDir: 0,
        driftCharge: 0,
        driftTier: 0, // 0, 1 (cyan), 2 (gold), 3 (magenta)
        boostTimer: 0,
        boostPower: 0,

        // Signature Solar Slipstream & Overdrive
        overdrive: this.mode === 'timetrial' ? 50 : 0, // 0..100
        overdriveTimer: 0,
        slipstreamTarget: null, // kart index if actively drafting
        slipstreamAmount: 0,

        // Items & Combat status
        heldItem: this.mode === 'timetrial' && r.isPlayer ? 'SOLAR_SURGE' : null,
        itemCharges: this.mode === 'timetrial' && r.isPlayer ? 3 : 1,
        shieldTimer: 0,
        magnetTimer: 0,
        magnetTarget: null,
        spinTimer: 0,
        spinAngle: 0,
        invulnTimer: 0,
        lastGateId: -1,
        lastGateCooldown: 0,

        // Progress & Timing
        lap: 1,
        totalProgress: -10 - row * 7.2,
        position: gridSlot + 1,
        finished: false,
        finishTime: null,
        lapStartTime: 0,
        bestLap: Infinity,

        // AI steering memory
        aiTargetD: startD,
        aiLaneTimer: 0.8 + this.rng() * 1.4,
        aiItemTimer: 1.5 + this.rng() * 2.5,
      };
    });

    this.updateStandings();
  }

  get player() {
    return this.karts[0];
  }

  showBanner(text, sub = '', color = '#ffd24c', duration = 1.6) {
    this.banner = { text, sub, color, timer: duration };
  }

  step(dt, input) {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.elapsedAnim += clampedDt;

    if (this.phase === 'title' || this.phase === 'paused') {
      if (this.sound) this.sound.updateContinuous(0, false, 0, false, false, false);
      return;
    }

    if (this.banner.timer > 0) {
      this.banner.timer = Math.max(0, this.banner.timer - clampedDt);
    }

    // Countdown phase
    if (this.phase === 'countdown') {
      this.countdownTimer -= clampedDt;
      const cInt = Math.ceil(this.countdownTimer);
      if (cInt < this.lastCountInt && cInt >= 1 && cInt <= 3) {
        this.lastCountInt = cInt;
        this.showBanner(String(cInt), 'GET READY', cInt === 1 ? '#ffd24c' : '#ff4d6d', 0.85);
        if (this.sound) this.sound.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.showBanner('GO!', 'SOLARIS GP', '#34d399', 1.1);
        if (this.sound) this.sound.playCountdown(true);
        // Rocket start bonus if player holds throttle right as GO hits!
        if (input && input.up) {
          this.player.boostTimer = 0.85;
          this.player.boostPower = 1.2;
          this.player.overdrive = Math.min(100, this.player.overdrive + 18);
          this.showBanner('SOLAR START!', '+18% OVERDRIVE', '#ffd24c', 1.25);
          if (this.sound) this.sound.playBoost(1.2);
        }
      }
      if (this.sound) this.sound.updateContinuous(input && input.up ? 0.25 : 0.08, false, 0, false, true, false);
      return;
    }

    if (this.phase === 'racing' || this.phase === 'finished') {
      if (this.phase === 'racing') {
        this.raceTime += clampedDt;
      }

      // Respawn item crates
      for (const crate of this.track.itemCrates) {
        if (crate.respawnTimer > 0) {
          crate.respawnTimer = Math.max(0, crate.respawnTimer - clampedDt);
        }
      }

      // Update each kart
      for (const kart of this.karts) {
        if (kart.isPlayer && this.phase === 'racing') {
          this.updateKart(kart, clampedDt, input);
        } else {
          const aiInput = this.computeAiInput(kart, clampedDt);
          this.updateKart(kart, clampedDt, aiInput);
        }
      }

      // Kart-to-kart collisions & bumps
      this.resolveKartCollisions();

      // Update projectiles, hazards, and EMP rings
      this.updateOrbs(clampedDt);
      this.updateMines(clampedDt);
      this.updateEmpRings(clampedDt);

      // Update race positions
      this.updateStandings();

      // Continuous sound update
      const p = this.player;
      if (this.sound) {
        const speedRatio = Math.min(1.25, p.speed / 92);
        this.sound.updateContinuous(
          speedRatio,
          p.isDrifting,
          p.driftTier,
          p.boostTimer > 0 || p.overdriveTimer > 0,
          this.phase === 'racing',
          p.overdriveTimer > 0
        );
      }
    }
  }

  computeAiInput(kart, dt) {
    const len = this.track.totalLength;
    const lookFrame = sampleTrack(this.track, kart.s + 26);
    const farFrame = sampleTrack(this.track, kart.s + 52);

    kart.aiLaneTimer -= dt;
    if (kart.aiLaneTimer <= 0) {
      kart.aiLaneTimer = 1.2 + this.rng() * 2.0;
      // Aim for apex or slight overtaking lane
      const apexBias = -Math.sign(farFrame.curvature) * 3.6;
      kart.aiTargetD = Math.max(-ROAD_HALF + 2.5, Math.min(ROAD_HALF - 2.5, apexBias + (this.rng() - 0.5) * 4.5));
    }

    // Steer toward boost pads if nearby
    for (const pad of this.track.boostPads) {
      const ds = wrapDeltaS(kart.s, pad.s, len);
      if (ds > 4 && ds < 34) {
        kart.aiTargetD = pad.d;
        break;
      }
    }

    // Avoid active cryo mines
    for (const mine of this.mines) {
      const ds = wrapDeltaS(kart.s, mine.s, len);
      if (ds > 2 && ds < 28 && Math.abs(kart.d - mine.d) < 3.4) {
        kart.aiTargetD = mine.d > 0 ? -4.5 : 4.5;
      }
    }

    const diffD = kart.aiTargetD - kart.d;
    const left = diffD < -0.65;
    const right = diffD > 0.65;

    // Smart drift on sharper curves
    const sharpCurve = Math.abs(lookFrame.curvature) > 0.0085;
    const drift = sharpCurve && kart.speed > 55 && Math.abs(diffD) > 0.3;

    // Trigger item or Overdrive periodically
    let useItem = false;
    let triggerOverdrive = false;
    if (kart.heldItem && !kart.finished) {
      kart.aiItemTimer -= dt;
      if (kart.aiItemTimer <= 0) {
        useItem = true;
        kart.aiItemTimer = 2.0 + this.rng() * 3.0;
      }
    }
    if (kart.overdrive >= 100 && !kart.finished && this.rng() < dt * 0.7) {
      triggerOverdrive = true;
    }

    return {
      up: true,
      down: false,
      left,
      right,
      drift,
      useItem,
      overdrive: triggerOverdrive,
    };
  }

  updateKart(kart, dt, input) {
    const len = this.track.totalLength;
    const frame = sampleTrack(this.track, kart.s);

    // Cooldowns & active timers
    if (kart.boostTimer > 0) kart.boostTimer = Math.max(0, kart.boostTimer - dt);
    if (kart.shieldTimer > 0) kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
    if (kart.magnetTimer > 0) kart.magnetTimer = Math.max(0, kart.magnetTimer - dt);
    if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
    if (kart.lastGateCooldown > 0) kart.lastGateCooldown = Math.max(0, kart.lastGateCooldown - dt);

    if (kart.overdriveTimer > 0) {
      kart.overdriveTimer = Math.max(0, kart.overdriveTimer - dt);
      kart.overdrive = (kart.overdriveTimer / 4.5) * 100;
    }

    // Spinout handling
    if (kart.spinTimer > 0) {
      kart.spinTimer = Math.max(0, kart.spinTimer - dt);
      kart.spinAngle += dt * 13.5;
      kart.speed *= Math.pow(0.28, dt);
      kart.isDrifting = false;
      kart.driftCharge = 0;
      kart.driftTier = 0;
    } else {
      kart.spinAngle = 0;
    }

    // Activate Overdrive if full
    if (input.overdrive && kart.overdrive >= 100 && kart.overdriveTimer <= 0 && kart.spinTimer <= 0) {
      kart.overdriveTimer = 4.5;
      kart.shieldTimer = Math.max(kart.shieldTimer, 4.5);
      kart.boostTimer = Math.max(kart.boostTimer, 1.4);
      kart.boostPower = 1.45;
      if (kart.isPlayer) {
        this.showBanner('SOLAR OVERDRIVE!', '+35% SPEED • PLASMA SHIELD', '#ffd24c', 1.8);
        if (this.sound) this.sound.playOverdrive();
        this.events.push({ type: 'shake', strength: 0.45 });
      }
    }

    // Use held item
    if (input.useItem && kart.heldItem && kart.spinTimer <= 0) {
      this.activateItem(kart);
    }

    // Steering input
    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    // Hop & 3-tier Drift initiation/release
    if (input.drift && !kart.isDrifting && kart.speed > 34 && kart.h <= 0.05 && kart.spinTimer <= 0) {
      kart.vy = 6.8; // Crisp arcade hop
      if (kart.isPlayer && this.sound) this.sound.playHop();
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

    if (kart.isDrifting) {
      if (!input.drift || kart.speed < 28 || kart.spinTimer > 0) {
        // Release drift → unleash mini-turbo!
        if (kart.driftTier > 0) {
          const durations = [0, 0.75, 1.25, 1.85];
          const powers = [0, 1.15, 1.32, 1.52];
          const odBonus = [0, 12, 22, 35];
          kart.boostTimer = Math.max(kart.boostTimer, durations[kart.driftTier]);
          kart.boostPower = Math.max(kart.boostPower, powers[kart.driftTier]);
          if (kart.overdriveTimer <= 0) {
            kart.overdrive = Math.min(100, kart.overdrive + odBonus[kart.driftTier]);
          }
          if (kart.isPlayer) {
            const labels = ['', 'MINI TURBO!', 'SUPER TURBO!', 'ULTRA SOLAR TURBO!'];
            const cols = ['', '#00f2ff', '#ffd24c', '#ff3dc8'];
            this.showBanner(labels[kart.driftTier], `+${odBonus[kart.driftTier]}% OVERDRIVE`, cols[kart.driftTier], 1.0);
            if (this.sound) this.sound.playBoost(kart.driftTier * 0.55);
          }
        }
        kart.isDrifting = false;
        kart.driftDir = 0;
        kart.driftCharge = 0;
        kart.driftTier = 0;
      } else {
        // Build drift charge faster when steering into the drift
        const rate = steerInput === kart.driftDir ? 1.35 : (steerInput === 0 ? 0.9 : 0.45);
        kart.driftCharge += dt * rate;
        const prevTier = kart.driftTier;
        if (kart.driftCharge >= 2.25) kart.driftTier = 3;
        else if (kart.driftCharge >= 1.25) kart.driftTier = 2;
        else if (kart.driftCharge >= 0.48) kart.driftTier = 1;
        if (kart.driftTier > prevTier && kart.isPlayer && this.sound) {
          this.sound.playDriftTier(kart.driftTier);
        }
      }
    }

    // Vertical hop physics
    if (kart.h > 0 || kart.vy !== 0) {
      kart.h += kart.vy * dt;
      kart.vy -= 28.0 * dt;
      if (kart.h <= 0) {
        kart.h = 0;
        kart.vy = 0;
      }
    }

    // Solar Slipstream (drafting behind any rival within 34m ahead)
    kart.slipstreamTarget = null;
    let slipBonus = 0;
    if (kart.speed > 42 && kart.spinTimer <= 0) {
      let bestDist = 34;
      for (const other of this.karts) {
        if (other === kart) continue;
        const ds = wrapDeltaS(kart.s, other.s, len);
        if (ds > 4.5 && ds < bestDist && Math.abs(kart.d - other.d) < 3.6) {
          bestDist = ds;
          kart.slipstreamTarget = other.index;
        }
      }
      if (kart.slipstreamTarget !== null) {
        kart.slipstreamAmount = Math.min(1, kart.slipstreamAmount + dt * 1.4);
        slipBonus = 7.5 * kart.slipstreamAmount;
        if (kart.overdriveTimer <= 0) {
          kart.overdrive = Math.min(100, kart.overdrive + dt * 14.5);
        }
      } else {
        kart.slipstreamAmount = Math.max(0, kart.slipstreamAmount - dt * 2.2);
      }
    } else {
      kart.slipstreamAmount = 0;
    }

    // Top speed calculation (including rubber-banding for close AI racing!)
    let maxSpeed = kart.isPlayer ? 88.0 : 84.5 * kart.skill;
    if (!kart.isPlayer && this.mode !== 'timetrial') {
      const gapToPlayer = this.player.totalProgress - kart.totalProgress;
      if (gapToPlayer > 35) maxSpeed += Math.min(11.0, (gapToPlayer - 35) * 0.12);
      else if (gapToPlayer < -45) maxSpeed -= Math.min(8.5, (-gapToPlayer - 45) * 0.09);
    }

    if (kart.overdriveTimer > 0) maxSpeed *= 1.34;
    else if (kart.boostTimer > 0) maxSpeed *= Math.max(1.18, kart.boostPower * 0.98);
    if (kart.magnetTimer > 0) maxSpeed += 14.0;
    maxSpeed += slipBonus;

    // Gentle shoulder drag near guardrails
    const offRoad = Math.abs(kart.d) > ROAD_HALF - 1.3;
    if (offRoad && kart.boostTimer <= 0 && kart.overdriveTimer <= 0) {
      maxSpeed *= 0.84;
    }

    // Longitudinal acceleration
    if (kart.spinTimer <= 0) {
      if (input.up) {
        const accel = (kart.boostTimer > 0 || kart.overdriveTimer > 0) ? 92.0 : 48.0;
        if (kart.speed < maxSpeed) {
          kart.speed = Math.min(maxSpeed, kart.speed + accel * dt);
        } else {
          kart.speed = Math.max(maxSpeed, kart.speed - 32.0 * dt);
        }
      } else if (input.down) {
        kart.speed = Math.max(-16, kart.speed - 64.0 * dt);
      } else {
        kart.speed *= Math.pow(0.36, dt);
        if (Math.abs(kart.speed) < 0.3) kart.speed = 0;
      }
    }

    // Lateral steering + centrifugal curve force
    const speedFactor = Math.min(1, Math.abs(kart.speed) / 36);
    let targetLatVel = 0;
    if (kart.isDrifting) {
      const driftSteer = kart.driftDir * 0.85 + steerInput * 0.65;
      targetLatVel = driftSteer * 14.8 * speedFactor;
    } else {
      targetLatVel = steerInput * 16.5 * speedFactor;
    }

    // Centrifugal outward pull on turns (reduced by track banking!)
    const centrifugal = -frame.curvature * kart.speed * kart.speed * 0.048;
    const bankAssist = frame.bank * 14.0;
    targetLatVel += (centrifugal + bankAssist) * 0.32;

    kart.lateralVel += (targetLatVel - kart.lateralVel) * Math.min(1, dt * 9.5);
    kart.d += kart.lateralVel * dt;

    // Guardrail containment
    const maxD = ROAD_HALF - 1.15;
    if (kart.d > maxD) {
      kart.d = maxD;
      kart.lateralVel = Math.min(0, kart.lateralVel * -0.35);
      kart.speed *= 0.97;
    } else if (kart.d < -maxD) {
      kart.d = -maxD;
      kart.lateralVel = Math.max(0, kart.lateralVel * -0.35);
      kart.speed *= 0.97;
    }

    // Visual steering, drift yaw, and body roll
    const targetSteer = steerInput * 0.42;
    kart.steerAngle += (targetSteer - kart.steerAngle) * Math.min(1, dt * 12);

    const targetYaw = kart.isDrifting
      ? kart.driftDir * 0.34 + steerInput * 0.14
      : steerInput * 0.12;
    kart.visualYaw += (targetYaw - kart.visualYaw) * Math.min(1, dt * 9.5);

    const targetRoll = (kart.isDrifting ? -kart.driftDir * 0.14 : -steerInput * 0.08) * speedFactor;
    kart.bodyRoll += (targetRoll - kart.bodyRoll) * Math.min(1, dt * 10);
    kart.wheelSpin += kart.speed * dt * 0.85;

    // Advance spline progress & detect lap crossings
    const prevS = kart.s;
    const ds = kart.speed * dt;
    kart.s = ((kart.s + ds) % len + len) % len;
    kart.totalProgress += ds;

    // Lap line check (crossing from near totalLength -> near 0)
    if (prevS > len * 0.82 && kart.s < len * 0.18 && kart.totalProgress > len * 0.5) {
      const completedLap = kart.lap;
      const lapDuration = this.raceTime - kart.lapStartTime;
      if (completedLap >= 1 && lapDuration > 5) {
        if (lapDuration < kart.bestLap) kart.bestLap = lapDuration;
      }
      kart.lapStartTime = this.raceTime;
      kart.lap += 1;

      if (kart.lap > TOTAL_LAPS && !kart.finished) {
        kart.finished = true;
        kart.finishTime = this.raceTime;
        if (kart.isPlayer) {
          this.onPlayerFinish();
        }
      } else if (kart.isPlayer) {
        const finalLap = kart.lap === TOTAL_LAPS;
        this.showBanner(
          finalLap ? 'FINAL LAP!' : `LAP ${kart.lap} / ${TOTAL_LAPS}`,
          finalLap ? 'PUSH TO OVERDRIVE!' : `BEST ${formatTime(kart.bestLap)}`,
          finalLap ? '#ff3dc8' : '#00f2ff',
          1.7
        );
        if (this.sound) this.sound.playLap(finalLap);
      }
    }

    // Track features: Boost Pads, Solar Apex Gates, Item Crates
    this.checkTrackTriggers(kart, prevS, len);
  }

  checkTrackTriggers(kart, prevS, len) {
    // 1. Boost pads
    for (const pad of this.track.boostPads) {
      const ds = Math.abs(wrapDeltaS(kart.s, pad.s, len));
      if (ds < pad.length * 0.52 && Math.abs(kart.d - pad.d) < pad.width * 0.65) {
        if (kart.boostTimer < 0.7) {
          kart.boostTimer = 1.05;
          kart.boostPower = 1.38;
          if (kart.overdriveTimer <= 0) {
            kart.overdrive = Math.min(100, kart.overdrive + 14);
          }
          if (kart.isPlayer && this.sound) this.sound.playBoost(1.0);
        }
      }
    }

    // 2. Solar Apex Gates (signature Overdrive chargers!)
    for (const gate of this.track.apexGates) {
      const ds = Math.abs(wrapDeltaS(kart.s, gate.s, len));
      if (ds < 3.2 && (kart.lastGateId !== gate.id || kart.lastGateCooldown <= 0)) {
        kart.lastGateId = gate.id;
        kart.lastGateCooldown = 4.0;
        kart.boostTimer = Math.max(kart.boostTimer, 0.72);
        kart.boostPower = Math.max(kart.boostPower, 1.25);
        if (kart.overdriveTimer <= 0) {
          kart.overdrive = Math.min(100, kart.overdrive + 28);
        }
        if (kart.isPlayer) {
          this.showBanner(
            kart.overdrive >= 100 ? 'OVERDRIVE READY!' : 'APEX GATE!',
            kart.overdrive >= 100 ? 'PRESS [F] FOR SOLAR OVERDRIVE' : '+28% SOLAR CORE',
            '#ffd24c',
            1.25
          );
          if (this.sound) this.sound.playApexGate();
        }
      }
    }

    // 3. Holographic Item Crates
    for (const crate of this.track.itemCrates) {
      if (crate.respawnTimer > 0) continue;
      const ds = Math.abs(wrapDeltaS(kart.s, crate.s, len));
      if (ds < 2.6 && Math.abs(kart.d - crate.d) < 2.1) {
        crate.respawnTimer = 4.5;
        if (!kart.heldItem) {
          kart.heldItem = this.rollItem(kart.position);
          kart.itemCharges = 1;
          if (kart.isPlayer) {
            const info = ITEMS[kart.heldItem];
            this.showBanner(info.name, info.desc.toUpperCase(), info.color, 1.2);
            if (this.sound) this.sound.playItemPickup();
          }
        }
      }
    }
  }

  rollItem(position) {
    const r = this.rng();
    if (position <= 2) {
      if (r < 0.34) return 'AEGIS_DOME';
      if (r < 0.66) return 'CRYO_MINE';
      if (r < 0.86) return 'SOLAR_SURGE';
      return 'EMP_RING';
    }
    if (position >= 6) {
      if (r < 0.34) return 'SOLAR_SURGE';
      if (r < 0.64) return 'SLIP_MAGNET';
      if (r < 0.85) return 'PULSE_ORB';
      return 'EMP_RING';
    }
    return ITEM_KEYS[Math.floor(r * ITEM_KEYS.length) % ITEM_KEYS.length];
  }

  activateItem(kart) {
    const itemId = kart.heldItem;
    if (!itemId) return;

    kart.itemCharges -= 1;
    if (kart.itemCharges <= 0) {
      kart.heldItem = null;
      kart.itemCharges = 1;
    }

    const len = this.track.totalLength;

    if (itemId === 'SOLAR_SURGE') {
      kart.boostTimer = 1.65;
      kart.boostPower = 1.48;
      if (kart.overdriveTimer <= 0) kart.overdrive = Math.min(100, kart.overdrive + 16);
      if (kart.isPlayer && this.sound) this.sound.playBoost(1.4);
    } else if (itemId === 'AEGIS_DOME') {
      kart.shieldTimer = 6.5;
      if (kart.isPlayer && this.sound) this.sound.playShield();
    } else if (itemId === 'CRYO_MINE') {
      this.mines.push({
        id: Math.random(),
        ownerIndex: kart.index,
        s: ((kart.s - 4.2) % len + len) % len,
        d: kart.d,
        life: 24.0,
      });
      if (kart.isPlayer && this.sound) this.sound.playHop();
    } else if (itemId === 'PULSE_ORB') {
      // Target nearest rival ahead
      let targetIdx = null;
      let bestDist = Infinity;
      for (const other of this.karts) {
        if (other === kart || other.finished) continue;
        const ds = wrapDeltaS(kart.s, other.s, len);
        if (ds > 2 && ds < bestDist) {
          bestDist = ds;
          targetIdx = other.index;
        }
      }
      this.orbs.push({
        id: Math.random(),
        ownerIndex: kart.index,
        targetIndex: targetIdx,
        s: (kart.s + 4.0) % len,
        d: kart.d,
        speed: Math.max(122, kart.speed + 42),
        life: 6.5,
      });
      if (kart.isPlayer && this.sound) this.sound.playOrbLaunch();
    } else if (itemId === 'SLIP_MAGNET') {
      kart.magnetTimer = 2.6;
      kart.boostTimer = Math.max(kart.boostTimer, 1.3);
      kart.boostPower = Math.max(kart.boostPower, 1.34);
      let targetIdx = null;
      let bestDist = 90;
      for (const other of this.karts) {
        if (other === kart) continue;
        const ds = wrapDeltaS(kart.s, other.s, len);
        if (ds > 3 && ds < bestDist) {
          bestDist = ds;
          targetIdx = other.index;
        }
      }
      kart.magnetTarget = targetIdx;
      if (kart.isPlayer && this.sound) this.sound.playShield();
    } else if (itemId === 'EMP_RING') {
      this.empRings.push({
        id: Math.random(),
        ownerIndex: kart.index,
        s: kart.s,
        d: kart.d,
        radius: 1.5,
        maxRadius: 24.0,
        life: 0.75,
        hitSet: new Set(),
      });
      if (kart.isPlayer) {
        if (this.sound) this.sound.playEmp();
        this.events.push({ type: 'shake', strength: 0.35 });
      }
    }
  }

  hitKart(kart, reason) {
    if (kart.invulnTimer > 0) return;
    if (kart.shieldTimer > 0 || kart.overdriveTimer > 0) {
      // Shield absorbs hit!
      if (kart.overdriveTimer <= 0) kart.shieldTimer = 0;
      kart.invulnTimer = 0.9;
      if (kart.isPlayer) {
        this.showBanner('AEGIS DEFLECT!', 'ATTACK BLOCKED', '#34d399', 1.1);
        if (this.sound) this.sound.playShield();
      }
      return;
    }
    kart.spinTimer = 1.05;
    kart.invulnTimer = 1.5;
    kart.speed *= 0.42;
    if (kart.isPlayer) {
      this.showBanner(reason || 'HIT!', 'RECOVERING...', '#ff4d6d', 1.1);
      if (this.sound) this.sound.playSpinout();
      this.events.push({ type: 'shake', strength: 0.5 });
    }
  }

  resolveKartCollisions() {
    const len = this.track.totalLength;
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i];
        const b = this.karts[j];
        const ds = wrapDeltaS(a.s, b.s, len);
        const dd = b.d - a.d;
        if (Math.abs(ds) < 3.4 && Math.abs(dd) < 2.25) {
          const push = (2.25 - Math.abs(dd)) * 0.55;
          const sign = dd >= 0 ? 1 : -1;
          a.d -= sign * push;
          b.d += sign * push;
          a.lateralVel -= sign * 4.2;
          b.lateralVel += sign * 4.2;

          // Overdrive ramming knocks rivals aside
          if (a.overdriveTimer > 0 && b.overdriveTimer <= 0) {
            this.hitKart(b, 'OVERDRIVE BUMP!');
          } else if (b.overdriveTimer > 0 && a.overdriveTimer <= 0) {
            this.hitKart(a, 'OVERDRIVE BUMP!');
          }
        }
      }
    }
  }

  updateOrbs(dt) {
    const len = this.track.totalLength;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.life -= dt;
      orb.s = (orb.s + orb.speed * dt) % len;

      // Homing steering toward target kart
      if (orb.targetIndex !== null && this.karts[orb.targetIndex]) {
        const target = this.karts[orb.targetIndex];
        orb.d += (target.d - orb.d) * Math.min(1, dt * 6.5);
      }

      let hit = false;
      for (const kart of this.karts) {
        if (kart.index === orb.ownerIndex) continue;
        const ds = Math.abs(wrapDeltaS(orb.s, kart.s, len));
        if (ds < 2.8 && Math.abs(orb.d - kart.d) < 2.4) {
          this.hitKart(kart, 'PULSE ORB HIT!');
          hit = true;
          break;
        }
      }
      if (hit || orb.life <= 0) this.orbs.splice(i, 1);
    }
  }

  updateMines(dt) {
    const len = this.track.totalLength;
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.life -= dt;
      let hit = false;
      for (const kart of this.karts) {
        const ds = Math.abs(wrapDeltaS(m.s, kart.s, len));
        if (ds < 2.4 && Math.abs(m.d - kart.d) < 2.2) {
          this.hitKart(kart, 'CRYO MINE!');
          hit = true;
          break;
        }
      }
      if (hit || m.life <= 0) this.mines.splice(i, 1);
    }
  }

  updateEmpRings(dt) {
    const len = this.track.totalLength;
    for (let i = this.empRings.length - 1; i >= 0; i--) {
      const ring = this.empRings[i];
      ring.life -= dt;
      ring.radius += dt * 34.0;
      const owner = this.karts[ring.ownerIndex];
      if (owner) {
        ring.s = owner.s;
        ring.d = owner.d;
      }
      for (const kart of this.karts) {
        if (kart.index === ring.ownerIndex || ring.hitSet.has(kart.index)) continue;
        const ds = wrapDeltaS(ring.s, kart.s, len);
        const dd = kart.d - ring.d;
        const dist = Math.hypot(ds, dd);
        if (dist <= ring.radius) {
          ring.hitSet.add(kart.index);
          this.hitKart(kart, 'EMP SHOCKWAVE!');
        }
      }
      if (ring.life <= 0) this.empRings.splice(i, 1);
    }
  }

  updateStandings() {
    const sorted = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    sorted.forEach((k, idx) => {
      k.position = idx + 1;
    });
  }

  onPlayerFinish() {
    this.phase = 'finished';
    const len = this.track.totalLength;
    const totalTarget = len * TOTAL_LAPS;

    // Estimate clean finish times for remaining AI karts
    for (const k of this.karts) {
      if (!k.finished) {
        const rem = Math.max(4, totalTarget - k.totalProgress);
        const estSpeed = Math.max(66, k.speed || 76);
        k.finishTime = this.raceTime + rem / estSpeed;
        k.finished = true;
        if (!Number.isFinite(k.bestLap)) {
          k.bestLap = (k.finishTime / TOTAL_LAPS) * (0.94 + this.rng() * 0.04);
        }
      }
    }
    this.updateStandings();

    // Award Championship Cup points
    if (this.mode === 'cup') {
      for (const k of this.karts) {
        const pts = CUP_POINTS[k.position - 1] || 1;
        this.cupStandings[k.name] = (this.cupStandings[k.name] || 0) + pts;
      }
    }

    if (this.sound) this.sound.playVictory();
    this.events.push({ type: 'confetti' });
  }

  getStandings() {
    return [...this.karts].sort((a, b) => a.position - b.position);
  }

  // Deterministic high-impact 3D showcase state configurator for ?shot=grid|drift|items|finish
  applyShowcaseState(shotName, seed = 1) {
    this.isShowcase = true;
    this.showcaseType = shotName;
    this.mode = 'cup';
    this.mirror = false;

    if (shotName === 'grid') {
      // Sunset Marina Viaduct — All 8 3D karts on the starting grid facing the SOLARIS GP gantry
      this.setupRace(0, { phase: 'countdown', seed });
      this.countdownTimer = 1.6;
      this.raceTime = 0;
      const len = this.track.totalLength;
      // Place player P6 with 5 rivals visibly arrayed ahead under the gantry!
      const gridSlots = [
        { kIdx: 1, sOff: -7.5, d: -3.2 },
        { kIdx: 2, sOff: -10.5, d: 3.2 },
        { kIdx: 3, sOff: -14.8, d: -3.2 },
        { kIdx: 4, sOff: -17.8, d: 3.2 },
        { kIdx: 5, sOff: -22.0, d: -3.2 },
        { kIdx: 0, sOff: -25.2, d: 1.8 }, // Player centered-right for heroic framing
        { kIdx: 6, sOff: -33.5, d: -3.4 },
        { kIdx: 7, sOff: -36.8, d: 3.4 },
      ];
      for (const slot of gridSlots) {
        const k = this.karts[slot.kIdx];
        k.s = ((len + slot.sOff) % len + len) % len;
        k.d = slot.d;
        k.speed = 0;
        k.totalProgress = slot.sOff;
      }
      this.player.overdrive = 25;
      this.banner = { text: '', sub: '', color: '#ffd24c', timer: 0 };
      this.updateStandings();
    } else if (shotName === 'drift') {
      // Neon Rain Expressway — Intense midnight battle for 1ST / 8 around glowing neon-arched banked curve!
      this.setupRace(1, { phase: 'racing', seed });
      const len = this.track.totalLength;
      const baseS = len * 0.21;
      this.raceTime = 54.82;
      this.elapsedAnim = 12.4;

      const placements = [
        { kIdx: 0, ds: 0.0, d: 1.8, speed: 98, lap: 2, drift: true, dir: -1, tier: 3, od: 84, item: 'SOLAR_SURGE' },
        { kIdx: 1, ds: 9.2, d: -2.2, speed: 94, lap: 2, drift: true, dir: -1, tier: 2, od: 50, item: null },
        { kIdx: 2, ds: -8.5, d: -3.2, speed: 92, lap: 2, drift: true, dir: -1, tier: 2, od: 40, item: null },
        { kIdx: 3, ds: -16.0, d: 2.8, speed: 90, lap: 2, drift: true, dir: -1, tier: 1, od: 30, item: null },
        { kIdx: 4, ds: -26.0, d: -1.5, speed: 89, lap: 2, drift: false, dir: 0, tier: 0, od: 20, item: null },
        { kIdx: 5, ds: -36.0, d: 2.0, speed: 87, lap: 2, drift: false, dir: 0, tier: 0, od: 20, item: null },
        { kIdx: 6, ds: -48.0, d: -2.5, speed: 85, lap: 2, drift: false, dir: 0, tier: 0, od: 10, item: null },
        { kIdx: 7, ds: -60.0, d: 1.2, speed: 84, lap: 2, drift: false, dir: 0, tier: 0, od: 10, item: null },
      ];
      for (const p of placements) {
        const k = this.karts[p.kIdx];
        k.s = ((baseS + p.ds) % len + len) % len;
        k.d = p.d;
        k.speed = p.speed;
        k.lap = p.lap;
        k.totalProgress = len + baseS + p.ds;
        k.isDrifting = p.drift;
        k.driftDir = p.dir;
        k.driftTier = p.tier;
        k.driftCharge = p.tier === 3 ? 2.6 : 1.5;
        k.visualYaw = p.drift ? p.dir * 0.36 : 0;
        k.bodyRoll = p.drift ? -p.dir * 0.14 : 0;
        k.steerAngle = p.drift ? p.dir * 0.42 : 0;
        k.overdrive = p.od;
        k.heldItem = p.item;
        k.boostTimer = p.kIdx === 0 ? 0.5 : 0;
        k.slipstreamTarget = p.kIdx === 0 ? 1 : null;
        k.slipstreamAmount = p.kIdx === 0 ? 0.92 : 0;
      }
      this.banner = { text: 'ULTRA DRIFT!', sub: 'TIER 3 MINI-TURBO', color: '#ff3dc8', timer: 1.2 };
      this.updateStandings();
    } else if (shotName === 'items') {
      // Caldera Magma Run — Overdrive active + 3D Aegis Dome + Homing Pulse Orb + Holographic '?' Crates over molten lava!
      this.setupRace(3, { phase: 'racing', seed });
      const len = this.track.totalLength;
      const crateS = len * 0.33;
      const baseS = ((crateS - 23.0) % len + len) % len;
      this.raceTime = 78.41;
      this.elapsedAnim = 18.6;

      const placements = [
        { kIdx: 0, ds: 0.0, d: -0.6, speed: 122, lap: 2, odTimer: 3.4, shield: 4.5, boost: 1.2, item: 'PULSE_ORB' },
        { kIdx: 1, ds: 16.5, d: 1.4, speed: 92, lap: 2, odTimer: 0, shield: 0, boost: 0.4, item: null },
        { kIdx: 2, ds: -9.0, d: 4.2, speed: 91, lap: 2, odTimer: 0, shield: 0, boost: 0, item: null },
        { kIdx: 3, ds: 9.8, d: -5.2, speed: 94, lap: 2, odTimer: 0, shield: 0, boost: 0.5, item: null },
        { kIdx: 4, ds: -18.5, d: -2.4, speed: 90, lap: 2, odTimer: 0, shield: 0, boost: 0, item: null },
        { kIdx: 5, ds: -29.0, d: 2.2, speed: 88, lap: 2, odTimer: 0, shield: 0, boost: 0, item: null },
        { kIdx: 6, ds: -40.0, d: -2.0, speed: 86, lap: 2, odTimer: 0, shield: 0, boost: 0, item: null },
        { kIdx: 7, ds: -52.0, d: 1.5, speed: 84, lap: 2, odTimer: 0, shield: 0, boost: 0, item: null },
      ];
      for (const p of placements) {
        const k = this.karts[p.kIdx];
        k.s = ((baseS + p.ds) % len + len) % len;
        k.d = p.d;
        k.speed = p.speed;
        k.lap = p.lap;
        k.totalProgress = len + baseS + p.ds;
        k.overdriveTimer = p.odTimer;
        k.overdrive = p.odTimer > 0 ? 78 : 42;
        k.shieldTimer = p.shield;
        k.boostTimer = p.boost;
        k.boostPower = 1.45;
        k.heldItem = p.item;
        k.visualYaw = p.kIdx === 0 ? 0.08 : 0;
      }

      // Live glowing 3D Pulse Orb streaking directly from player toward VALKYRIE ahead!
      this.orbs = [
        {
          id: 901,
          ownerIndex: 0,
          targetIndex: 1,
          s: (baseS + 9.2) % len,
          d: 0.55,
          speed: 135,
          life: 4.5,
        },
      ];
      // Glowing Cryo Mine hazard on right lane ahead
      this.mines = [
        {
          id: 902,
          ownerIndex: 2,
          s: (baseS + 14.0) % len,
          d: 5.2,
          life: 16.0,
        },
      ];
      // Crisp electric EMP ring expanding around rival #3
      this.empRings = [
        {
          id: 903,
          ownerIndex: 3,
          s: (baseS + 9.8) % len,
          d: -5.2,
          radius: 4.8,
          maxRadius: 22.0,
          life: 0.55,
          hitSet: new Set(),
        },
      ];
      this.banner = { text: 'SOLAR OVERDRIVE!', sub: 'AEGIS DOME + PULSE ORB', color: '#ffd24c', timer: 1.5 };
      this.updateStandings();
    } else if (shotName === 'finish') {
      // Alpine Aurora Pass — Crossing checkered finish line in 1ST PLACE under emerald/violet aurora!
      this.setupRace(2, { phase: 'finished', seed });
      this.resetCup();
      const len = this.track.totalLength;
      this.raceTime = 114.68;
      this.elapsedAnim = 24.0;

      const times = [114.68, 116.12, 117.45, 118.88, 120.04, 121.52, 123.19, 125.06];
      const bests = [36.92, 37.41, 37.88, 38.25, 38.67, 39.10, 39.58, 40.12];
      const offsets = [11.5, 2.0, -5.0, -14.0, -22.0, -30.0, -38.0, -46.0];
      const lanes = [-1.6, 3.2, -4.2, 2.2, -2.5, 4.0, -1.0, 1.5];

      this.karts.forEach((k, idx) => {
        k.s = ((offsets[idx] % len) + len) % len;
        k.d = lanes[idx];
        k.speed = 82;
        k.lap = TOTAL_LAPS + 1;
        k.totalProgress = len * TOTAL_LAPS + offsets[idx];
        k.finished = true;
        k.finishTime = times[idx];
        k.bestLap = bests[idx];
        k.position = idx + 1;
        k.boostTimer = idx === 0 ? 1.2 : 0;
        k.overdriveTimer = idx === 0 ? 2.5 : 0;
        k.overdrive = idx === 0 ? 100 : 40;
        this.cupStandings[k.name] = (CUP_POINTS[idx] || 1) + (idx === 0 ? 30 : Math.max(4, 24 - idx * 3));
      });
      this.events.push({ type: 'confetti' });
    }
  }
}
