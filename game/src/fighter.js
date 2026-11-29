// fighter.js — one fighter: a state machine on a fixed step. A fighter is idle, walking,
// crouching, dashing, airborne, mid-move, stunned, blocking, down or beaten, and everything it
// does is counted in steps so a staged scene replays exactly. Moves come from config.js: this
// file knows how a move unfolds (startup, active, recovery), how a body answers input, and how
// it takes a hit — but not what a hit does to the other fighter; that is combat.js.

import { GRAVITY, GROUND_Y, STAGE_LEFT, STAGE_RIGHT, STEP } from './config.js';

const BUFFER_STEPS = 7;         // an attack pressed this early still comes out
const DASH_STEPS = 13;
const DASH_CANCEL_STEP = 6;     // a dash may turn into an attack from here
const GETUP_STEPS = 26;         // time spent on the boards after a launch

export class Fighter {
  constructor(def, side, startX) {
    this.def = def;
    this.side = side;                 // 0 defends the left, 1 the right
    this.startX = startX;
    this.reset();
  }

  reset() {
    const def = this.def;
    this.x = this.startX;
    this.air = 0;                     // height of the feet above the ground line
    this.vy = 0;                      // vertical velocity, px per second
    this.push = 0;                    // knockback velocity, px per second, decays fast
    this.facing = this.side === 0 ? 1 : -1;
    this.hp = def.hp;
    this.state = 'idle';
    this.stateSteps = 0;
    this.moveName = null;
    this.moveFrame = 0;
    this.moveHasHit = false;
    this.stun = 0;
    this.buffered = null;             // { name, steps } — one remembered attack
    this.dashDir = 0;
    this.wins = 0;
  }

  get feetY() { return GROUND_Y - this.air; }
  get actionable() {
    return this.state === 'idle' || this.state === 'walk' || this.state === 'crouch' || this.state === 'dash';
  }
  get airborne() { return this.air > 0 || this.state === 'jump'; }
  get move() { return this.moveName === null ? null : this.def.moves[this.moveName]; }

  /** The box a strike must reach: the body, shorter when crouching or down. */
  hurtBox() {
    const h = this.state === 'crouch' || this.state === 'down' ? this.def.height * 0.6
      : this.state === 'ko' ? 26 : this.def.height;
    return {
      left: this.x - this.def.width / 2, right: this.x + this.def.width / 2,
      top: this.feetY - h, bottom: this.feetY,
    };
  }

  /** The box the current move threatens, or null while it cannot hit (not in its active steps). */
  strikeBox() {
    const mv = this.move;
    if (mv === null || this.state !== 'attack') return null;
    if (this.moveFrame < mv.startup || this.moveFrame >= mv.startup + mv.active) return null;
    if (mv.reach === 0) return null;                       // the special throws a projectile instead
    const front = this.x + this.facing * (this.def.width / 2);
    const top = this.def.height;
    const band = mv.band === 'low' ? [this.feetY - top * 0.34, this.feetY]
      : mv.band === 'high' ? [this.feetY - top, this.feetY - top * 0.55]
        : [this.feetY - top * 0.88, this.feetY - top * 0.3];
    return {
      left: Math.min(front, front + this.facing * mv.reach),
      right: Math.max(front, front + this.facing * mv.reach),
      top: band[0], bottom: band[1],
    };
  }

  /** Is this fighter guarding against a strike of `band` coming from `fromDir`? */
  isBlocking(input, band) {
    if (!this.actionable && this.state !== 'blockstun') return false;
    if (this.airborne) return false;
    const holdingAway = input !== null && input.x === -this.facing;
    const crouching = input !== null && input.down;
    if (this.state === 'blockstun') return true;
    if (!holdingAway && !crouching) return false;
    if (band === 'low') return crouching;
    if (band === 'high') return holdingAway && !crouching;
    return holdingAway || crouching;
  }

  startMove(name) {
    this.state = 'attack';
    this.moveName = name;
    this.moveFrame = 0;
    this.moveHasHit = false;
    this.swingPlayed = false;
    this.buffered = null;
  }

  /** Take a resolved hit: `blocked` softens it to chip and a short stun, else it lands whole. */
  takeHit(mv, blocked, fromDir) {
    const damage = blocked ? mv.chip : mv.damage;
    this.hp = Math.max(0, this.hp - damage);
    this.push = fromDir * mv.knockback * (blocked ? 0.45 : 1);
    this.buffered = null;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateSteps = 0;
      this.push = fromDir * 300;
      if (this.airborne) this.vy = Math.max(this.vy, -160);
      return damage;
    }
    if (blocked) {
      this.state = 'blockstun';
      this.stun = mv.blockstun;
    } else {
      this.state = 'hurt';
      this.stun = mv.hitstun;
      if (mv.launch > 0 && !this.airborne) { this.vy = -mv.launch; this.air = 0.01; }
    }
    this.stateSteps = 0;
    return damage;
  }

  /** One fixed step. `input` is this fighter's pad; `foe` is the other fighter. */
  update(input, foe) {
    this.stateSteps += 1;
    const def = this.def;

    // Remember an attack pressed while busy; it fires the moment the fighter can move.
    if (this.buffered !== null) {
      this.buffered.steps -= 1;
      if (this.buffered.steps <= 0) this.buffered = null;
    }
    for (const name of ['light', 'heavy', 'special']) {
      if (input[name]) this.buffered = { name, steps: BUFFER_STEPS };
    }

    // Knockback and gravity always apply, whatever the state.
    if (Math.abs(this.push) > 1) {
      this.x += this.push * STEP;
      this.push *= Math.pow(0.0001, STEP);   // a shove that dies within a few steps
    } else this.push = 0;
    if (this.air > 0 || this.vy < 0) {
      this.vy += GRAVITY * STEP;
      this.air -= this.vy * STEP;
      if (this.air <= 0) {
        this.air = 0;
        this.vy = 0;
        if (this.state === 'jump') this.state = 'idle';
        if (this.state === 'hurt' && this.stun <= 0) this.state = 'down';
        if (this.state === 'ko') this.stateSteps = Math.max(this.stateSteps, 1);
        this.justLanded = true;
      }
    }

    switch (this.state) {
      case 'hurt':
      case 'blockstun':
        this.stun -= 1;
        if (this.stun <= 0 && this.air === 0) this.state = 'idle';
        break;
      case 'down':
        if (this.stateSteps >= GETUP_STEPS) { this.state = 'idle'; this.stateSteps = 0; }
        break;
      case 'ko':
        break;   // the round is over; rounds.js owns what happens next
      case 'attack': {
        const mv = this.move;
        this.moveFrame += 1;
        // Lunging moves carry the fighter forward while they unfold.
        const advancing = this.moveFrame <= mv.startup + mv.active;
        if (advancing && this.air === 0) this.x += this.facing * (mv.advance ?? 0) * STEP;
        if (this.moveFrame >= mv.startup + mv.active + mv.recovery) {
          this.state = this.air > 0 ? 'jump' : 'idle';
          this.moveName = null;
          this.moveFrame = 0;
        }
        break;
      }
      case 'dash':
        this.x += this.dashDir * def.dashSpeed * STEP;
        if (this.stateSteps >= DASH_CANCEL_STEP && this.buffered !== null) {
          this.beginBuffered(input);
        } else if (this.stateSteps >= DASH_STEPS) this.state = 'idle';
        break;
      default: {
        // idle, walk, crouch, jump: the pad drives.
        if (this.actionable || this.state === 'jump') this.takePad(input, foe);
        break;
      }
    }

    // Face the opponent whenever free to do so on the ground.
    if ((this.state === 'idle' || this.state === 'walk' || this.state === 'crouch') && this.air === 0) {
      this.facing = foe.x >= this.x ? 1 : -1;
      if (this.state !== 'crouch') this.state = input.x !== 0 ? 'walk' : 'idle';
    }
    this.x = Math.min(STAGE_RIGHT, Math.max(STAGE_LEFT, this.x));
  }

  /** Act on the pad from a free state: buffered strike first, then jump, dash, walk, crouch. */
  takePad(input, foe) {
    const def = this.def;
    if (this.buffered !== null && this.state !== 'jump') {
      this.beginBuffered(input);
      return;
    }
    if (this.air > 0) {
      // Air control: drift, and one air move from a fresh press.
      this.x += input.x * def.walkSpeed * 0.72 * STEP;
      for (const name of ['light', 'heavy']) {
        if (input[name]) { this.startMove('air'); return; }
      }
      return;
    }
    if (input.jump) {
      this.vy = -def.jumpVelocity;
      this.air = 0.01;
      this.state = 'jump';
      this.stateSteps = 0;
      return;
    }
    if (input.dash !== 0 && input.dash !== undefined) {
      this.state = 'dash';
      this.dashDir = input.dash;
      this.stateSteps = 0;
      return;
    }
    if (input.down) { this.state = 'crouch'; return; }
    if (this.state === 'crouch') this.state = 'idle';
    this.x += input.x * def.walkSpeed * STEP;
  }

  /** Fire the remembered attack, choosing its crouching variant where there is one. */
  beginBuffered(input) {
    const name = this.buffered.name;
    if (name === 'light' && input.down && this.air === 0) this.startMove('low');
    else this.startMove(name);
  }
}
