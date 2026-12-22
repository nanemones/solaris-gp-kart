// Solaris GP: Sunset Circuit — Pure Web Audio API Procedural Sound Engine

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.driftNoise = null;
    this.driftFilter = null;
    this.driftGain = null;
    this.muted = false;
    this.initialized = false;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.32;
      this.masterGain.connect(this.ctx.destination);

      // Continuous dual-oscillator kart engine synth
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 320;
      this.engineFilter.Q.value = 2.4;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 68;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 136;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc1.start();
      this.engineOsc2.start();

      // Continuous filtered white noise for drift tire screech
      const bufferSize = this.ctx.sampleRate * 1.5;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.driftNoise = this.ctx.createBufferSource();
      this.driftNoise.buffer = noiseBuffer;
      this.driftNoise.loop = true;

      this.driftFilter = this.ctx.createBiquadFilter();
      this.driftFilter.type = 'bandpass';
      this.driftFilter.frequency.value = 1350;
      this.driftFilter.Q.value = 3.5;

      this.driftGain = this.ctx.createGain();
      this.driftGain.gain.value = 0;

      this.driftNoise.connect(this.driftFilter);
      this.driftFilter.connect(this.driftGain);
      this.driftGain.connect(this.masterGain);
      this.driftNoise.start();

      this.initialized = true;
    } catch {
      this.initialized = false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.32, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  updateContinuous(speedRatio, isDrifting, driftTier, isBoosting, active) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const boostFreq = isBoosting ? 42 : 0;
    const baseFreq = 62 + speedRatio * 145 + boostFreq;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(280 + speedRatio * 880 + (isBoosting ? 480 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.14 + speedRatio * 0.14, now, 0.06);

    const screechTarget = isDrifting && speedRatio > 0.35 ? 0.09 + driftTier * 0.025 : 0;
    this.driftFilter.frequency.setTargetAtTime(1150 + driftTier * 260, now, 0.05);
    this.driftGain.gain.setTargetAtTime(screechTarget, now, 0.04);
  }

  playTone(freq, duration, type = 'triangle', volume = 0.25, slideTo = null) {
    if (!this.initialized || !this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCountdown(go = false) {
    if (go) {
      this.playTone(880, 0.42, 'sawtooth', 0.28, 1046);
      this.playTone(1318, 0.42, 'triangle', 0.22);
    } else {
      this.playTone(440, 0.2, 'triangle', 0.26);
    }
  }

  playHop() {
    this.playTone(190, 0.09, 'sine', 0.22, 390);
  }

  playDriftTier(tier) {
    const notes = [523, 659, 880];
    this.playTone(notes[Math.min(2, tier - 1)] || 523, 0.16, 'triangle', 0.24);
  }

  playBoost(power = 1) {
    this.playTone(220, 0.34, 'sawtooth', 0.24, 620 + power * 180);
    this.playTone(440, 0.26, 'sine', 0.16, 980);
  }

  playItemPickup() {
    this.playTone(587, 0.09, 'triangle', 0.22);
    setTimeout(() => this.playTone(784, 0.09, 'triangle', 0.22), 65);
    setTimeout(() => this.playTone(1046, 0.16, 'triangle', 0.24), 130);
  }

  playOrbLaunch() {
    this.playTone(760, 0.24, 'sawtooth', 0.22, 260);
  }

  playShield() {
    this.playTone(392, 0.18, 'sine', 0.22, 784);
    setTimeout(() => this.playTone(587, 0.22, 'triangle', 0.18, 1174), 70);
  }

  playSpinout() {
    this.playTone(360, 0.36, 'sawtooth', 0.26, 95);
  }

  playLap(finalLap = false) {
    const seq = finalLap ? [587, 740, 880, 1175] : [523, 659, 784];
    seq.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.16, 'triangle', 0.24), idx * 75);
    });
  }

  playVictory() {
    const fanfare = [523, 659, 784, 1046, 784, 1046, 1318];
    const delays = [0, 90, 180, 280, 420, 520, 650];
    fanfare.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, idx === fanfare.length - 1 ? 0.5 : 0.16, 'triangle', 0.26), delays[idx]);
    });
  }
}
