// effects.js — the juice that makes a hit read: star-burst sparks where a strike lands, a pale
// shield flash when it is blocked, dust at the feet on landings and dashes, floating damage
// numbers, and a screen shake that grows with the blow. Everything is a short-lived particle
// with a position, a velocity and a life; the renderer draws them, the simulation spawns them.
// A seeded generator keeps staged scenes identical frame for frame.

export function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Effects {
  constructor(seed = 1) {
    this.rng = makeRng(seed);
    this.particles = [];
    this.texts = [];
    this.shake = 0;
    this.flash = 0;
  }

  reset(seed = 1) {
    this.rng = makeRng(seed);
    this.particles = [];
    this.texts = [];
    this.shake = 0;
    this.flash = 0;
  }

  /** A burst of sparks at the point of contact: long streaks first, then falling embers. */
  hitSpark(x, y, colour, power = 1) {
    const streaks = Math.round(7 * power) + 4;
    for (let i = 0; i < streaks; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const speed = (140 + this.rng() * 320) * power;
      this.particles.push({
        kind: 'streak', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60,
        life: 0.16 + this.rng() * 0.14, age: 0, size: (7 + this.rng() * 13) * power,
        colour: this.rng() < 0.4 ? '#ffffff' : colour,
      });
    }
    for (let i = 0; i < 6 * power; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const speed = 40 + this.rng() * 130;
      this.particles.push({
        kind: 'ember', x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 30,
        life: 0.35 + this.rng() * 0.3, age: 0, size: 1.6 + this.rng() * 2.2,
        colour,
      });
    }
    this.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.18, age: 0, size: 12 * power, colour });
  }

  /** A flat shield arc flash: a blocked strike reads pale blue and round, never sharp. */
  blockSpark(x, y) {
    this.particles.push({ kind: 'shield', x, y, vx: 0, vy: 0, life: 0.22, age: 0, size: 30, colour: '#bfe3ff' });
    for (let i = 0; i < 5; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      this.particles.push({
        kind: 'ember', x, y,
        vx: Math.cos(angle) * 90, vy: Math.sin(angle) * 90,
        life: 0.2, age: 0, size: 1.8, colour: '#bfe3ff',
      });
    }
  }

  /** Dust kicked up at a fighter's feet: on landing, on a dash, on a knockdown bounce. */
  dust(x, y, count = 6, spread = 60) {
    for (let i = 0; i < count; i += 1) {
      this.particles.push({
        kind: 'dust', x: x + (this.rng() - 0.5) * 26, y: y - this.rng() * 4,
        vx: (this.rng() - 0.5) * spread, vy: -20 - this.rng() * 45,
        life: 0.4 + this.rng() * 0.3, age: 0, size: 3 + this.rng() * 5,
        colour: '#cbb59a',
      });
    }
  }

  /** A damage number that rises and fades over the fighter who took the hit. */
  damageText(x, y, amount, colour = '#ffffff') {
    this.texts.push({ x, y, amount, colour, age: 0, life: 0.7 });
  }

  addShake(amount) { this.shake = Math.min(16, this.shake + amount); }

  update(dt) {
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'ember' || p.kind === 'dust') p.vy += (p.kind === 'ember' ? 500 : -30) * dt;
      if (p.kind === 'streak') { p.vx *= 0.86; p.vy *= 0.86; }
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const t of this.texts) { t.age += dt; t.y -= 42 * dt; }
    this.texts = this.texts.filter((t) => t.age < t.life);
    this.shake = Math.max(0, this.shake - dt * 34);
    this.flash = Math.max(0, this.flash - dt * 3.2);
  }

  /** The renderer's camera offset for this frame. */
  shakeOffset() {
    if (this.shake <= 0.1) return { x: 0, y: 0 };
    return {
      x: (this.rng() - 0.5) * 2 * this.shake,
      y: (this.rng() - 0.5) * 2 * this.shake * 0.7,
    };
  }
}
