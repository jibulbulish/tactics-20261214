// SPDX-License-Identifier: MIT
// Synthesised sound: sword swipes, bow twangs, ember magic, mending chimes,
// phase jingles and a victory fanfare. No audio files, no network.

export class BannerAudio {
  constructor() { this.ctx = null; this.muted = false; }
  wake() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, type = 'sine', gain = 0.08, slide = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur);
  }
  noise(dur, gain = 0.06, freq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t);
  }
  select() { this.tone(740, 0.06, 'triangle', 0.045); }
  move() { this.noise(0.09, 0.025, 500); this.noise(0.09, 0.025, 420, 0.13); }
  sword() { this.noise(0.16, 0.07, 2600); this.tone(1500, 0.12, 'sawtooth', 0.02, -1100); }
  bow() { this.tone(220, 0.1, 'triangle', 0.07, 500); this.noise(0.12, 0.04, 3200, 0.05); }
  magic() { [880, 1174, 1568].forEach((f, i) => this.tone(f, 0.16, 'sine', 0.055, 300, i * 0.06)); }
  heal() { [659, 880, 1318].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.05, 0, i * 0.09)); }
  hit() { this.tone(140, 0.14, 'square', 0.07, -70); this.noise(0.1, 0.05, 700); }
  miss() { this.noise(0.18, 0.045, 1800); }
  crit() { this.tone(1046, 0.2, 'square', 0.05, 700); this.noise(0.2, 0.07, 900); }
  death() { this.tone(392, 0.4, 'triangle', 0.07, -260); }
  phase() { this.tone(523, 0.14, 'triangle', 0.06); this.tone(784, 0.2, 'triangle', 0.06, 0, 0.11); }
  enemyPhase() { this.tone(330, 0.16, 'triangle', 0.06); this.tone(262, 0.24, 'triangle', 0.06, 0, 0.12); }
  victory() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.075, 0, i * 0.13)); }
  defeat() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.07, 0, i * 0.18)); }
  play(name) { if (typeof this[name] === 'function') this[name](); }
}
