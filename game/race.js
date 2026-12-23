// Solaris GP: Apex — Race Loop, Championship Cup, Lap Validation & Showcase State Orchestrator

import { AI_ROSTER, PLAYER_LIVERIES, stepRivalAI } from './ai.js';
import { activateKartItem, ITEMS, rollComebackItem, stepItemEntities } from './items.js';
import { applyBoostImpulse, resolveKartCollisions, SINGLE_SPIN_DURATION, stepKartPhysics, wrapDeltaS } from './physics.js';
import { buildCircuitSpline, TRACK_DEFS } from './tracks.js';

export const TOTAL_LAPS = 3;
export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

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

export class RaceController {
  constructor(soundEngine = null) {
    this.sound = soundEngine;
    this.mode = 'cup';
    this.mirror = false;
    this.trackId = 0;
    this.liveryIndex = 0;
    this.phase = 'title';
    this.seed = 1;
    this.rng = createRng(1);

    this.track = buildCircuitSpline(0, false);
    this.karts = [];
    this.orbs = [];
    this.mines = [];
    this.empRings = [];
    this.events = [];
    this.banner = { text: '', sub: '', color: '#ffd24c', timer: 0 };
    this.incomingThreat = null;
    this.hadIncomingThreat = false;

    this.countdownTimer = 3.2;
    this.lastCountInt = 4;
    this.raceTime = 0;
    this.elapsedAnim = 0;
    this.cupStandings = {};
    this.isShowcase = false;
    this.showcaseType = null;

    this.setupRace(0, { phase: 'title' });
  }

  get player() {
    return this.karts[0];
  }

  setMode(mode) { this.mode = mode; }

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
        rim: liv.rim,
        num: liv.num,
      });
    }
  }

  resetCup() {
    this.cupStandings = { SOLARIS: 0 };
    for (const r of AI_ROSTER) this.cupStandings[r.name] = 0;
  }

  showBanner(text, sub = '', color = '#ffd24c', duration = 1.55) {
    this.banner = { text, sub, color, timer: duration };
  }

  setupRace(trackId, { phase = 'countdown', seed = 1, keepCup = false } = {}) {
    this.trackId = trackId % TRACK_DEFS.length;
    this.seed = seed;
    this.rng = createRng(seed * 997 + this.trackId * 31);
    this.track = buildCircuitSpline(this.trackId, this.mirror);
    this.phase = phase;
    this.countdownTimer = 3.2;
    this.lastCountInt = 4;
    this.raceTime = 0;
    this.orbs = [];
    this.mines = [];
    this.empRings = [];
    this.events = [];
    this.banner = { text: '', sub: '', color: '#ffd24c', timer: 0 };
    this.incomingThreat = null;
    this.hadIncomingThreat = false;
    this.isShowcase = false;
    this.showcaseType = null;

    if (!keepCup && this.mode === 'cup' && Object.keys(this.cupStandings).length === 0) {
      this.resetCup();
    }

    for (const c of this.track.itemCrates) c.respawnTimer = 0;

    const liv = PLAYER_LIVERIES[this.liveryIndex];
    const racers = this.mode === 'timetrial'
      ? [{ ...liv, id: 'player', name: 'SOLARIS', isPlayer: true, skill: 1.0, shortcutChance: 0 }]
      : [
          { ...liv, id: 'player', name: 'SOLARIS', isPlayer: true, skill: 1.0, shortcutChance: 0 },
          ...AI_ROSTER.map((r) => ({ ...r, isPlayer: false })),
        ];

    const len = this.track.totalLength;
    this.karts = racers.map((r, idx) => {
      const gridSlot = r.isPlayer ? (this.mode === 'timetrial' ? 0 : 5) : (idx <= 5 ? idx - 1 : idx);
      const row = Math.floor(gridSlot / 2);
      const col = gridSlot % 2;
      const startS = ((len - 9 - row * 6.8) % len + len) % len;
      const startD = (col === 0 ? -3.4 : 3.4) * (this.mirror ? -1 : 1);

      return {
        index: idx,
        id: r.id,
        name: r.name,
        isPlayer: r.isPlayer,
        primary: r.primary,
        secondary: r.secondary,
        accent: r.accent,
        helmet: r.helmet,
        rim: r.rim,
        num: r.num,
        skill: r.skill,
        shortcutChance: r.shortcutChance || 0,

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
        apexBonusActive: false,

        isDrifting: false,
        driftDir: 0,
        driftCharge: 0,
        driftTier: 0,
        boostTimer: 0,
        boostPower: 0,

        overdrive: this.mode === 'timetrial' ? 50 : 0,
        overdriveTimer: 0,
        slipstreamTarget: null,
        slipstreamAmount: 0,

        activeShortcut: null,
        shortcutT: 0,

        heldItem: this.mode === 'timetrial' && r.isPlayer ? 'SOLAR_SURGE' : null,
        itemCharges: this.mode === 'timetrial' && r.isPlayer ? 3 : 1,
        shieldTimer: 0,
        magnetTimer: 0,
        magnetTarget: null,
        spinTimer: 0,
        spinDuration: SINGLE_SPIN_DURATION,
        spinAngle: 0,
        invulnTimer: 0,
        lastGateId: -1,
        lastGateCooldown: 0,

        lap: 1,
        totalProgress: -9 - row * 6.8,
        position: gridSlot + 1,
        finished: false,
        finishTime: null,
        lapStartTime: 0,
        bestLap: Infinity,

        aiTargetD: startD,
        aiLaneTimer: 0.8 + this.rng() * 1.4,
        aiItemTimer: 1.5 + this.rng() * 2.5,
      };
    });

    this.updateStandings();
  }

  step(dt, input) {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.elapsedAnim += clampedDt;

    if (this.phase === 'title' || this.phase === 'paused') {
      if (this.sound) this.sound.updateContinuous(0, false, 0, false, false, false);
      return;
    }

    if (this.banner.timer > 0) this.banner.timer = Math.max(0, this.banner.timer - clampedDt);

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
        this.showBanner('GO!', 'SOLARIS GP: APEX', '#34d399', 1.15);
        if (this.sound) this.sound.playCountdown(true);
        if (input && input.up) {
          applyBoostImpulse(this.player, 0.9, 1.25, {
            race: this,
            label: 'SOLAR LAUNCH!',
            sub: '+20% OVERDRIVE',
            color: '#ffd24c',
            overdriveGain: 20,
          });
        }
      }
      if (this.sound) this.sound.updateContinuous(input && input.up ? 0.25 : 0.08, false, 0, false, true, false);
      return;
    }

    if (this.phase === 'racing' || this.phase === 'finished') {
      if (this.phase === 'racing') this.raceTime += clampedDt;

      for (const crate of this.track.itemCrates) {
        if (crate.respawnTimer > 0) crate.respawnTimer = Math.max(0, crate.respawnTimer - clampedDt);
      }

      for (const kart of this.karts) {
        const kInput = (kart.isPlayer && this.phase === 'racing') ? input : stepRivalAI(kart, clampedDt, this);
        if (kInput.useItem && kart.heldItem && kart.spinTimer <= 0) {
          activateKartItem(kart, this);
        }
        stepKartPhysics(kart, clampedDt, kInput, this);
      }

      resolveKartCollisions(this);
      stepItemEntities(clampedDt, this);
      this.updateStandings();

      const p = this.player;
      if (this.sound) {
        this.sound.updateContinuous(
          Math.min(1.25, p.speed / 92),
          p.isDrifting,
          p.driftTier,
          p.boostTimer > 0 || p.overdriveTimer > 0,
          this.phase === 'racing',
          p.overdriveTimer > 0
        );
      }
    }
  }

  onKartProgress(kart, prevS) {
    const len = this.track.totalLength;

    // Lap line validation
    if (prevS > len * 0.82 && kart.s < len * 0.18 && kart.totalProgress > len * 0.5) {
      const lapDuration = this.raceTime - kart.lapStartTime;
      if (kart.lap >= 1 && lapDuration > 5 && lapDuration < kart.bestLap) kart.bestLap = lapDuration;
      kart.lapStartTime = this.raceTime;
      kart.lap += 1;

      if (kart.lap > TOTAL_LAPS && !kart.finished) {
        kart.finished = true;
        kart.finishTime = this.raceTime;
        if (kart.isPlayer) this.onPlayerFinish();
      } else if (kart.isPlayer) {
        const finalLap = kart.lap === TOTAL_LAPS;
        this.showBanner(
          finalLap ? 'FINAL LAP!' : `LAP ${kart.lap} / ${TOTAL_LAPS}`,
          finalLap ? 'FIND THE SHORTCUTS!' : `BEST ${formatTime(kart.bestLap)}`,
          finalLap ? '#ff3dc8' : '#00f2ff',
          1.7
        );
        if (this.sound) this.sound.playLap(finalLap);
      }
    }

    // Track triggers: Boost Pads, Solar Apex Gates, Comeback Item Crates
    for (const pad of this.track.boostPads) {
      const ds = Math.abs(wrapDeltaS(kart.s, pad.s, len));
      if (ds < pad.length * 0.52 && Math.abs(kart.d - pad.d) < pad.width * 0.65 && kart.boostTimer < 0.7) {
        applyBoostImpulse(kart, 1.1, 1.38, { race: this, overdriveGain: 14 });
      }
    }

    for (const gate of this.track.apexGates) {
      const ds = Math.abs(wrapDeltaS(kart.s, gate.s, len));
      if (ds < 3.2 && (kart.lastGateId !== gate.id || kart.lastGateCooldown <= 0)) {
        kart.lastGateId = gate.id;
        kart.lastGateCooldown = 4.0;
        applyBoostImpulse(kart, 0.78, 1.26, {
          race: this,
          label: kart.overdrive + 28 >= 100 ? 'OVERDRIVE READY!' : 'APEX GATE!',
          sub: kart.overdrive + 28 >= 100 ? 'PRESS [F] FOR SOLAR OVERDRIVE' : '+28% SOLAR CORE',
          color: '#ffd24c',
          overdriveGain: 28,
        });
        if (kart.isPlayer && this.sound) this.sound.playApexGate();
      }
    }

    for (const crate of this.track.itemCrates) {
      if (crate.respawnTimer > 0) continue;
      const ds = Math.abs(wrapDeltaS(kart.s, crate.s, len));
      if (ds < 2.7 && Math.abs(kart.d - crate.d) < 2.2) {
        crate.respawnTimer = 4.5;
        if (!kart.heldItem) {
          const rolled = rollComebackItem(kart.position, this.karts.length, this.rng);
          kart.heldItem = rolled.itemId;
          kart.itemCharges = rolled.charges;
          if (kart.isPlayer) {
            const info = ITEMS[kart.heldItem];
            this.showBanner(
              rolled.charges > 1 ? `${info.name} ×${rolled.charges}` : info.name,
              info.desc.toUpperCase(),
              info.color,
              1.25
            );
            if (this.sound) this.sound.playItemPickup();
          }
        }
      }
    }
  }

  updateStandings() {
    const sorted = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
    sorted.forEach((k, idx) => { k.position = idx + 1; });
  }

  onPlayerFinish() {
    this.phase = 'finished';
    const totalTarget = this.track.totalLength * TOTAL_LAPS;
    for (const k of this.karts) {
      if (!k.finished) {
        const rem = Math.max(4, totalTarget - k.totalProgress);
        k.finishTime = this.raceTime + rem / Math.max(66, k.speed || 76);
        k.finished = true;
        if (!Number.isFinite(k.bestLap)) k.bestLap = (k.finishTime / TOTAL_LAPS) * (0.94 + this.rng() * 0.04);
      }
    }
    this.updateStandings();
    if (this.mode === 'cup') {
      for (const k of this.karts) {
        this.cupStandings[k.name] = (this.cupStandings[k.name] || 0) + (CUP_POINTS[k.position - 1] || 1);
      }
    }
    if (this.sound) this.sound.playVictory();
    this.events.push({ type: 'confetti' });
  }

  getStandings() {
    return [...this.karts].sort((a, b) => a.position - b.position);
  }

  // Deterministic high-craft showcase state builder engineered for the 4 contact-sheet frames
  applyShowcaseState(shotName, seed = 1) {
    this.isShowcase = true;
    this.showcaseType = shotName;
    this.mode = 'cup';
    this.mirror = false;

    if (shotName === 'grid') {
      // COVER (1-grid.jpg): Sunset Marina Viaduct Grid Launch!
      // All 8 sculpted color-distinct karts launching under green SOLARIS GP gantry,
      // glowing '?' item boxes AND golden '» SHORTCUT »' jump ramp visible right ahead!
      this.setupRace(0, { phase: 'racing', seed });
      this.raceTime = 0.42;
      this.elapsedAnim = 4.2;
      const len = this.track.totalLength;

      const slots = [
        { kIdx: 1, sOff: -3.2, d: -3.4, spd: 58 },
        { kIdx: 2, sOff: -6.2, d: 3.4, spd: 56 },
        { kIdx: 3, sOff: -10.0, d: -3.4, spd: 55 },
        { kIdx: 4, sOff: -12.8, d: 3.8, spd: 54 },
        { kIdx: 0, sOff: -16.2, d: -0.6, spd: 64 }, // Player centered cleanly in 5TH / 8 launching into the pack!
        { kIdx: 5, sOff: -18.5, d: 4.8, spd: 52 },
        { kIdx: 6, sOff: -28.0, d: -3.6, spd: 50 },
        { kIdx: 7, sOff: -31.0, d: 3.6, spd: 49 },
      ];
      for (const sl of slots) {
        const k = this.karts[sl.kIdx];
        k.s = ((len + sl.sOff) % len + len) % len;
        k.d = sl.d;
        k.speed = sl.spd;
        k.totalProgress = sl.sOff;
        k.boostTimer = sl.kIdx === 0 ? 0.6 : 0;
      }
      this.player.overdrive = 28;
      this.player.heldItem = null;
      // Keep the SOLARIS GP gantry sign 100% unobstructed on the cover!
      this.banner = { text: '', sub: '', color: '#34d399', timer: 0 };
      this.updateStandings();
    } else if (shotName === 'drift') {
      // Bottom-Left (2-drift.jpg): Neon Rain Expressway — Tier-3 Intent Drift carving onto glowing Neon Shortcut Ramp!
      this.setupRace(1, { phase: 'racing', seed });
      const len = this.track.totalLength;
      const sc = this.track.shortcuts[0]; // Neon Skyway Ramp at entryFrac 0.215
      const baseS = ((sc.entryS - 18.0) % len + len) % len;
      this.raceTime = 54.82;
      this.elapsedAnim = 12.4;

      const placements = [
        { kIdx: 0, ds: 0.0, d: -2.2, speed: 105, lap: 2, drift: true, dir: -1, tier: 3, od: 86, item: 'SOLAR_SURGE' },
        { kIdx: 1, ds: 12.5, d: 3.4, speed: 95, lap: 2, drift: true, dir: -1, tier: 2, od: 50, item: null }, // Rival taking outer wide line!
        { kIdx: 2, ds: -9.5, d: 2.6, speed: 92, lap: 2, drift: true, dir: -1, tier: 2, od: 40, item: null },
        { kIdx: 3, ds: 24.0, d: 4.0, speed: 90, lap: 2, drift: false, dir: 0, tier: 0, od: 30, item: null },
        { kIdx: 4, ds: -19.0, d: -2.0, speed: 88, lap: 2, drift: false, dir: 0, tier: 0, od: 20, item: null },
        { kIdx: 5, ds: -30.0, d: 1.5, speed: 86, lap: 2, drift: false, dir: 0, tier: 0, od: 20, item: null },
        { kIdx: 6, ds: -42.0, d: -1.8, speed: 85, lap: 2, drift: false, dir: 0, tier: 0, od: 10, item: null },
        { kIdx: 7, ds: -54.0, d: 1.0, speed: 84, lap: 2, drift: false, dir: 0, tier: 0, od: 10, item: null },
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
        k.driftCharge = p.tier === 3 ? 2.55 : 1.5;
        k.visualYaw = p.drift ? p.dir * 0.38 : 0;
        k.bodyRoll = p.drift ? -p.dir * 0.15 : 0;
        k.steerAngle = p.drift ? p.dir * 0.44 : 0;
        k.overdrive = p.od;
        k.heldItem = p.item;
        k.boostTimer = p.kIdx === 0 ? 0.6 : 0;
        k.slipstreamTarget = p.kIdx === 0 ? 1 : null;
        k.slipstreamAmount = p.kIdx === 0 ? 0.92 : 0;
      }
      this.banner = { text: 'ULTRA DRIFT!', sub: 'APEX SHORTCUT LINE', color: '#ff3dc8', timer: 1.2 };
      this.updateStandings();
    } else if (shotName === 'items') {
      // Bottom-Center (3-items.jpg): Caldera Magma Run — Uncluttered Comeback Boost + Telegraphed Pulse Orb + Exact 360° Single-Spin Hit!
      this.setupRace(3, { phase: 'racing', seed });
      const len = this.track.totalLength;
      const crateS = len * 0.33;
      const baseS = ((crateS - 23.0) % len + len) % len;
      this.raceTime = 78.41;
      this.elapsedAnim = 18.6;

      const placements = [
        { kIdx: 0, ds: 0.0, d: -1.4, speed: 120, lap: 2, boost: 1.4, od: 92, item: 'SOLAR_SURGE', spin: 0 },
        { kIdx: 1, ds: 13.8, d: 2.2, speed: 52, lap: 2, boost: 0, od: 40, item: null, spin: 0.45 }, // VALKYRIE mid-360° single spin with orbiting stars!
        { kIdx: 2, ds: 25.0, d: -2.8, speed: 91, lap: 2, boost: 0, od: 35, item: null, spin: 0 },
        { kIdx: 3, ds: -10.5, d: 3.2, speed: 92, lap: 2, boost: 0.4, od: 30, item: null, spin: 0 },
        { kIdx: 4, ds: -21.0, d: -2.4, speed: 89, lap: 2, boost: 0, od: 20, item: null, spin: 0 },
        { kIdx: 5, ds: -32.0, d: 2.2, speed: 88, lap: 2, boost: 0, od: 20, item: null, spin: 0 },
        { kIdx: 6, ds: -43.0, d: -2.0, speed: 86, lap: 2, boost: 0, od: 10, item: null, spin: 0 },
        { kIdx: 7, ds: -55.0, d: 1.5, speed: 84, lap: 2, boost: 0, od: 10, item: null, spin: 0 },
      ];
      for (const p of placements) {
        const k = this.karts[p.kIdx];
        k.s = ((baseS + p.ds) % len + len) % len;
        k.d = p.d;
        k.speed = p.speed;
        k.lap = p.lap;
        k.totalProgress = len + baseS + p.ds;
        k.overdrive = p.od;
        k.overdriveTimer = 0; // Keep player kart 100% clean & unobstructed!
        k.shieldTimer = 0;
        k.boostTimer = p.boost;
        k.boostPower = 1.52;
        k.heldItem = p.item;
        k.itemCharges = p.kIdx === 0 ? 2 : 1;
        k.spinTimer = p.spin;
        k.spinDuration = SINGLE_SPIN_DURATION;
        k.spinAngle = p.spin > 0 ? Math.PI * 0.72 : 0;
      }

      // Telegraphed dual-ring homing Pulse Orb arcing visibly toward rival #2 ahead!
      this.orbs = [
        {
          id: 901,
          ownerIndex: 0,
          targetIndex: 2,
          s: (baseS + 14.5) % len,
          d: -2.0,
          speed: 135,
          life: 4.5,
        },
      ];
      // Crisp glowing Cryo Mine crystal hazard on right lane
      this.mines = [
        {
          id: 902,
          ownerIndex: 2,
          s: (baseS + 11.5) % len,
          d: 5.5,
          life: 16.0,
        },
      ];
      // Show live incoming telegraph pill in HUD so item telegraphing is visibly clear!
      this.incomingThreat = {
        type: 'PULSE_ORB',
        label: '! INCOMING ORB',
        dist: 18,
        color: '#00f2ff',
      };
      this.banner = { text: 'COMEBACK BOOST!', sub: 'PULSE ORB HIT • 360° SPIN', color: '#ffd24c', timer: 1.5 };
      this.updateStandings();
    } else if (shotName === 'finish') {
      // Bottom-Right (4-finish.jpg): Alpine Aurora Pass — Crossing Checkered Finish Line in 1ST PLACE under GLSL Aurora & Confetti!
      this.setupRace(2, { phase: 'finished', seed });
      this.resetCup();
      const len = this.track.totalLength;
      this.raceTime = 114.68;
      this.elapsedAnim = 24.0;

      const times = [114.68, 116.12, 117.45, 118.88, 120.04, 121.52, 123.19, 125.06];
      const bests = [36.92, 37.41, 37.88, 38.25, 38.67, 39.10, 39.58, 40.12];
      // Player kart placed right on the front edge of the checkered finish line so tiles + aurora + kart shine cleanly!
      const offsets = [1.8, -7.5, -14.5, -22.0, -30.0, -38.0, -46.0, -54.0];
      const lanes = [-1.4, 3.2, -4.2, 2.2, -2.5, 4.0, -1.0, 1.5];

      this.karts.forEach((k, idx) => {
        k.s = ((offsets[idx] % len) + len) % len;
        k.d = lanes[idx];
        k.speed = 92;
        k.lap = TOTAL_LAPS;
        k.totalProgress = len * TOTAL_LAPS + offsets[idx];
        k.finished = true;
        k.finishTime = times[idx];
        k.bestLap = bests[idx];
        k.position = idx + 1;
        k.boostTimer = idx === 0 ? 1.4 : 0;
        k.overdriveTimer = 0; // Keep sculpted winning kart 100% crisp & unobstructed crossing the checkered line!
        k.shieldTimer = 0;
        k.overdrive = idx === 0 ? 100 : 40;
        this.cupStandings[k.name] = (CUP_POINTS[idx] || 1) + (idx === 0 ? 30 : Math.max(4, 24 - idx * 3));
      });
      this.events.push({ type: 'confetti' });
    }
  }
}
