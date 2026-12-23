// Solaris GP: Overdrive — Pure Web Audio API Procedural Sound & Synth Engine

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.turboOsc = null;
    this.turboGain = null;
    this.driftNoise = null;
    this.driftFilter = null;
    this.driftGain = null;
    this.muted = false;
    this.initialized = false;
    this.musicTimer = 0;
    this.musicStep = 0;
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
      this.masterGain.gain.value = this.muted ? 0 : 0.3;
      this.masterGain.connect(this.ctx.destination);

      // Dual-oscillator RPM kart engine synth
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 340;
      this.engineFilter.Q.value = 2.6;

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

      // High-tech solar turbine whine for Overdrive & turbo boosts
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.value = 0.0;
      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 520;
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.masterGain);
      this.turboOsc.start();

      // Filtered white noise for drift tire screech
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
      this.driftFilter.frequency.value = 1400;
      this.driftFilter.Q.value = 3.8;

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
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.3, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  updateContinuous(speedRatio, isDrifting, driftTier, isBoosting, active, isOverdrive = false) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.turboGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const boostFreq = isOverdrive ? 68 : (isBoosting ? 42 : 0);
    const baseFreq = 64 + speedRatio * 148 + boostFreq;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(300 + speedRatio * 960 + (isBoosting ? 540 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.13 + speedRatio * 0.13, now, 0.06);

    const turboTarget = isOverdrive ? 0.085 : (isBoosting ? 0.045 : 0.0);
    this.turboOsc.frequency.setTargetAtTime(480 + speedRatio * 420 + (isOverdrive ? 260 : 0), now, 0.05);
    this.turboGain.gain.setTargetAtTime(turboTarget, now, 0.06);

    const screechTarget = isDrifting && speedRatio > 0.32 ? 0.085 + driftTier * 0.025 : 0;
    this.driftFilter.frequency.setTargetAtTime(1180 + driftTier * 280, now, 0.05);
    this.driftGain.gain.setTargetAtTime(screechTarget, now, 0.04);

    // Subtle procedural synthwave bass pulse while actively racing
    if (!this.muted && speedRatio > 0.25) {
      if (now >= this.musicTimer) {
        const bassNotes = [55, 55, 65.4, 55, 73.4, 73.4, 82.4, 65.4];
        const freq = bassNotes[this.musicStep % bassNotes.length] * (isOverdrive ? 1.5 : 1.0);
        this.playTone(freq, 0.13, 'sawtooth', 0.045, freq * 0.98);
        this.musicStep++;
        this.musicTimer = now + (isOverdrive ? 0.145 : 0.175);
      }
    }
  }

  playTone(freq, duration, type = 'triangle', volume = 0.24, slideTo = null) {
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
      this.playTone(880, 0.44, 'sawtooth', 0.26, 1046);
      this.playTone(1318, 0.44, 'triangle', 0.22);
    } else {
      this.playTone(440, 0.2, 'triangle', 0.24);
    }
  }

  playHop() {
    this.playTone(200, 0.09, 'sine', 0.2, 410);
  }

  playDriftTier(tier) {
    const notes = [523, 659, 880];
    this.playTone(notes[Math.min(2, tier - 1)] || 523, 0.16, 'triangle', 0.22);
  }

  playBoost(power = 1) {
    this.playTone(230, 0.34, 'sawtooth', 0.22, 640 + power * 180);
    this.playTone(460, 0.26, 'sine', 0.15, 1020);
  }

  playApexGate() {
    this.playTone(659, 0.12, 'triangle', 0.22, 988);
    setTimeout(() => this.playTone(988, 0.2, 'sine', 0.2, 1318), 55);
  }

  playOverdrive() {
    const chord = [261.6, 329.6, 392.0, 523.3, 659.3];
    chord.forEach((f, i) => {
      setTimeout(() => this.playTone(f, 0.55, 'sawtooth', 0.14, f * 1.25), i * 35);
    });
  }

  playItemPickup() {
    this.playTone(587, 0.09, 'triangle', 0.2);
    setTimeout(() => this.playTone(784, 0.09, 'triangle', 0.2), 60);
    setTimeout(() => this.playTone(1046, 0.16, 'triangle', 0.22), 120);
  }

  playOrbLaunch() {
    this.playTone(780, 0.25, 'sawtooth', 0.2, 240);
  }

  playEmp() {
    this.playTone(180, 0.42, 'sawtooth', 0.26, 48);
    this.playTone(640, 0.28, 'sine', 0.18, 120);
  }

  playShield() {
    this.playTone(392, 0.18, 'sine', 0.2, 784);
    setTimeout(() => this.playTone(587, 0.22, 'triangle', 0.18, 1174), 65);
  }

  playSpinout() {
    this.playTone(360, 0.36, 'sawtooth', 0.24, 90);
  }

  playLap(finalLap = false) {
    const seq = finalLap ? [587, 740, 880, 1175] : [523, 659, 784];
    seq.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.16, 'triangle', 0.22), idx * 75);
    });
  }

  playVictory() {
    const fanfare = [523, 659, 784, 1046, 784, 1046, 1318];
    const delays = [0, 90, 180, 280, 420, 520, 650];
    fanfare.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, idx === fanfare.length - 1 ? 0.52 : 0.16, 'triangle', 0.24), delays[idx]);
    });
  }
}
