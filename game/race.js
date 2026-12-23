// Solaris GP: Apex — Race Loop, Championship Cup, Time Trial Ghost Recorder & Showcase States

import { AI_ROSTER, PLAYER_LIVERIES, stepRivalAI } from './ai.js';
import { activateKartItem, ITEMS, rollComebackItem, stepItemEntities } from './items.js';
import { applyBoostImpulse, resolveKartCollisions, SINGLE_SPIN_DURATION, stepKartPhysics, wrapDeltaS } from './physics.js';
import { buildCircuitSpline, TRACK_DEFS } from './tracks.js';

export const TOTAL_LAPS = 3;
export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

const createRng = (seed) => {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--:--.--';
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60), cs = Math.floor((sec * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function ordinal(n) {
  const s = ['TH', 'ST', 'ND', 'RD'], v = n % 100;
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
    this.ghostLap = [];
    this.currentLapRecording = [];
    this.ghostSampleTimer = 0;
    this.setupRace(0, { phase: 'title' });
  }

  get player() { return this.karts[0]; }
  setMode(mode) { this.mode = mode; }
  setMirror(mirror) { this.mirror = !!mirror; this.setupRace(this.trackId, { phase: this.phase === 'title' ? 'title' : 'countdown' }); }

  setLivery(idx) {
    this.liveryIndex = idx % PLAYER_LIVERIES.length;
    if (this.karts[0]) {
      const l = PLAYER_LIVERIES[this.liveryIndex];
      Object.assign(this.karts[0], { primary: l.primary, secondary: l.secondary, accent: l.accent, helmet: l.helmet, rim: l.rim, num: l.num });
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
    this.orbs = []; this.mines = []; this.empRings = []; this.events = [];
    this.banner = { text: '', sub: '', color: '#ffd24c', timer: 0 };
    this.incomingThreat = null; this.hadIncomingThreat = false;
    this.isShowcase = false; this.showcaseType = null;
    this.currentLapRecording = []; this.ghostSampleTimer = 0;

    if (!keepCup && this.mode === 'cup' && Object.keys(this.cupStandings).length === 0) this.resetCup();
    for (const c of this.track.itemCrates) c.respawnTimer = 0;

    const liv = PLAYER_LIVERIES[this.liveryIndex];
    const pObj = { ...liv, id: 'player', name: 'SOLARIS', isPlayer: true, skill: 1.0, shortcutChance: 0 };
    const racers = this.mode === 'timetrial' ? [pObj] : [pObj, ...AI_ROSTER.map((r) => ({ ...r, isPlayer: false }))];
    const len = this.track.totalLength;

    this.karts = racers.map((r, idx) => {
      const slot = r.isPlayer ? (this.mode === 'timetrial' ? 0 : 5) : (idx <= 5 ? idx - 1 : idx);
      const row = Math.floor(slot / 2), col = slot % 2;
      const startS = ((len - 9 - row * 6.8) % len + len) % len;
      const startD = (col === 0 ? -3.4 : 3.4) * (this.mirror ? -1 : 1);
      return {
        index: idx, ...r, s: startS, d: startD, h: 0, vy: 0, speed: 0, lateralVel: 0, steerAngle: 0, visualYaw: 0, bodyRoll: 0, wheelSpin: 0,
        apexBonusActive: false, isDrifting: false, driftDir: 0, driftCharge: 0, driftTier: 0, boostTimer: 0, boostPower: 0,
        overdrive: this.mode === 'timetrial' ? 50 : 0, overdriveTimer: 0, slipstreamTarget: null, slipstreamAmount: 0,
        activeShortcut: null, shortcutT: 0,
        heldItem: this.mode === 'timetrial' && r.isPlayer ? 'SOLAR_SURGE' : null,
        itemCharges: this.mode === 'timetrial' && r.isPlayer ? 3 : 1,
        shieldTimer: 0, magnetTimer: 0, magnetTarget: null, spinTimer: 0, spinDuration: SINGLE_SPIN_DURATION, spinAngle: 0, invulnTimer: 0,
        lastGateId: -1, lastGateCooldown: 0, lap: 1, totalProgress: -9 - row * 6.8, position: slot + 1,
        finished: false, finishTime: null, lapStartTime: 0, bestLap: Infinity,
        aiTargetD: startD, aiLaneTimer: 0.8 + this.rng() * 1.4, aiItemTimer: 1.5 + this.rng() * 2.5,
      };
    });
    this.updateStandings();
  }

  step(dt, input) {
    const cDt = Math.min(0.05, Math.max(0.001, dt));
    this.elapsedAnim += cDt;
    if (this.phase === 'title' || this.phase === 'paused') {
      if (this.sound) this.sound.updateContinuous(0, false, 0, false, false, false);
      return;
    }
    if (this.banner.timer > 0) this.banner.timer = Math.max(0, this.banner.timer - cDt);

    if (this.phase === 'countdown') {
      this.countdownTimer -= cDt;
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
        if (input?.up) applyBoostImpulse(this.player, 0.9, 1.25, { race: this, label: 'SOLAR LAUNCH!', sub: '+20% OVERDRIVE', color: '#ffd24c', overdriveGain: 20 });
      }
      if (this.sound) this.sound.updateContinuous(input?.up ? 0.25 : 0.08, false, 0, false, true, false);
      return;
    }

    if (this.phase === 'racing' || this.phase === 'finished') {
      if (this.phase === 'racing') this.raceTime += cDt;
      for (const c of this.track.itemCrates) if (c.respawnTimer > 0) c.respawnTimer = Math.max(0, c.respawnTimer - cDt);
      for (const kart of this.karts) {
        const kIn = (kart.isPlayer && this.phase === 'racing') ? input : stepRivalAI(kart, cDt, this);
        if (kIn.useItem && kart.heldItem && kart.spinTimer <= 0) activateKartItem(kart, this);
        stepKartPhysics(kart, cDt, kIn, this);
      }
      resolveKartCollisions(this);
      stepItemEntities(cDt, this);
      this.updateStandings();

      if (this.mode === 'timetrial' && this.phase === 'racing') {
        this.ghostSampleTimer += cDt;
        if (this.ghostSampleTimer >= 0.08) {
          this.ghostSampleTimer = 0;
          this.currentLapRecording.push({ t: this.raceTime - this.player.lapStartTime, s: this.player.s, d: this.player.d });
        }
      }
      const p = this.player;
      if (this.sound) this.sound.updateContinuous(Math.min(1.25, p.speed / 92), p.isDrifting, p.driftTier, p.boostTimer > 0 || p.overdriveTimer > 0, this.phase === 'racing', p.overdriveTimer > 0);
    }
  }

  onKartProgress(kart, prevS) {
    const len = this.track.totalLength;
    if (prevS > len * 0.82 && kart.s < len * 0.18 && kart.totalProgress > len * 0.5) {
      const lapDur = this.raceTime - kart.lapStartTime;
      if (kart.lap >= 1 && lapDur > 5 && lapDur < kart.bestLap) {
        kart.bestLap = lapDur;
        if (kart.isPlayer && this.mode === 'timetrial' && this.currentLapRecording.length > 10) this.ghostLap = this.currentLapRecording.slice();
      }
      if (kart.isPlayer) this.currentLapRecording = [];
      kart.lapStartTime = this.raceTime;
      kart.lap += 1;
      if (kart.lap > TOTAL_LAPS && !kart.finished) {
        kart.finished = true; kart.finishTime = this.raceTime;
        if (kart.isPlayer) this.onPlayerFinish();
      } else if (kart.isPlayer) {
        const fin = kart.lap === TOTAL_LAPS;
        this.showBanner(fin ? 'FINAL LAP!' : `LAP ${kart.lap} / ${TOTAL_LAPS}`, fin ? 'FIND THE SHORTCUTS!' : `BEST ${formatTime(kart.bestLap)}`, fin ? '#ff3dc8' : '#00f2ff', 1.7);
        if (this.sound) this.sound.playLap(fin);
      }
    }

    for (const pad of this.track.boostPads) {
      if (Math.abs(wrapDeltaS(kart.s, pad.s, len)) < pad.length * 0.52 && Math.abs(kart.d - pad.d) < pad.width * 0.65 && kart.boostTimer < 0.7) {
        applyBoostImpulse(kart, 1.1, 1.38, { race: this, overdriveGain: 14 });
      }
    }
    for (const gate of this.track.apexGates) {
      if (Math.abs(wrapDeltaS(kart.s, gate.s, len)) < 3.2 && (kart.lastGateId !== gate.id || kart.lastGateCooldown <= 0)) {
        kart.lastGateId = gate.id; kart.lastGateCooldown = 4;
        const ready = kart.overdrive + 28 >= 100;
        applyBoostImpulse(kart, 0.78, 1.26, { race: this, label: ready ? 'OVERDRIVE READY!' : 'APEX GATE!', sub: ready ? 'PRESS [F] FOR SOLAR OVERDRIVE' : '+28% SOLAR CORE', color: '#ffd24c', overdriveGain: 28 });
        if (kart.isPlayer && this.sound) this.sound.playApexGate();
      }
    }
    for (const crate of this.track.itemCrates) {
      if (crate.respawnTimer <= 0 && Math.abs(wrapDeltaS(kart.s, crate.s, len)) < 2.7 && Math.abs(kart.d - crate.d) < 2.2) {
        crate.respawnTimer = 4.5;
        if (!kart.heldItem) {
          const r = rollComebackItem(kart.position, this.karts.length, this.rng);
          kart.heldItem = r.itemId; kart.itemCharges = r.charges;
          if (kart.isPlayer) {
            const info = ITEMS[kart.heldItem];
            this.showBanner(r.charges > 1 ? `${info.name} ×${r.charges}` : info.name, info.desc.toUpperCase(), info.color, 1.25);
            if (this.sound) this.sound.playItemPickup();
          }
        }
      }
    }
  }

  updateStandings() {
    [...this.karts].sort((a, b) => (a.finished && b.finished ? a.finishTime - b.finishTime : a.finished ? -1 : b.finished ? 1 : b.totalProgress - a.totalProgress))
      .forEach((k, i) => { k.position = i + 1; });
  }

  onPlayerFinish() {
    this.phase = 'finished';
    const target = this.track.totalLength * TOTAL_LAPS;
    for (const k of this.karts) if (!k.finished) {
      k.finishTime = this.raceTime + Math.max(4, target - k.totalProgress) / Math.max(66, k.speed || 76);
      k.finished = true;
      if (!Number.isFinite(k.bestLap)) k.bestLap = (k.finishTime / TOTAL_LAPS) * (0.94 + this.rng() * 0.04);
    }
    this.updateStandings();
    if (this.mode === 'cup') for (const k of this.karts) this.cupStandings[k.name] = (this.cupStandings[k.name] || 0) + (CUP_POINTS[k.position - 1] || 1);
    if (this.sound) this.sound.playVictory();
    this.events.push({ type: 'confetti' });
  }

  getStandings() { return [...this.karts].sort((a, b) => a.position - b.position); }

  getGhostSample() {
    if (this.mode !== 'timetrial' || this.phase !== 'racing' || this.ghostLap.length < 2) return null;
    const lapT = this.raceTime - this.player.lapStartTime, rec = this.ghostLap;
    for (let i = 0; i < rec.length - 1; i++) {
      if (lapT >= rec[i].t && lapT <= rec[i + 1].t) {
        const a = (lapT - rec[i].t) / Math.max(0.001, rec[i + 1].t - rec[i].t);
        return { s: rec[i].s + (rec[i + 1].s - rec[i].s) * a, d: rec[i].d + (rec[i + 1].d - rec[i].d) * a };
      }
    }
    return rec[rec.length - 1];
  }

  applyShowcaseState(shotName, seed = 1) {
    this.isShowcase = true; this.showcaseType = shotName; this.mode = 'cup'; this.mirror = false;
    const setPos = (k, s, d, spd, prog) => { const len = this.track.totalLength; k.s = ((s % len) + len) % len; k.d = d; k.speed = spd; k.totalProgress = prog; };

    if (shotName === 'grid') {
      this.setupRace(0, { phase: 'racing', seed }); this.raceTime = 0.42; this.elapsedAnim = 4.2;
      const len = this.track.totalLength;
      [[1, -3.2, -3.4, 58], [2, -6.2, 3.4, 56], [3, -10, -3.4, 55], [4, -12.8, 3.8, 54], [0, -16.2, -0.6, 64], [5, -18.5, 4.8, 52], [6, -28, -3.6, 50], [7, -31, 3.6, 49]]
        .forEach(([i, so, d, spd]) => { setPos(this.karts[i], len + so, d, spd, so); this.karts[i].boostTimer = i === 0 ? 0.6 : 0; });
      this.player.overdrive = 28; this.banner = { text: '', sub: '', color: '#34d399', timer: 0 };
      this.updateStandings();
    } else if (shotName === 'drift') {
      this.setupRace(1, { phase: 'racing', seed }); this.raceTime = 54.82; this.elapsedAnim = 12.4;
      const len = this.track.totalLength, baseS = ((this.track.shortcuts[0].entryS - 18) % len + len) % len;
      [[0, 0, -2.2, 105, -1, 3, 86, 'SOLAR_SURGE'], [1, 12.5, 3.4, 95, -1, 2, 50, null], [2, -9.5, 2.6, 92, -1, 2, 40, null], [3, 24, 4, 90, 0, 0, 30, null], [4, -19, -2, 88, 0, 0, 20, null], [5, -30, 1.5, 86, 0, 0, 20, null], [6, -42, -1.8, 85, 0, 0, 10, null], [7, -54, 1, 84, 0, 0, 10, null]]
        .forEach(([i, ds, d, spd, dir, tier, od, item]) => {
          const k = this.karts[i]; setPos(k, baseS + ds, d, spd, len + baseS + ds); k.lap = 2;
          k.isDrifting = tier > 0; k.driftDir = dir; k.driftTier = tier; k.driftCharge = tier === 3 ? 2.55 : 1.5;
          k.visualYaw = dir * 0.38; k.bodyRoll = -dir * 0.15; k.steerAngle = dir * 0.44; k.overdrive = od; k.heldItem = item;
          k.boostTimer = i === 0 ? 0.6 : 0; k.slipstreamTarget = i === 0 ? 1 : null; k.slipstreamAmount = i === 0 ? 0.92 : 0;
        });
      this.banner = { text: 'ULTRA DRIFT!', sub: 'APEX SHORTCUT LINE', color: '#ff3dc8', timer: 1.2 };
      this.updateStandings();
    } else if (shotName === 'items') {
      this.setupRace(3, { phase: 'racing', seed }); this.raceTime = 78.41; this.elapsedAnim = 18.6;
      const len = this.track.totalLength, baseS = ((len * 0.33 - 23) % len + len) % len;
      [[0, 0, -1.4, 120, 1.4, 92, 'SOLAR_SURGE', 0], [1, 13.8, 2.2, 52, 0, 40, null, 0.45], [2, 25, -2.8, 91, 0, 35, null, 0], [3, -10.5, 3.2, 92, 0.4, 30, null, 0], [4, -21, -2.4, 89, 0, 20, null, 0], [5, -32, 2.2, 88, 0, 20, null, 0], [6, -43, -2, 86, 0, 10, null, 0], [7, -55, 1.5, 84, 0, 10, null, 0]]
        .forEach(([i, ds, d, spd, bst, od, item, spin]) => {
          const k = this.karts[i]; setPos(k, baseS + ds, d, spd, len + baseS + ds); k.lap = 2;
          k.boostTimer = bst; k.boostPower = 1.52; k.overdrive = od; k.heldItem = item; k.itemCharges = i === 0 ? 2 : 1;
          k.spinTimer = spin; k.spinDuration = SINGLE_SPIN_DURATION; k.spinAngle = spin > 0 ? Math.PI * 0.72 : 0;
        });
      this.orbs = [{ id: 901, ownerIndex: 0, targetIndex: 2, s: (baseS + 14.5) % len, d: -2, speed: 135, life: 4.5 }];
      this.mines = [{ id: 902, ownerIndex: 2, s: (baseS + 11.5) % len, d: 5.5, life: 16 }];
      this.incomingThreat = { type: 'PULSE_ORB', label: '! INCOMING ORB', dist: 18, color: '#00f2ff' };
      this.banner = { text: 'COMEBACK BOOST!', sub: 'PULSE ORB HIT • 360° SPIN', color: '#ffd24c', timer: 1.5 };
      this.updateStandings();
    } else if (shotName === 'finish') {
      this.setupRace(2, { phase: 'finished', seed }); this.resetCup(); this.raceTime = 114.68; this.elapsedAnim = 24;
      const len = this.track.totalLength;
      const times = [114.68, 116.12, 117.45, 118.88, 120.04, 121.52, 123.19, 125.06];
      const bests = [36.92, 37.41, 37.88, 38.25, 38.67, 39.10, 39.58, 40.12];
      const offs = [-17.5, -26.5, -33.5, -41, -48.5, -56, -64, -72], lanes = [-2.2, 3.2, -4.2, 2.2, -2.5, 4, -1, 1.5];
      this.karts.forEach((k, i) => {
        setPos(k, offs[i], lanes[i], 92, len * TOTAL_LAPS + offs[i]);
        k.lap = TOTAL_LAPS; k.finished = true; k.finishTime = times[i]; k.bestLap = bests[i]; k.position = i + 1;
        k.boostTimer = i === 0 ? 1.4 : 0; k.overdrive = i === 0 ? 100 : 40;
        this.cupStandings[k.name] = (CUP_POINTS[i] || 1) + (i === 0 ? 30 : Math.max(4, 24 - i * 3));
      });
      this.events.push({ type: 'confetti' });
    }
  }
}
