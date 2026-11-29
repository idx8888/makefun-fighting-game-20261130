// combat.js — the world a fight happens in: two fighters, their projectiles, and the rules that
// resolve a strike. A strike lands when its box (fighter.js) overlaps the other body during its
// active steps; whether it is blocked is the defender's own answer (holding away, or down for a
// low). A landed hit deals its damage, stops the whole world for a few steps — hitstop, the
// freeze that makes contact felt — shakes the camera and throws sparks at the point of contact.

import { FIGHTERS, GROUND_Y, STEP, VIEW } from './config.js';
import { Fighter } from './fighter.js';

const START_X = [300, VIEW.width - 300];

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export class World {
  constructor(effects) {
    this.effects = effects;
    this.fighters = FIGHTERS.map((def, i) => new Fighter(def, i, START_X[i]));
    this.projectiles = [];
    this.hitstop = 0;
    this.events = [];            // sound-sized happenings for main.js to drain: swing, hit…
    this.steps = 0;
  }

  resetMatch() {
    for (const f of this.fighters) f.reset();
    this.projectiles = [];
    this.hitstop = 0;
    this.events = [];
    this.steps = 0;
  }

  resetRound() {
    const wins = this.fighters.map((f) => f.wins);
    for (const f of this.fighters) { f.reset(); }
    this.fighters.forEach((f, i) => { f.wins = wins[i]; });
    this.projectiles = [];
    this.hitstop = 0;
  }

  get over() { return this.fighters.some((f) => f.state === 'ko'); }

  winner() {
    if (!this.over) return null;
    return this.fighters[0].state === 'ko' ? this.fighters[1] : this.fighters[0];
  }

  /** One fixed step of the fight. During hitstop the fighters freeze; sparks still fly. */
  step(inputA, inputB) {
    this.steps += 1;
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      this.effects.update(STEP);
      return;
    }
    const inputs = [inputA, inputB];
    const [a, b] = this.fighters;
    a.update(inputA, b);
    b.update(inputB, a);
    this.separate();
    for (const f of this.fighters) {
      if (f.justLanded) {
        f.justLanded = false;
        this.effects.dust(f.x, GROUND_Y, f.state === 'ko' ? 12 : 6);
        if (f.state === 'ko') this.events.push('thud');
      }
    }
    this.spawnProjectiles();
    this.resolveStrike(a, b, inputB);
    this.resolveStrike(b, a, inputA);
    this.stepProjectiles(inputs);
    this.effects.update(STEP);
  }

  /** Two bodies may not share the pier: push them apart, half the overlap each. */
  separate() {
    const [a, b] = this.fighters;
    if (a.air > 0 || b.air > 0) return;
    const minGap = (a.def.width + b.def.width) / 2 + 2;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap) {
      const pushEach = (minGap - Math.abs(gap)) / 2 * Math.sign(gap || 1);
      a.x -= pushEach;
      b.x += pushEach;
    }
  }

  /** A special that reaches the end of its startup throws its fighter's projectile. */
  spawnProjectiles() {
    for (const f of this.fighters) {
      if (f.state !== 'attack' || f.moveName !== 'special' || f.moveHasHit) continue;
      if (f.moveFrame !== f.move.startup) continue;
      f.moveHasHit = true;
      const p = f.def.projectile;
      this.projectiles.push({
        owner: f, x: f.x + f.facing * (f.def.width / 2 + p.radius + 2),
        y: f.feetY - f.def.height * 0.62, dir: f.facing,
        speed: p.speed, radius: p.radius, life: p.life, colour: p.colour, core: p.core,
        move: f.move,
      });
      this.events.push('shoot');
    }
  }

  /** If `attacker`'s live strike box touches `defender`, settle it: block or hit. */
  resolveStrike(attacker, defender, defenderInput) {
    if (attacker.state === 'attack' && !attacker.swingPlayed
      && attacker.moveFrame === attacker.move.startup) {
      attacker.swingPlayed = true;
      this.events.push('swing');
    }
    if (attacker.moveHasHit || attacker.state !== 'attack') return;
    const box = attacker.strikeBox();
    if (box === null) return;
    if (!overlaps(box, defender.hurtBox())) return;
    attacker.moveHasHit = true;
    this.settle(attacker, defender, attacker.move, defenderInput, {
      x: defender.x - defender.facing * defender.def.width / 2,
      y: (box.top + box.bottom) / 2,
    });
  }

  stepProjectiles(inputs) {
    const gone = [];
    for (const p of this.projectiles) {
      p.x += p.dir * p.speed * STEP;
      p.life -= STEP;
      const foe = this.fighters[1 - p.owner.side];
      const foeBox = foe.hurtBox();
      const hit = p.x + p.radius > foeBox.left && p.x - p.radius < foeBox.right
        && p.y + p.radius > foeBox.top && p.y - p.radius < foeBox.bottom;
      if (hit && foe.state !== 'ko') {
        this.settle(p.owner, foe, p.move, inputs[foe.side], { x: p.x, y: p.y });
        gone.push(p);
      } else if (p.life <= 0 || p.x < -30 || p.x > VIEW.width + 30) gone.push(p);
    }
    // Two projectiles that meet cancel out in a shared burst.
    for (const p of this.projectiles) {
      for (const q of this.projectiles) {
        if (p.owner === q.owner || gone.includes(p) || gone.includes(q)) continue;
        if (Math.abs(p.x - q.x) < p.radius + q.radius && Math.abs(p.y - q.y) < p.radius + q.radius) {
          this.effects.hitSpark((p.x + q.x) / 2, p.y, '#ffffff', 1);
          gone.push(p, q);
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !gone.includes(p));
  }

  /** The moment of contact, shared by strikes and projectiles. */
  settle(attacker, defender, mv, defenderInput, at) {
    const blocked = defender.isBlocking(defenderInput, mv.band);
    const damage = defender.takeHit(mv, blocked, attacker.facing);
    if (blocked) {
      this.effects.blockSpark(at.x, at.y);
      this.hitstop = Math.max(this.hitstop, Math.ceil(mv.hitstop / 2));
      this.events.push('block');
    } else {
      const power = 0.7 + mv.damage / 130;
      this.effects.hitSpark(at.x, at.y, attacker.def.projectile.colour, power);
      this.effects.damageText(defender.x, defender.feetY - defender.def.height - 14, damage,
        mv.damage >= 90 ? '#ffd166' : '#ffffff');
      this.effects.addShake(mv.damage >= 90 ? 7 : mv.damage >= 50 ? 3.5 : 1.5);
      this.hitstop = Math.max(this.hitstop, mv.hitstop);
      this.events.push(mv.damage >= 90 ? 'hit-heavy' : 'hit');
      if (defender.state === 'ko') {
        this.effects.flash = 0.9;
        this.effects.addShake(9);
        this.events.push('ko');
      }
    }
  }
}
