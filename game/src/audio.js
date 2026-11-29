// Gravity Yard — tiny synthesised sounds with the Web Audio API.
// No audio files are shipped; every sound is built from oscillators
// and filtered noise at play time.

export class Sounds {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.25;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.5, freq = 800) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  thud(strength) {
    const v = Math.min(0.7, 0.15 + strength * 0.0004);
    this.noise(0.12, v, 300);
    this.tone(90, 0.12, 'sine', v * 0.8, 45);
  }

  click() {
    this.tone(660, 0.06, 'triangle', 0.25);
  }

  place() {
    this.tone(440, 0.07, 'triangle', 0.3);
    this.tone(660, 0.09, 'triangle', 0.22);
  }

  boom() {
    this.noise(0.7, 0.9, 500);
    this.tone(120, 0.6, 'sine', 0.8, 30);
    this.tone(60, 0.8, 'sawtooth', 0.3, 25);
  }

  win() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, 0.35, 'triangle', 0.4), i * 110);
    });
  }
}
