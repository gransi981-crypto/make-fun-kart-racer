// audio.js — every sound Aurora Fjord GP makes, synthesised live with
// WebAudio: engine hum that tracks speed, drift screech, item chimes,
// countdown beeps, a finish fanfare and a quiet synthwave loop underneath.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.musicTimer = null;
    this.step = 0;
  }

  // Browsers only allow audio after a gesture; the first key or click wakes it.
  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngine();
    this.startMusic();
  }

  startEngine() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'square';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    sub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    sub.start();
    this.engineSub = sub;
  }

  // speed01: 0..1 of top speed; boosting lifts the pitch a gear.
  engine(speed01, boosting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const base = 55 + speed01 * 165 + (boosting ? 38 : 0);
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(base / 2, t, 0.05);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + speed01 * 0.05 : 0, t, 0.09);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  countdown(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.14); }
  pickup() { this.tone(660, 0.12, 'sine', 0.18, 990); this.tone(1320, 0.16, 'sine', 0.12, null, 0.07); }
  rouletteDone() { this.tone(1046, 0.14, 'triangle', 0.2); this.tone(1568, 0.2, 'triangle', 0.16, null, 0.08); }
  boost() { this.noise(0.45, 0.20, 900); this.tone(220, 0.45, 'sawtooth', 0.07, 660); }
  driftBoost(tier) { this.noise(0.35, 0.16, 1400); this.tone(440 + tier * 220, 0.3, 'triangle', 0.16, 880 + tier * 220); }
  screech() { this.noise(0.16, 0.05, 2600); }
  thud() { this.tone(90, 0.25, 'sine', 0.30, 45); this.noise(0.18, 0.14, 300); }
  spinOut() { this.tone(700, 0.55, 'square', 0.10, 140); }
  shieldUp() { this.tone(523, 0.3, 'sine', 0.16, 784); }
  shieldPop() { this.noise(0.25, 0.18, 1800); this.tone(1180, 0.25, 'sine', 0.14, 590); }
  rocketLaunch() { this.noise(0.6, 0.16, 700); this.tone(330, 0.6, 'sawtooth', 0.06, 990); }
  peelDrop() { this.tone(500, 0.14, 'sine', 0.12, 250); }
  lapBell() { this.tone(1175, 0.35, 'triangle', 0.18); this.tone(1175, 0.35, 'triangle', 0.14, null, 0.22); }
  fanfare() {
    const notes = [523, 659, 784, 1046, 784, 1046, 1318];
    notes.forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.20, null, i * 0.16));
  }

  // A slow minor-key arpeggio under the engine, quiet enough to forget.
  startMusic() {
    const bass = [110, 110, 130.8, 98];
    const arp = [440, 523.25, 659.25, 523.25, 392, 493.88, 587.33, 493.88];
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const s = this.step++;
      if (s % 8 === 0) this.tone(bass[(s / 8) % 4 | 0], 1.6, 'triangle', 0.055);
      this.tone(arp[s % 8], 0.42, 'sine', 0.028);
    }, 240);
  }
}
