// audio.js — every sound is synthesized with WebAudio at the moment it happens: a whoosh for a
// swing, a thump for a hit (deeper for a heavy), a bright clink for a block, a bell to open a
// round and a low boom for the knockout, over a slow ember-and-tide bass loop. No audio files
// exist; the game folder stays self-contained. Sound starts on the first key or click, as
// browsers require, and M mutes it.

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicStep = 0;
    this.nextNoteAt = 0;
  }

  /** Create the context on the first gesture; safe to call every frame. */
  unlock() {
    if (this.ctx !== null) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC === undefined) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.nextNoteAt = this.ctx.currentTime + 0.1;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master !== null) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', gain = 0.2, slide = 0, at = 0 } = {}) {
    if (this.ctx === null || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(24, freq + slide), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, { gain = 0.2, freq = 1200, q = 0.8, at = 0, sweep = 0 } = {}) {
    if (this.ctx === null || this.muted) return;
    const t0 = this.ctx.currentTime + at;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t0);
    if (sweep !== 0) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freq + sweep), t0 + dur);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  play(name) {
    if (this.ctx === null) return;
    switch (name) {
      case 'swing': this.noise(0.11, { gain: 0.1, freq: 900, sweep: 1500, q: 1.4 }); break;
      case 'hit': this.noise(0.09, { gain: 0.22, freq: 500, q: 0.7 }); this.tone(150, 0.1, { gain: 0.25, slide: -70 }); break;
      case 'hit-heavy': this.noise(0.16, { gain: 0.3, freq: 340, q: 0.6 }); this.tone(105, 0.2, { gain: 0.34, slide: -60 }); break;
      case 'block': this.tone(2350, 0.07, { type: 'square', gain: 0.07 }); this.tone(1570, 0.09, { type: 'square', gain: 0.05, at: 0.015 }); break;
      case 'shoot': this.tone(660, 0.16, { type: 'sawtooth', gain: 0.06, slide: 340 }); break;
      case 'thud': this.tone(82, 0.16, { gain: 0.22, slide: -30 }); this.noise(0.08, { gain: 0.1, freq: 240 }); break;
      case 'ko': this.tone(64, 0.55, { gain: 0.4, slide: -26 }); this.noise(0.4, { gain: 0.2, freq: 200, q: 0.5 }); break;
      case 'bell': this.tone(1318, 0.5, { type: 'triangle', gain: 0.16 }); this.tone(1975, 0.34, { type: 'triangle', gain: 0.07, at: 0.01 }); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, { type: 'triangle', gain: 0.12, at: i * 0.09 })); break;
      case 'select': this.tone(880, 0.08, { type: 'triangle', gain: 0.1 }); break;
      default: break;
    }
  }

  /** The music loop: a slow D-minor pulse, scheduled a step at a time from the main loop. */
  tickMusic() {
    if (this.ctx === null || this.muted) return;
    const bass = [73.4, 73.4, 87.3, 65.4, 73.4, 73.4, 98, 82.4];       // D D F C D D G E
    const pluck = [293.7, 0, 349.2, 0, 440, 0, 349.2, 0];               // sparse line over it
    while (this.nextNoteAt < this.ctx.currentTime + 0.15) {
      const at = this.nextNoteAt - this.ctx.currentTime;
      const i = this.musicStep % 8;
      this.tone(bass[i], 0.42, { type: 'triangle', gain: 0.055, at });
      if (pluck[i] > 0) this.tone(pluck[i], 0.3, { type: 'sine', gain: 0.028, at });
      this.nextNoteAt += 0.46;
      this.musicStep += 1;
    }
  }
}
