// NOVA SWARM — synthesised sound effects. WebAudio oscillators and noise only;
// no audio files, so the game loads nothing over the network. Silent until the
// first user gesture unlocks the audio context.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = 0;
    this.musicStep = 0;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  tone(freq, duration, type, volume, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + duration);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  noise(duration, volume, lowpass) {
    if (!this.ctx || this.muted) return;
    try {
      const now = this.ctx.currentTime;
      const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
    } catch {
      // Audio is decoration; never let it break the game.
    }
  }

  shoot() {
    this.tone(880, 0.08, 'square', 0.08, 220);
  }

  explode(big) {
    this.noise(big ? 0.5 : 0.28, big ? 0.5 : 0.32, big ? 900 : 1400);
    this.tone(big ? 120 : 180, 0.3, 'sawtooth', 0.16, 40);
  }

  pickup() {
    this.tone(660, 0.07, 'sine', 0.16, 990);
  }

  hit() {
    this.noise(0.35, 0.45, 700);
    this.tone(220, 0.35, 'sawtooth', 0.22, 55);
  }

  bomb() {
    this.noise(0.9, 0.6, 500);
    this.tone(90, 0.8, 'sine', 0.4, 30);
  }

  waveHorn() {
    this.tone(196, 0.16, 'triangle', 0.2);
    setTimeout(() => this.tone(294, 0.22, 'triangle', 0.2), 140);
  }

  gameOver() {
    const notes = [392, 311, 262, 196];
    notes.forEach((freq, i) => {
      setTimeout(() => this.tone(freq, 0.32, 'triangle', 0.22), i * 190);
    });
  }

  extraLife() {
    [523, 659, 784].forEach((freq, i) => {
      setTimeout(() => this.tone(freq, 0.14, 'sine', 0.2), i * 90);
    });
  }

  // A quiet bass pulse that ticks along while playing; called once per second.
  musicTick() {
    if (!this.ctx || this.muted) return;
    const bass = [55, 55, 65.4, 49][this.musicStep % 4];
    this.musicStep += 1;
    this.tone(bass, 0.5, 'triangle', 0.07);
  }
}
