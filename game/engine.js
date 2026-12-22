// Solaris GP: Sunset Circuit — Core Simulation & Race Physics Engine

import { buildTrack, LIVERIES, SEGMENT_LENGTH } from './tracks.js';

export const ITEMS = {
  SOLAR_BOOST: {
    id: 'SOLAR_BOOST',
    name: 'SOLAR BOOST',
    short: 'BOOST',
    color: '#ff9f1c',
    glow: '#ffe066',
    desc: 'Supercharged nitro burst',
  },
  PULSE_ORB: {
    id: 'PULSE_ORB',
    name: 'PULSE ORB',
    short: 'ORB',
    color: '#20e3ff',
    glow: '#a3f7ff',
    desc: 'Homing plasma orb',
  },
  SLICK_TRAP: {
    id: 'SLICK_TRAP',
    name: 'SLICK TRAP',
    short: 'SLICK',
    color: '#b44cff',
    glow: '#e5b3ff',
    desc: 'Drop oil hazard behind',
  },
  PRISM_SHIELD: {
    id: 'PRISM_SHIELD',
    name: 'PRISM SHIELD',
    short: 'SHIELD',
    color: '#2eff9b',
    glow: '#b8ffdd',
    desc: 'Deflects hazards + pace boost',
  },
  MAGNET_DRAFT: {
    id: 'MAGNET_DRAFT',
    name: 'MAGNET DRAFT',
    short: 'DRAFT',
    color: '#ff427b',
    glow: '#ffb3c9',
    desc: 'Slipstream surge forward',
  },
};

const ITEM_KEYS = Object.keys(ITEMS);

const AI_ROSTER = [
  {
    id: 'valkyrie',
    name: 'VALKYRIE',
    livery: {
      primary: '#ff3455',
      secondary: '#1d1628',
      accent: '#ffc9d2',
      helmet: '#ffffff',
      visor: '#ffd23f',
    },
    skill: 0.99,
    aggression: 0.85,
  },
  {
    id: 'cobalt',
    name: 'COBALT',
    livery: {
      primary: '#16c4ff',
      secondary: '#10244a',
      accent: '#d1f5ff',
      helmet: '#ff7b24',
      visor: '#131d36',
    },
    skill: 0.97,
    aggression: 0.7,
  },
  {
    id: 'verdant',
    name: 'VERDANT',
    livery: {
      primary: '#1ce888',
      secondary: '#122926',
      accent: '#cfffe7',
      helmet: '#ffe142',
      visor: '#16252b',
    },
    skill: 0.95,
    aggression: 0.65,
  },
  {
    id: 'nova',
    name: 'NOVA',
    livery: {
      primary: '#a64dff',
      secondary: '#1e1638',
      accent: '#e8d1ff',
      helmet: '#32f0ff',
      visor: '#1b1130',
    },
    skill: 0.93,
    aggression: 0.78,
  },
  {
    id: 'blaze',
    name: 'BLAZE',
    livery: {
      primary: '#ff6e26',
      secondary: '#261816',
      accent: '#ffe0c7',
      helmet: '#1f2847',
      visor: '#ffdd38',
    },
    skill: 0.91,
    aggression: 0.8,
  },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class RaceEngine {
  constructor(sound = null) {
    this.sound = sound;
    this.rng = mulberry32(1);
    this.trackId = 'sunset-coastline';
    this.liveryId = LIVERIES[0].id;
    this.track = buildTrack(this.trackId);

    this.state = 'TITLE'; // TITLE | COUNTDOWN | RACING | PAUSED | FINISHED
    this.prevState = 'RACING';
    this.time = 0;
    this.raceTime = 0;
    this.countdownTimer = 3.2;
    this.lastCountdownDigit = 4;

    this.karts = [];
    this.player = null;
    this.projectiles = [];
    this.hazards = [];
    this.particles = [];
    this.confetti = [];
    this.banner = { text: '', sub: '', color: '#ffcf54', timer: 0 };

    // Camera state
    this.camera = {
      z: 0,
      x: 0,
      fov: 100,
      shake: 0,
      skyOffset: 0,
      hillOffset: 0,
    };

    this.initRace(this.trackId, this.liveryId, 1, 'TITLE');
  }

  getLivery() {
    return LIVERIES.find((l) => l.id === this.liveryId) || LIVERIES[0];
  }

  wrapZ(z) {
    const L = this.track.trackLength;
    return ((z % L) + L) % L;
  }

  segmentAtZ(z) {
    const wz = this.wrapZ(z);
    const idx = Math.floor(wz / SEGMENT_LENGTH) % this.track.totalSegments;
    return this.track.segments[idx];
  }

  initRace(trackId = this.trackId, liveryId = this.liveryId, seed = 1, initialState = 'COUNTDOWN') {
    this.trackId = trackId;
    this.liveryId = liveryId;
    this.rng = mulberry32(seed);
    this.track = buildTrack(trackId);
    this.state = initialState;
    this.time = 0;
    this.raceTime = 0;
    this.countdownTimer = 3.2;
    this.lastCountdownDigit = 4;
    this.projectiles = [];
    this.hazards = [];
    this.particles = [];
    this.confetti = [];
    this.banner = { text: '', sub: '', color: '#ffcf54', timer: 0 };

    // Build 6 racers in staggered 2x3 starting grid just behind the Start/Finish gantry arch
    const gridSlots = [
      { dist: -640, lane: -0.38 },
      { dist: -960, lane: 0.38 },
      { dist: -1280, lane: -0.38 },
      { dist: -1600, lane: 0.38 },
      { dist: -1920, lane: -0.38 },
      { dist: -2240, lane: 0.38 },
    ];

    this.karts = [];
    for (let i = 0; i < 5; i++) {
      const ai = AI_ROSTER[i];
      const slot = gridSlots[i];
      this.karts.push(this.createKart(ai.id, ai.name, ai.livery, false, slot.dist, slot.lane, ai));
    }

    // Player starts P5/P6 on grid (P6 in slot 5 so all 5 vivid rivals line up directly ahead!)
    const pSlot = gridSlots[5];
    this.player = this.createKart('solaris', 'SOLARIS', this.getLivery(), true, pSlot.dist, pSlot.lane, null);
    this.karts.push(this.player);

    // If TITLE attract mode, start karts cruising smoothly mid-track
    if (initialState === 'TITLE') {
      const startBase = this.track.trackLength * 0.14;
      this.karts.forEach((k, idx) => {
        k.totalDistance = startBase + (5 - idx) * 620;
        k.z = this.wrapZ(k.totalDistance);
        k.x = ((idx % 2 === 0 ? -0.34 : 0.34) + (idx - 2.5) * 0.05);
        k.speed = 9200;
      });
    }

    this.updateRankings();
    this.syncCamera(0.016, true);
  }

  createKart(id, name, livery, isPlayer, totalDistance, lane, aiSpec) {
    return {
      id,
      name,
      livery,
      isPlayer,
      x: lane,
      z: this.wrapZ(totalDistance),
      totalDistance,
      speed: 0,
      maxSpeed: isPlayer ? 12400 : 11900 + (aiSpec ? aiSpec.skill * 480 : 0),
      steer: 0,
      visualRoll: 0,
      wheelSpin: 0,
      hopY: 0,
      hopVel: 0,
      drifting: false,
      driftDir: 0,
      driftTime: 0,
      driftTier: 0,
      boostTimer: 0,
      boostPower: 0,
      shieldTimer: 0,
      magnetTimer: 0,
      spinTimer: 0,
      spinAngle: 0,
      item: null,
      itemRouletteTimer: 0,
      lap: 1,
      lapStartTime: 0,
      bestLapTime: null,
      finishTime: null,
      finished: false,
      rank: 6,
      ai: aiSpec
        ? {
            targetLane: lane,
            laneTimer: 0.8 + this.rng() * 1.4,
            itemCooldown: 2.5 + this.rng() * 3.0,
            skill: aiSpec.skill,
            aggression: aiSpec.aggression,
          }
        : null,
    };
  }

  triggerBanner(text, sub = '', color = '#ffcf54', duration = 1.8) {
    this.banner = { text, sub, color, timer: duration };
  }

  step(dt, input) {
    if (this.state === 'PAUSED') return;

    this.time += dt;

    if (this.banner.timer > 0) {
      this.banner.timer = Math.max(0, this.banner.timer - dt);
    }

    // Update item box respawns
    for (const seg of this.track.segments) {
      if (seg.itemRow) {
        for (const box of seg.itemRow.boxes) {
          if (box.respawnTimer > 0) {
            box.respawnTimer = Math.max(0, box.respawnTimer - dt);
          }
        }
      }
    }

    if (this.state === 'TITLE') {
      // Live animated attract cruise
      for (const k of this.karts) {
        this.updateAIKart(k, dt, true);
      }
      this.resolveKartCollisions(dt);
      this.updateParticles(dt);
      this.syncCamera(dt, false);
      return;
    }

    if (this.state === 'COUNTDOWN') {
      this.countdownTimer -= dt;
      const digit = Math.ceil(this.countdownTimer);
      if (digit < this.lastCountdownDigit && digit >= 1 && digit <= 3) {
        this.lastCountdownDigit = digit;
        this.triggerBanner(String(digit), 'GET READY', '#ffcf54', 0.95);
        if (this.sound) this.sound.playCountdown(false);
      }

      // Allow revving engine on grid (subtle shake & exhaust puffs)
      if (input.accel) {
        this.camera.shake = Math.min(2.2, this.camera.shake + dt * 4);
        if (this.rng() < 0.35) {
          this.spawnSpark(this.player, '#ffcf66', 0.35);
        }
      }

      if (this.countdownTimer <= 0) {
        this.state = 'RACING';
        this.triggerBanner('GO!', input.accel ? 'ROCKET LAUNCH!' : 'SOLARIS GP', '#2eff9b', 1.2);
        if (this.sound) this.sound.playCountdown(true);
        if (input.accel) {
          this.player.boostTimer = 0.85;
          this.player.boostPower = 1.18;
          this.player.speed = 4600;
          if (this.sound) this.sound.playBoost(1.1);
        }
      }

      this.updateParticles(dt);
      this.syncCamera(dt, false);
      if (this.sound) {
        this.sound.updateContinuous(input.accel ? 0.35 : 0.08, false, 0, false, true);
      }
      return;
    }

    // RACING or FINISHED
    if (this.state === 'RACING') {
      this.raceTime += dt;
    }

    for (const k of this.karts) {
      if (k.isPlayer && this.state === 'RACING') {
        this.updatePlayerKart(k, dt, input);
      } else {
        this.updateAIKart(k, dt, false);
      }
    }

    this.resolveKartCollisions(dt);
    this.updateProjectiles(dt);
    this.updateHazards(dt);
    this.updateRankings();
    this.updateParticles(dt);

    if (this.state === 'FINISHED') {
      this.updateConfetti(dt);
    }

    this.syncCamera(dt, false);

    if (this.sound && this.player) {
      const speedRatio = Math.min(1.2, this.player.speed / this.player.maxSpeed);
      this.sound.updateContinuous(
        speedRatio,
        this.player.drifting,
        this.player.driftTier,
        this.player.boostTimer > 0,
        this.state === 'RACING'
      );
    }
  }

  updatePlayerKart(k, dt, input) {
    const seg = this.segmentAtZ(k.z);
    const speedRatio = k.speed / k.maxSpeed;

    // Spinout penalty recovery
    if (k.spinTimer > 0) {
      k.spinTimer = Math.max(0, k.spinTimer - dt);
      k.spinAngle += dt * 15;
      k.speed = Math.max(2400, k.speed - 9500 * dt);
      k.drifting = false;
      k.driftTime = 0;
      k.driftTier = 0;
    } else {
      k.spinAngle = 0;
    }

    // Item roulette countdown
    if (k.itemRouletteTimer > 0) {
      k.itemRouletteTimer = Math.max(0, k.itemRouletteTimer - dt);
    }

    // Use item
    if (input.useItemJustPressed && k.item && k.itemRouletteTimer <= 0 && k.spinTimer <= 0) {
      this.activateItem(k);
    }

    // Hop & Drift initiation
    if (input.driftJustPressed && k.hopY === 0 && k.spinTimer <= 0) {
      k.hopVel = 260;
      if (this.sound) this.sound.playHop();
    }

    // Update hop arc
    if (k.hopY > 0 || k.hopVel !== 0) {
      k.hopY += k.hopVel * dt;
      k.hopVel -= 1400 * dt;
      if (k.hopY <= 0) {
        k.hopY = 0;
        k.hopVel = 0;
      }
    }

    const steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    // Engage or maintain drift
    if (input.drift && k.speed > 5600 && k.spinTimer <= 0) {
      if (!k.drifting && steerInput !== 0) {
        k.drifting = true;
        k.driftDir = steerInput;
        k.driftTime = 0;
        k.driftTier = 0;
      }
      if (k.drifting) {
        // Charge faster when leaning into the drift
        const chargeRate = steerInput === k.driftDir ? 1.25 : 0.72;
        k.driftTime += dt * chargeRate;
        const prevTier = k.driftTier;
        if (k.driftTime >= 2.0) k.driftTier = 3;
        else if (k.driftTime >= 1.15) k.driftTier = 2;
        else if (k.driftTime >= 0.48) k.driftTier = 1;

        if (k.driftTier > prevTier && this.sound) {
          this.sound.playDriftTier(k.driftTier);
        }

        // Emit bright colored tire drift sparks!
        const sparkColor =
          k.driftTier === 3
            ? '#ff38f0'
            : k.driftTier === 2
              ? '#ff9d1c'
              : k.driftTier === 1
                ? '#22e8ff'
                : '#ffe9a8';
        if (this.rng() < 0.85) {
          this.spawnSpark(k, sparkColor, 0.45 + k.driftTier * 0.2);
        }
      }
    } else if (k.drifting) {
      // Released drift -> fire earned mini-turbo!
      if (k.driftTier > 0) {
        const durations = [0, 0.7, 1.2, 1.8];
        const powers = [1, 1.16, 1.24, 1.33];
        const labels = ['', 'MINI TURBO!', 'SUPER TURBO!', 'ULTRA DRIFT!'];
        const colors = ['', '#22e8ff', '#ff9d1c', '#ff38f0'];
        k.boostTimer = Math.max(k.boostTimer, durations[k.driftTier]);
        k.boostPower = Math.max(k.boostPower, powers[k.driftTier]);
        this.triggerBanner(labels[k.driftTier], 'DRIFT BOOST', colors[k.driftTier], 1.1);
        this.camera.shake = Math.max(this.camera.shake, 2.5 + k.driftTier);
        if (this.sound) this.sound.playBoost(k.driftTier * 0.6);
      }
      k.drifting = false;
      k.driftDir = 0;
      k.driftTime = 0;
      k.driftTier = 0;
    }

    // Active status timers
    if (k.boostTimer > 0) k.boostTimer = Math.max(0, k.boostTimer - dt);
    if (k.shieldTimer > 0) k.shieldTimer = Math.max(0, k.shieldTimer - dt);
    if (k.magnetTimer > 0) k.magnetTimer = Math.max(0, k.magnetTimer - dt);

    // Effective top speed & acceleration
    const offRoad = Math.abs(k.x) > 1.04;
    let targetMax = k.maxSpeed;
    if (k.shieldTimer > 0) targetMax *= 1.05;
    if (k.magnetTimer > 0) targetMax *= 1.18;
    if (k.boostTimer > 0) targetMax *= k.boostPower || 1.25;
    if (offRoad && k.boostTimer <= 0 && k.shieldTimer <= 0) {
      targetMax *= 0.62;
    }

    if (k.spinTimer <= 0) {
      if (input.accel || k.boostTimer > 0 || k.magnetTimer > 0) {
        const accelRate = k.boostTimer > 0 ? 14500 : 6200;
        k.speed = Math.min(targetMax, k.speed + accelRate * dt);
      } else if (input.brake) {
        k.speed = Math.max(0, k.speed - 9500 * dt);
      } else {
        k.speed = Math.max(0, k.speed - 3100 * dt);
      }
      if (k.speed > targetMax) {
        k.speed = Math.max(targetMax, k.speed - 5800 * dt);
      }
    }

    // Steering & centrifugal curve push
    const steerRate = k.drifting ? 2.55 : 2.15;
    let lateralDelta = 0;
    if (k.drifting) {
      // Base carve in driftDir + modulation with counter-steer or deeper steer
      const carve = k.driftDir * 0.72 + steerInput * 0.58;
      lateralDelta = carve * steerRate * dt * Math.min(1, speedRatio + 0.25);
      k.steer += (k.driftDir * 0.9 + steerInput * 0.35 - k.steer) * Math.min(1, dt * 10);
    } else {
      lateralDelta = steerInput * steerRate * dt * Math.min(1, speedRatio + 0.2);
      k.steer += (steerInput - k.steer) * Math.min(1, dt * 10);
    }

    // Centrifugal force pushes outward on curves
    const centrifugal = seg.curve * 0.36 * speedRatio * speedRatio * dt;
    k.x += lateralDelta - centrifugal;
    k.x = Math.max(-1.82, Math.min(1.82, k.x));

    // Visual roll & wheel rotation
    k.visualRoll += ((k.drifting ? k.driftDir * 0.32 : k.steer * 0.18) - k.visualRoll) * Math.min(1, dt * 11);
    k.wheelSpin += k.speed * dt * 0.004;

    // Off-road dust puffs
    if (offRoad && k.speed > 3200 && this.rng() < 0.45) {
      this.spawnSpark(k, '#e7c288', 0.35, true);
    }

    // Advance along track & check pads/items/laps
    this.advanceKart(k, dt);
  }

  updateAIKart(k, dt, attractMode) {
    const seg = this.segmentAtZ(k.z);
    const lookAheadSeg = this.segmentAtZ(k.z + SEGMENT_LENGTH * 12);

    if (k.spinTimer > 0) {
      k.spinTimer = Math.max(0, k.spinTimer - dt);
      k.spinAngle += dt * 14;
      k.speed = Math.max(2400, k.speed - 8500 * dt);
    } else {
      k.spinAngle = 0;
    }

    if (k.boostTimer > 0) k.boostTimer = Math.max(0, k.boostTimer - dt);
    if (k.shieldTimer > 0) k.shieldTimer = Math.max(0, k.shieldTimer - dt);
    if (k.magnetTimer > 0) k.magnetTimer = Math.max(0, k.magnetTimer - dt);

    // Rubber-banding relative to player keeps pack competitive and exciting
    let rubberFactor = 1.0;
    if (!attractMode && this.player && !k.isPlayer && this.state === 'RACING') {
      const gap = k.totalDistance - this.player.totalDistance;
      if (gap > 9000) rubberFactor = 0.90;
      else if (gap > 4500) rubberFactor = 0.95;
      else if (gap < -6500) rubberFactor = 1.09;
      else if (gap < -2500) rubberFactor = 1.04;
    }

    const baseSkill = k.ai ? k.ai.skill : 0.96;
    let targetSpeed = k.maxSpeed * baseSkill * rubberFactor;
    if (attractMode) targetSpeed = 9400;
    if (k.boostTimer > 0) targetSpeed *= k.boostPower || 1.22;
    if (k.magnetTimer > 0) targetSpeed *= 1.15;
    if (Math.abs(seg.curve) > 3.2) targetSpeed *= 0.93;

    if (k.spinTimer <= 0) {
      if (k.speed < targetSpeed) {
        k.speed = Math.min(targetSpeed, k.speed + 5600 * dt);
      } else {
        k.speed = Math.max(targetSpeed, k.speed - 4500 * dt);
      }
    }

    // Lane selection: aim for apex of upcoming curves and avoid nearby oil hazards
    if (k.ai) {
      k.ai.laneTimer -= dt;
      if (k.ai.laneTimer <= 0) {
        k.ai.laneTimer = 0.65 + this.rng() * 1.2;
        if (Math.abs(lookAheadSeg.curve) > 1.8) {
          k.ai.targetLane = lookAheadSeg.curve > 0 ? 0.42 : -0.42;
        } else {
          k.ai.targetLane = (this.rng() - 0.5) * 1.15;
        }
      }

      // Dodge nearby oil slicks
      for (const hz of this.hazards) {
        const dz = this.forwardDeltaZ(k.z, hz.z);
        if (dz > 0 && dz < 2200 && Math.abs(k.x - hz.x) < 0.35) {
          k.ai.targetLane = hz.x > 0 ? -0.48 : 0.48;
        }
      }

      // Use held item tactically
      if (k.item && !attractMode && this.state === 'RACING') {
        k.ai.itemCooldown -= dt;
        if (k.ai.itemCooldown <= 0) {
          this.activateItem(k);
          k.ai.itemCooldown = 3.2 + this.rng() * 3.0;
        }
      }
    }

    const targetX = k.ai ? k.ai.targetLane : Math.sin(this.time * 0.7) * 0.45;
    const diffX = targetX - k.x;
    const steerCmd = Math.max(-1, Math.min(1, diffX * 2.2));
    k.x += steerCmd * 1.6 * dt;
    k.x = Math.max(-0.95, Math.min(0.95, k.x));
    k.steer += (steerCmd - k.steer) * Math.min(1, dt * 8);

    // AI visually drifts on tight bends with bright sparks
    if (Math.abs(seg.curve) > 2.7 && k.speed > 7500) {
      k.drifting = true;
      k.driftDir = seg.curve > 0 ? 1 : -1;
      k.driftTier = Math.abs(seg.curve) > 3.6 ? 2 : 1;
      if (this.rng() < 0.32) {
        this.spawnSpark(k, k.driftTier === 2 ? '#ff9d1c' : '#22e8ff', 0.38);
      }
    } else {
      k.drifting = false;
      k.driftTier = 0;
    }

    k.visualRoll += (k.steer * 0.22 - k.visualRoll) * Math.min(1, dt * 9);
    k.wheelSpin += k.speed * dt * 0.004;

    this.advanceKart(k, dt);
  }

  advanceKart(k, dt) {
    const prevSegIdx = Math.floor(this.wrapZ(k.z) / SEGMENT_LENGTH);
    const dz = k.speed * dt;
    k.totalDistance += dz;
    k.z = this.wrapZ(k.totalDistance);

    const newSeg = this.segmentAtZ(k.z);

    // Check embedded Boost Pad hit
    if (newSeg.boostPad && k.spinTimer <= 0) {
      const bp = newSeg.boostPad;
      if (Math.abs(k.x - bp.lane) < bp.width * 0.72) {
        if (k.boostTimer < 0.75) {
          k.boostTimer = 1.05;
          k.boostPower = 1.3;
          if (k.isPlayer) {
            this.camera.shake = Math.max(this.camera.shake, 3.0);
            if (this.sound) this.sound.playBoost(1.2);
          }
        }
      }
    }

    // Check Holographic Item Box pickup (handle crossing segment smoothly)
    const curSegIdx = newSeg.index;
    const stepsChecked = ((curSegIdx - prevSegIdx + this.track.totalSegments) % this.track.totalSegments);
    const limit = Math.min(stepsChecked, 6);
    for (let s = 0; s <= limit; s++) {
      const checkSeg = this.track.segments[(prevSegIdx + s) % this.track.totalSegments];
      if (checkSeg.itemRow) {
        for (const box of checkSeg.itemRow.boxes) {
          if (box.respawnTimer <= 0 && Math.abs(k.x - box.lane) < 0.28) {
            box.respawnTimer = 6.5;
            if (!k.item) {
              k.item = this.pickWeightedItem(k.rank);
              k.itemRouletteTimer = k.isPlayer ? 0.65 : 0.2;
              if (k.isPlayer && this.sound) this.sound.playItemPickup();
            }
            // Shatter crystal particles
            for (let p = 0; p < 6; p++) {
              this.spawnSpark(k, p % 2 === 0 ? '#2ef2ff' : '#ffcf54', 0.55);
            }
          }
        }
      }
    }

    // Check Lap progression (only during RACING)
    if (this.state === 'RACING' && !k.finished) {
      const lapIdx = Math.floor(k.totalDistance / this.track.trackLength) + 1;
      if (lapIdx > k.lap && k.totalDistance >= this.track.trackLength) {
        const lapDuration = this.raceTime - k.lapStartTime;
        if (k.bestLapTime === null || lapDuration < k.bestLapTime) {
          k.bestLapTime = lapDuration;
        }
        k.lapStartTime = this.raceTime;
        k.lap = lapIdx;

        if (k.lap > this.track.laps) {
          k.finished = true;
          k.lap = this.track.laps;
          k.finishTime = this.raceTime;
          if (k.isPlayer) {
            this.finishRace();
          }
        } else if (k.isPlayer) {
          const isFinal = k.lap === this.track.laps;
          this.triggerBanner(
            isFinal ? 'FINAL LAP!' : `LAP ${k.lap} / ${this.track.laps}`,
            isFinal ? 'GIVE IT EVERYTHING!' : `BEST ${formatTime(k.bestLapTime)}`,
            isFinal ? '#ff427b' : '#22e8ff',
            2.0
          );
          if (this.sound) this.sound.playLap(isFinal);
        }
      }
    }
  }

  pickWeightedItem(rank) {
    // Fair Mario-Kart-style item balancing: leaders get defense/traps, trailing racers get boosts/orbs
    const r = this.rng();
    if (rank === 1) {
      if (r < 0.42) return ITEMS.PRISM_SHIELD;
      if (r < 0.78) return ITEMS.SLICK_TRAP;
      return ITEMS.SOLAR_BOOST;
    }
    if (rank <= 3) {
      if (r < 0.30) return ITEMS.PULSE_ORB;
      if (r < 0.56) return ITEMS.SOLAR_BOOST;
      if (r < 0.78) return ITEMS.PRISM_SHIELD;
      return ITEMS.SLICK_TRAP;
    }
    if (r < 0.38) return ITEMS.SOLAR_BOOST;
    if (r < 0.68) return ITEMS.MAGNET_DRAFT;
    if (r < 0.90) return ITEMS.PULSE_ORB;
    return ITEMS.PRISM_SHIELD;
  }

  activateItem(k) {
    const item = k.item;
    if (!item) return;
    k.item = null;

    if (item.id === 'SOLAR_BOOST') {
      k.boostTimer = 1.95;
      k.boostPower = 1.36;
      if (k.isPlayer) {
        this.triggerBanner('SOLAR BOOST!', 'MAX OVERDRIVE', item.color, 1.3);
        this.camera.shake = 4.2;
        if (this.sound) this.sound.playBoost(1.5);
      }
    } else if (item.id === 'PRISM_SHIELD') {
      k.shieldTimer = 7.5;
      if (k.isPlayer) {
        this.triggerBanner('PRISM SHIELD!', 'HAZARD IMMUNITY', item.color, 1.3);
        if (this.sound) this.sound.playShield();
      }
    } else if (item.id === 'MAGNET_DRAFT') {
      k.magnetTimer = 3.2;
      k.boostTimer = Math.max(k.boostTimer, 1.4);
      k.boostPower = Math.max(k.boostPower, 1.24);
      if (k.isPlayer) {
        this.triggerBanner('MAGNET DRAFT!', 'SLIPSTREAM SURGE', item.color, 1.3);
        this.camera.shake = 3.2;
        if (this.sound) this.sound.playBoost(1.0);
      }
    } else if (item.id === 'SLICK_TRAP') {
      this.hazards.push({
        type: 'slick',
        ownerId: k.id,
        z: this.wrapZ(k.z - 420),
        x: k.x,
        ttl: 28,
      });
      if (k.isPlayer) {
        this.triggerBanner('SLICK DROPPED!', 'WATCH YOUR REAR', item.color, 1.1);
        if (this.sound) this.sound.playHop();
      }
    } else if (item.id === 'PULSE_ORB') {
      // Target the nearest rival ahead
      const target = this.findNearestAhead(k);
      this.projectiles.push({
        type: 'orb',
        ownerId: k.id,
        targetId: target ? target.id : null,
        z: this.wrapZ(k.z + 360),
        x: k.x,
        speed: Math.max(k.speed + 5500, 17800),
        ttl: 5.5,
        phase: 0,
      });
      if (k.isPlayer) {
        this.triggerBanner('PULSE ORB!', target ? `LOCKED ON ${target.name}` : 'FIRED AHEAD', item.color, 1.2);
        if (this.sound) this.sound.playOrbLaunch();
      }
    }
  }

  findNearestAhead(k) {
    let best = null;
    let bestDist = Infinity;
    for (const other of this.karts) {
      if (other.id === k.id) continue;
      const d = other.totalDistance - k.totalDistance;
      if (d > 200 && d < 26000 && d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }

  forwardDeltaZ(zFrom, zTo) {
    const L = this.track.trackLength;
    return (zTo - zFrom + L) % L;
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.ttl -= dt;
      p.phase += dt * 12;
      p.z = this.wrapZ(p.z + p.speed * dt);

      // Home smoothly toward target lane
      const target = this.karts.find((k) => k.id === p.targetId);
      if (target) {
        p.x += (target.x - p.x) * Math.min(1, dt * 6.5);
      }

      let hit = false;
      for (const k of this.karts) {
        if (k.id === p.ownerId) continue;
        const dz = Math.min(this.forwardDeltaZ(p.z, k.z), this.forwardDeltaZ(k.z, p.z));
        if (dz < 320 && Math.abs(p.x - k.x) < 0.34) {
          hit = true;
          if (k.shieldTimer > 0) {
            k.shieldTimer = 0;
            if (k.isPlayer) {
              this.triggerBanner('SHIELD BLOCKED!', 'ORB DEFLECTED', '#2eff9b', 1.2);
              if (this.sound) this.sound.playShield();
            }
          } else {
            k.spinTimer = 1.05;
            k.speed *= 0.55;
            if (k.isPlayer) {
              this.triggerBanner('PULSE HIT!', 'RECOVERING', '#ff427b', 1.1);
              this.camera.shake = 5.0;
              if (this.sound) this.sound.playSpinout();
            }
          }
          for (let s = 0; s < 10; s++) {
            this.spawnSpark(k, '#20e3ff', 0.65);
          }
          break;
        }
      }

      if (hit || p.ttl <= 0) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateHazards(dt) {
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.ttl -= dt;
      let triggered = false;
      for (const k of this.karts) {
        const dz = Math.min(this.forwardDeltaZ(hz.z, k.z), this.forwardDeltaZ(k.z, hz.z));
        if (dz < 230 && Math.abs(hz.x - k.x) < 0.28 && k.hopY < 16) {
          triggered = true;
          if (k.shieldTimer > 0) {
            k.shieldTimer = Math.max(0, k.shieldTimer - 2.0);
          } else {
            k.spinTimer = 0.9;
            k.speed *= 0.62;
            if (k.isPlayer) {
              this.triggerBanner('OIL SLICK!', 'SPINOUT!', '#b44cff', 1.1);
              this.camera.shake = 4.5;
              if (this.sound) this.sound.playSpinout();
            }
          }
          break;
        }
      }
      if (triggered || hz.ttl <= 0) {
        this.hazards.splice(i, 1);
      }
    }
  }

  resolveKartCollisions(dt) {
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i];
        const b = this.karts[j];
        const dz = Math.abs(a.totalDistance - b.totalDistance);
        const dx = b.x - a.x;
        if (dz < 300 && Math.abs(dx) < 0.34) {
          const push = (0.34 - Math.abs(dx)) * 0.52;
          const sign = dx >= 0 ? 1 : -1;
          a.x = Math.max(-1.6, Math.min(1.6, a.x - sign * push));
          b.x = Math.max(-1.6, Math.min(1.6, b.x + sign * push));
          if ((a.isPlayer || b.isPlayer) && this.state === 'RACING') {
            this.camera.shake = Math.max(this.camera.shake, 1.8);
          }
        }
      }
    }
    void dt;
  }

  updateRankings() {
    const sorted = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalDistance - a.totalDistance;
    });
    sorted.forEach((k, idx) => {
      k.rank = idx + 1;
    });
  }

  getStandings() {
    const sorted = [...this.karts].sort((a, b) => a.rank - b.rank);
    const leaderTime = sorted[0].finishTime ?? this.raceTime;
    return sorted.map((k, idx) => {
      let timeVal = k.finishTime;
      if (timeVal === null) {
        // Estimate remaining finish time smoothly from distance gap
        const remainDist = Math.max(0, this.track.laps * this.track.trackLength - k.totalDistance);
        timeVal = this.raceTime + remainDist / Math.max(7000, k.speed);
      }
      return {
        rank: idx + 1,
        id: k.id,
        name: k.name,
        isPlayer: k.isPlayer,
        livery: k.livery,
        time: timeVal,
        gap: idx === 0 ? 0 : Math.max(0.08, timeVal - leaderTime),
        bestLap: k.bestLapTime ?? (timeVal / this.track.laps) * (0.94 + idx * 0.01),
      };
    });
  }

  finishRace() {
    this.state = 'FINISHED';
    this.updateRankings();
    const pos = this.player.rank;
    const ord = ordinal(pos);
    this.triggerBanner(
      pos === 1 ? 'VICTORY!' : `${ord} PLACE!`,
      `${this.track.name.toUpperCase()} COMPLETE`,
      pos === 1 ? '#ffd84d' : '#22e8ff',
      4.0
    );
    if (this.sound) this.sound.playVictory();
    this.spawnConfettiBurst(120);
  }

  spawnSpark(kart, color, life = 0.45, isDust = false) {
    const side = this.rng() < 0.5 ? -1 : 1;
    this.particles.push({
      z: this.wrapZ(kart.z - 80),
      x: kart.x + side * 0.14 + (this.rng() - 0.5) * 0.08,
      y: 12 + this.rng() * 18,
      vx: (this.rng() - 0.5) * 0.9 - kart.driftDir * 0.4,
      vy: 80 + this.rng() * 140,
      vz: -1600 - this.rng() * 1400,
      color,
      size: isDust ? 7 + this.rng() * 6 : 3.5 + this.rng() * 3.5,
      life,
      maxLife: life,
      isDust,
    });
    if (this.particles.length > 220) {
      this.particles.splice(0, this.particles.length - 220);
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      p.vy -= 420 * dt;
      p.z = this.wrapZ(p.z + p.vz * dt);
    }
  }

  spawnConfettiBurst(count) {
    const colors = ['#ffcf40', '#ff427b', '#22e8ff', '#2eff9b', '#a64dff', '#ffffff'];
    for (let i = 0; i < count; i++) {
      this.confetti.push({
        x: this.rng() * 1280,
        y: -40 - this.rng() * 420,
        vx: (this.rng() - 0.5) * 140,
        vy: 110 + this.rng() * 180,
        rot: this.rng() * Math.PI * 2,
        vrot: (this.rng() - 0.5) * 8,
        w: 8 + this.rng() * 7,
        h: 4 + this.rng() * 5,
        color: colors[i % colors.length],
      });
    }
  }

  updateConfetti(dt) {
    for (const c of this.confetti) {
      c.x += c.vx * dt + Math.sin(this.time * 3 + c.rot) * 24 * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
      if (c.y > 760) {
        c.y = -20;
        c.x = this.rng() * 1280;
      }
    }
  }

  syncCamera(dt, snap = false) {
    if (!this.player) return;
    const camBack = 1280;
    const targetZ = this.wrapZ(this.player.z - camBack);
    const targetFov = this.player.boostTimer > 0 ? 108 : 98;
    const seg = this.segmentAtZ(this.player.z);

    this.camera.z = targetZ;
    this.camera.x = snap
      ? this.player.x
      : this.camera.x + (this.player.x - this.camera.x) * Math.min(1, dt * 12);
    this.camera.fov = snap
      ? targetFov
      : this.camera.fov + (targetFov - this.camera.fov) * Math.min(1, dt * 7);
    this.camera.shake = Math.max(0, this.camera.shake - dt * 10);

    // Parallax scrolling driven by speed & track curvature
    const moveStep = (this.player.speed / this.player.maxSpeed) * dt;
    this.camera.skyOffset = (this.camera.skyOffset + seg.curve * moveStep * 0.42) % 1;
    const slope = (seg.p2.world.y - seg.p1.world.y) / SEGMENT_LENGTH;
    const targetHill = Math.max(-65, Math.min(65, slope * 210));
    this.camera.hillOffset = snap
      ? targetHill
      : this.camera.hillOffset + (targetHill - this.camera.hillOffset) * Math.min(1, dt * 6);
  }

  // Deterministic showcase staging for `?shot=grid|drift|items|finish`
  setupShot(shotName, seed = 1) {
    if (shotName === 'grid') {
      this.initRace('sunset-coastline', 'solaris-gold', seed, 'COUNTDOWN');
      // Slightly center player behind the staggered 5-kart field so the gantry arch frames the whole grid
      this.player.x = 0.24;
      this.player.totalDistance = -2420;
      this.player.z = this.wrapZ(this.player.totalDistance);
      this.countdownTimer = 0.85;
      this.lastCountdownDigit = 1;
      this.time = 2.35;
      this.triggerBanner('1', 'ENGINES READY', '#ffcf54', 1.2);
      this.syncCamera(0.016, true);
      this.camera.x = 0.04;
      return;
    }

    if (shotName === 'drift') {
      this.initRace('sunset-coastline', 'solaris-gold', seed, 'RACING');
      // Place player mid-race Lap 2 entering a sweeping right-hand coastal bend with boost pad & palm trees ahead!
      const curveSeg = Math.floor(this.track.totalSegments * 0.145);
      const baseDist = this.track.trackLength + curveSeg * SEGMENT_LENGTH;
      this.raceTime = 46.82;

      this.player.totalDistance = baseDist;
      this.player.z = this.wrapZ(baseDist);
      this.player.x = -0.22;
      this.player.speed = 12150;
      this.player.lap = 2;
      this.player.lapStartTime = 37.4;
      this.player.bestLapTime = 37.4;
      this.player.drifting = true;
      this.player.driftDir = 1;
      this.player.driftTime = 2.25;
      this.player.driftTier = 3; // Hyper Magenta/Amber sparks!
      this.player.steer = 0.88;
      this.player.visualRoll = 0.32;
      this.player.item = ITEMS.SOLAR_BOOST;

      // Stage rivals battling fiercely ahead along the sweeping coastal bend
      const offsets = [
        { dz: 1450, x: 0.28, drift: true },
        { dz: 2950, x: -0.34, drift: true },
        { dz: 4850, x: 0.36, drift: false },
        { dz: -900, x: 0.52, drift: true },
        { dz: 7200, x: -0.14, drift: false },
      ];
      let aiIdx = 0;
      for (const k of this.karts) {
        if (k.isPlayer) continue;
        const o = offsets[aiIdx++];
        k.totalDistance = baseDist + o.dz;
        k.z = this.wrapZ(k.totalDistance);
        k.x = o.x;
        k.speed = 11400;
        k.lap = 2;
        k.drifting = o.drift;
        k.driftDir = 1;
        k.driftTier = o.drift ? 2 : 0;
        k.steer = 0.72;
        k.visualRoll = 0.24;
      }

      // Crisp arc of magenta & solar-amber drift sparks spraying from rear tires
      for (let i = 0; i < 42; i++) {
        const col = i % 3 === 0 ? '#ff38f0' : i % 3 === 1 ? '#ff9d1c' : '#fff0a6';
        const side = i % 2 === 0 ? -0.17 : 0.13;
        this.particles.push({
          z: this.wrapZ(this.player.z - 35 - i * 16),
          x: this.player.x + side - i * 0.012 + (this.rng() - 0.5) * 0.08,
          y: 12 + (i % 6) * 14,
          vx: -0.75,
          vy: 75,
          vz: -1800,
          color: col,
          size: 3.4 + (i % 4) * 1.1,
          life: 0.46 - i * 0.007,
          maxLife: 0.5,
          isDust: false,
        });
      }
      this.time = 12.4;
      this.updateRankings();
      this.syncCamera(0.016, true);
      return;
    }

    if (shotName === 'items') {
      // Stage vivid item-combat showcase on Cobalt Harbor approaching holographic item crates!
      this.initRace('cobalt-harbor', 'solaris-gold', seed + 3, 'RACING');
      const itemRowSeg = Math.floor(this.track.totalSegments * 0.32) - 24;
      const baseDist = this.track.trackLength + itemRowSeg * SEGMENT_LENGTH;
      this.raceTime = 51.34;

      this.player.totalDistance = baseDist;
      this.player.z = this.wrapZ(baseDist);
      this.player.x = -0.26;
      this.player.speed = 15800;
      this.player.lap = 2;
      this.player.bestLapTime = 36.85;
      this.player.boostTimer = 1.45;
      this.player.boostPower = 1.35;
      this.player.shieldTimer = 5.4; // Glowing hexagonal prism shield!
      this.player.item = ITEMS.PULSE_ORB;
      this.player.steer = 0.24;
      this.player.visualRoll = 0.12;

      const rivalLayout = [
        { dz: 2450, x: 0.32 },
        { dz: 3900, x: -0.34 },
        { dz: 6100, x: 0.18 },
        { dz: 1350, x: -0.58 },
        { dz: -950, x: 0.45 },
      ];
      let aiIdx = 0;
      for (const k of this.karts) {
        if (k.isPlayer) continue;
        const r = rivalLayout[aiIdx++];
        k.totalDistance = baseDist + r.dz;
        k.z = this.wrapZ(k.totalDistance);
        k.x = r.x;
        k.speed = 11700;
        k.lap = 2;
      }

      // Active glowing Pulse Orb clearly visible streaking in center-right lane toward VALKYRIE!
      this.projectiles.push({
        type: 'orb',
        ownerId: this.player.id,
        targetId: this.karts[0].id,
        z: this.wrapZ(this.player.z + 1320),
        x: 0.16,
        speed: 18200,
        ttl: 4.0,
        phase: 2.1,
      });

      // Glossy iridescent oil slick hazard clearly visible on road ahead
      this.hazards.push({
        type: 'slick',
        ownerId: this.karts[1].id,
        z: this.wrapZ(this.player.z + 1850),
        x: -0.22,
        ttl: 20,
      });

      // Crisp nitro boost trail sparks
      for (let i = 0; i < 24; i++) {
        this.particles.push({
          z: this.wrapZ(this.player.z - 40 - i * 20),
          x: this.player.x + (this.rng() - 0.5) * 0.16,
          y: 14 + (i % 5) * 9,
          vx: (i % 2 === 0 ? -0.35 : 0.35),
          vy: 42,
          vz: -2000,
          color: i % 2 === 0 ? '#20e3ff' : '#ffcf54',
          size: 3.2 + (i % 3) * 1.1,
          life: 0.42 - i * 0.009,
          maxLife: 0.5,
          isDust: false,
        });
      }

      this.triggerBanner('SOLAR BOOST!', 'PRISM SHIELD ACTIVE', '#20e3ff', 1.4);
      this.time = 18.6;
      this.updateRankings();
      this.syncCamera(0.016, true);
      this.camera.x = -0.1;
      return;
    }

    if (shotName === 'finish') {
      this.initRace('sunset-coastline', 'solaris-gold', seed + 7, 'RACING');
      // Crossing checkered line in 1st place just before gantry for dramatic framing!
      const finishDist = this.track.laps * this.track.trackLength - 580;
      this.raceTime = 112.48;

      this.player.totalDistance = finishDist;
      this.player.z = this.wrapZ(finishDist);
      this.player.x = 0.0;
      this.player.speed = 13200;
      this.player.lap = 3;
      this.player.bestLapTime = 36.14;
      this.player.finishTime = 112.48;
      this.player.finished = true;
      this.player.boostTimer = 0.9;
      this.player.boostPower = 1.2;

      const rivalFinishes = [
        { gap: -880, time: 113.21, best: 36.58, x: -0.44 },
        { gap: -1780, time: 114.09, best: 36.92, x: 0.46 },
        { gap: -2850, time: 115.64, best: 37.35, x: -0.24 },
        { gap: -4100, time: 117.12, best: 37.89, x: 0.34 },
        { gap: -5400, time: 118.85, best: 38.44, x: -0.52 },
      ];
      let aiIdx = 0;
      for (const k of this.karts) {
        if (k.isPlayer) continue;
        const rf = rivalFinishes[aiIdx++];
        k.totalDistance = finishDist + rf.gap;
        k.z = this.wrapZ(k.totalDistance);
        k.x = rf.x;
        k.speed = 11800;
        k.lap = 3;
        k.bestLapTime = rf.best;
        k.finishTime = rf.time;
        k.finished = true;
      }

      this.state = 'FINISHED';
      this.updateRankings();
      this.spawnConfettiBurst(130);
      for (let step = 0; step < 95; step++) {
        this.updateConfetti(0.032);
      }
      this.syncCamera(0.016, true);
    }
  }
}

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.--';
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  const cs = Math.floor((clamped * 100) % 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function ordinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
