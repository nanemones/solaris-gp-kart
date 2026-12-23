// Solaris GP: Apex — Procedural Web Audio API Sound & Telemetry Synth Engine

export class SoundEngine {
  constructor() {
    this.ctx = null; this.master = null; this.muted = false; this.ready = false;
    this.musicTimer = 0; this.musicStep = 0;
  }

  unlock() {
    if (this.ready) { this.ctx?.state === 'suspended' && this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = this.ctx = new AC();
      this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.3; this.master.connect(ctx.destination);

      this.engGain = ctx.createGain(); this.engGain.gain.value = 0;
      this.engFlt = ctx.createBiquadFilter(); this.engFlt.type = 'lowpass'; this.engFlt.frequency.value = 340; this.engFlt.Q.value = 2.6;
      this.eng1 = ctx.createOscillator(); this.eng1.type = 'sawtooth'; this.eng1.frequency.value = 68;
      this.eng2 = ctx.createOscillator(); this.eng2.type = 'triangle'; this.eng2.frequency.value = 136;
      this.eng1.connect(this.engFlt); this.eng2.connect(this.engFlt); this.engFlt.connect(this.engGain); this.engGain.connect(this.master);
      this.eng1.start(); this.eng2.start();

      this.turbGain = ctx.createGain(); this.turbGain.gain.value = 0;
      this.turbOsc = ctx.createOscillator(); this.turbOsc.type = 'sine'; this.turbOsc.frequency.value = 520;
      this.turbOsc.connect(this.turbGain); this.turbGain.connect(this.master); this.turbOsc.start();

      const sz = ctx.sampleRate * 1.5, buf = ctx.createBuffer(1, sz, ctx.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < sz; i++) ch[i] = Math.random() * 2 - 1;
      this.driftSrc = ctx.createBufferSource(); this.driftSrc.buffer = buf; this.driftSrc.loop = true;
      this.driftFlt = ctx.createBiquadFilter(); this.driftFlt.type = 'bandpass'; this.driftFlt.frequency.value = 1400; this.driftFlt.Q.value = 3.8;
      this.driftGain = ctx.createGain(); this.driftGain.gain.value = 0;
      this.driftSrc.connect(this.driftFlt); this.driftFlt.connect(this.driftGain); this.driftGain.connect(this.master);
      this.driftSrc.start();
      this.ready = true;
    } catch { this.ready = false; }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.3, this.ctx.currentTime, 0.03);
    return this.muted;
  }

  updateContinuous(spd, drifting, tier, boosting, active, od = false) {
    if (!this.ready || this.ctx?.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (!active) { this.engGain.gain.setTargetAtTime(0, now, 0.08); this.turbGain.gain.setTargetAtTime(0, now, 0.08); this.driftGain.gain.setTargetAtTime(0, now, 0.06); return; }
    const base = 64 + spd * 148 + (od ? 68 : boosting ? 42 : 0);
    this.eng1.frequency.setTargetAtTime(base, now, 0.04);
    this.eng2.frequency.setTargetAtTime(base * 1.98, now, 0.04);
    this.engFlt.frequency.setTargetAtTime(300 + spd * 960 + (boosting ? 540 : 0), now, 0.05);
    this.engGain.gain.setTargetAtTime(0.13 + spd * 0.13, now, 0.06);
    this.turbOsc.frequency.setTargetAtTime(480 + spd * 420 + (od ? 260 : 0), now, 0.05);
    this.turbGain.gain.setTargetAtTime(od ? 0.085 : boosting ? 0.045 : 0, now, 0.06);
    this.driftFlt.frequency.setTargetAtTime(1180 + tier * 280, now, 0.05);
    this.driftGain.gain.setTargetAtTime(drifting && spd > 0.32 ? 0.085 + tier * 0.025 : 0, now, 0.04);

    if (!this.muted && spd > 0.25 && now >= this.musicTimer) {
      const f = [55, 55, 65.4, 55, 73.4, 73.4, 82.4, 65.4][this.musicStep++ % 8] * (od ? 1.5 : 1);
      this.playTone(f, 0.13, 'sawtooth', 0.042, f * 0.98);
      this.musicTimer = now + (od ? 0.145 : 0.175);
    }
  }

  playTone(f, dur, type = 'triangle', vol = 0.24, slide = null) {
    if (!this.ready || this.muted || this.ctx?.state !== 'running') return;
    const now = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, now);
    if (slide !== null) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), now + dur);
    g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + dur + 0.02);
  }

  playSeq(notes, step = 65, dur = 0.16, type = 'triangle', vol = 0.22) {
    notes.forEach((f, i) => setTimeout(() => this.playTone(f, dur, type, vol), i * step));
  }

  playCountdown(go = false) { go ? (this.playTone(880, 0.44, 'sawtooth', 0.26, 1046), this.playTone(1318, 0.44)) : this.playTone(440, 0.2); }
  playHop() { this.playTone(200, 0.09, 'sine', 0.2, 410); }
  playDriftTier(t) { this.playTone([523, 659, 880][Math.min(2, t - 1)] || 523, 0.16); }
  playBoost(p = 1) { this.playTone(230, 0.34, 'sawtooth', 0.22, 640 + p * 180); this.playTone(460, 0.26, 'sine', 0.15, 1020); }
  playShortcut() { this.playSeq([523, 659, 784, 1046], 45, 0.14); }
  playWarning() { this.playSeq([980, 1320], 95, 0.11, 'square', 0.16); }
  playApexGate() { this.playTone(659, 0.12, 'triangle', 0.22, 988); setTimeout(() => this.playTone(988, 0.2, 'sine', 0.2, 1318), 55); }
  playOverdrive() { [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => setTimeout(() => this.playTone(f, 0.55, 'sawtooth', 0.14, f * 1.25), i * 35)); }
  playItemPickup() { this.playSeq([587, 784, 1046], 60, 0.12); }
  playOrbLaunch() { this.playTone(780, 0.25, 'sawtooth', 0.2, 240); }
  playEmp() { this.playTone(180, 0.42, 'sawtooth', 0.26, 48); this.playTone(640, 0.28, 'sine', 0.18, 120); }
  playShield() { this.playTone(392, 0.18, 'sine', 0.2, 784); setTimeout(() => this.playTone(587, 0.22, 'triangle', 0.18, 1174), 65); }
  playSpinout() { this.playTone(360, 0.36, 'sawtooth', 0.24, 90); }
  playLap(fin = false) { this.playSeq(fin ? [587, 740, 880, 1175] : [523, 659, 784], 75); }
  playVictory() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.playTone(f, i === 6 ? 0.52 : 0.16, 'triangle', 0.24), [0, 90, 180, 280, 420, 520, 650][i])); }
}
