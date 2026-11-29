// rounds.js — the shape of a match: a title, then rounds of sixty seconds until one fighter
// takes two of them. This file owns the phases (title, intro, fight, the slow-motion knockout,
// match end), the clock, the banners the renderer shows, and the round bookkeeping. It also
// holds the tide-warden's stand-in brain for one-player games: a pad that reads the fight and
// answers it — walking in, striking in range, guarding against what it sees coming.

import { blankInput, ROUND_SECONDS, ROUNDS_TO_WIN, STEP } from './config.js';
import { World } from './combat.js';
import { Effects } from './effects.js';

const INTRO_ROUND_STEPS = 58;   // "ROUND n" holds…
const INTRO_FIGHT_STEPS = 30;   // …then "FIGHT!" and the pads go live
const KO_BANNER_STEPS = 96;     // slow motion under the K.O. banner
const KO_TOTAL_STEPS = 205;     // then the next round, or the match

export class Match {
  constructor() {
    this.effects = new Effects(20261129);
    this.world = new World(this.effects);
    this.phase = 'title';
    this.phaseSteps = 0;
    this.round = 1;
    this.timerSteps = ROUND_SECONDS * 60;
    this.mode = 'versus';
    this.paused = false;
    this.ghost = this.world.fighters.map((f) => f.hp);
    this.animSteps = 0;
    this.timeUp = false;
    this.draw = false;
    this.roundWinner = null;
    this.matchWinner = null;
    this.events = [];
  }

  startMatch(mode) {
    this.mode = mode;
    this.world.resetMatch();
    this.effects.reset(20261129 + this.round);
    this.round = 1;
    this.matchWinner = null;
    this.ghost = this.world.fighters.map((f) => f.hp);
    this.setPhase('intro');
    this.timerSteps = ROUND_SECONDS * 60;
  }

  toTitle() {
    this.world.resetMatch();
    this.ghost = this.world.fighters.map((f) => f.hp);
    this.setPhase('title');
  }

  setPhase(phase) {
    this.phase = phase;
    this.phaseSteps = 0;
  }

  /** The centre banner for this exact moment, or null when the fight speaks for itself. */
  get banner() {
    if (this.phase === 'intro') {
      if (this.phaseSteps < INTRO_ROUND_STEPS) {
        const pop = Math.min(1, this.phaseSteps / 9);
        return {
          text: `ROUND ${this.round}`, size: 62, scale: 0.7 + 0.3 * pop,
          sub: this.isDecider ? 'the deciding round' : '',
        };
      }
      const pop = Math.min(1, (this.phaseSteps - INTRO_ROUND_STEPS) / 6);
      return { text: 'FIGHT!', size: 68, scale: 0.7 + 0.3 * pop, colour: '#ffb347' };
    }
    if (this.phase === 'ko') {
      if (this.phaseSteps < KO_BANNER_STEPS) {
        return { text: this.timeUp ? 'TIME UP' : 'K.O.!', size: 88, colour: '#ff7a5c', scale: 1 + Math.max(0, 8 - this.phaseSteps) * 0.03 };
      }
      if (this.roundWinner !== null) {
        return {
          text: `${this.roundWinner.def.name} TAKES THE ROUND`, size: 38, colour: this.roundWinner.def.palette.accent,
          sub: this.draw ? '' : `rounds: ${this.world.fighters.map((f) => f.wins).join(' — ')}`,
        };
      }
      return { text: 'A DRAWN ROUND', size: 38, sub: 'no one takes it — fight it again' };
    }
    return null;
  }

  get isDecider() {
    const [a, b] = this.world.fighters;
    return a.wins === ROUNDS_TO_WIN - 1 && b.wins === ROUNDS_TO_WIN - 1;
  }

  /** Advance the match one fixed step. Inputs are the two pads for this step. */
  step(inputA, inputB) {
    this.phaseSteps += 1;
    const blank = blankInput();
    switch (this.phase) {
      case 'title':
        break;
      case 'intro':
        this.world.step(blank, blank);
        if (this.phaseSteps === INTRO_ROUND_STEPS) this.events.push('bell');
        if (this.phaseSteps >= INTRO_ROUND_STEPS + INTRO_FIGHT_STEPS) {
          this.setPhase('fight');
          this.timerSteps = ROUND_SECONDS * 60;
        }
        break;
      case 'fight': {
        this.world.step(inputA, inputB);
        this.timerSteps -= 1;
        if (this.world.over) this.endRound(false);
        else if (this.timerSteps <= 0) this.endRound(true);
        break;
      }
      case 'ko': {
        // Slow motion: the world crawls while the banner holds, then settles.
        const rate = this.phaseSteps < KO_BANNER_STEPS ? 4 : 2;
        if (this.phaseSteps % rate === 0) this.world.step(blank, blank);
        else this.effects.update(STEP);
        if (this.phaseSteps === 44 && this.roundWinner !== null && this.roundWinner.state !== 'ko') {
          if (this.roundWinner.air === 0) this.roundWinner.state = 'win';
        }
        if (this.phaseSteps >= KO_TOTAL_STEPS) {
          if (this.matchWinner !== null) this.setPhase('matchEnd');
          else {
            this.world.resetRound();
            this.round += 1;
            this.ghost = this.world.fighters.map((f) => f.hp);
            this.timerSteps = ROUND_SECONDS * 60;
            this.setPhase('intro');
          }
        }
        break;
      }
      case 'matchEnd':
        this.world.step(blank, blank);
        break;
      default:
        break;
    }
    // Drain the world's happenings into this match's event list for the sound board.
    this.events.push(...this.world.events);
    this.world.events = [];
  }

  /** Settle the round: by knockout, or by the clock and the fuller health bar. */
  endRound(byTime) {
    this.timeUp = byTime;
    this.draw = false;
    if (!byTime) {
      this.roundWinner = this.world.winner();
    } else {
      const [a, b] = this.world.fighters;
      const fa = a.hp / a.def.hp;
      const fb = b.hp / b.def.hp;
      this.roundWinner = fa === fb ? null : fa > fb ? a : b;
      this.draw = this.roundWinner === null;
      if (this.roundWinner !== null) {
        const loser = this.roundWinner === a ? b : a;
        loser.state = 'ko';
        loser.stateSteps = 0;
      }
    }
    if (this.roundWinner !== null) {
      this.roundWinner.wins += 1;
      if (this.roundWinner.wins >= ROUNDS_TO_WIN) this.matchWinner = this.roundWinner;
    }
    this.setPhase('ko');
  }
}

/**
 * A pad with a fighter's instincts, for the one-player game (and it plays BORUN by default).
 * It decides a few times a second: close the distance, strike inside its reach, guard when a
 * strike or a surge is coming, leap a low surge, and spend its own surge from far away.
 */
export class CpuPad {
  constructor(world, side, rng = Math.random) {
    this.world = world;
    this.side = side;
    this.rng = rng;
    this.plan = blankInput();
    this.thinkSteps = 0;
    this.holdSteps = 0;
  }

  read() {
    const me = this.world.fighters[this.side];
    const foe = this.world.fighters[1 - this.side];
    if (this.holdSteps > 0) {
      this.holdSteps -= 1;
      return { ...this.plan };
    }
    const plan = blankInput();
    plan.dash = 0;
    const gap = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;
    const reach = me.def.moves.heavy.reach + me.def.width / 2 + foe.def.width / 2;

    // A surge on its way: jump it or guard it, never walk into it.
    const incoming = this.world.projectiles.find((p) => p.owner === foe && Math.abs(p.x - me.x) < 130);
    if (incoming !== undefined && me.air === 0) {
      if (this.rng() < 0.5) plan.jump = true;
      else plan.x = -toward;
      this.commit(plan, 10);
      return { ...this.plan };
    }
    // A strike being wound up in my face: mostly guard, sometimes gamble.
    if (foe.state === 'attack' && gap < reach + 30 && me.actionable) {
      if (this.rng() < 0.62) plan.x = -toward;
      else if (this.rng() < 0.4) plan.heavy = true;
      this.commit(plan, 9);
      return { ...this.plan };
    }
    if (gap > reach + 90) {
      plan.x = toward;
      const roll = this.rng();
      if (roll < 0.1) plan.dash = toward;
      else if (roll < 0.2) plan.special = true;
      else if (roll < 0.27) { plan.jump = true; plan.x = toward; }
      this.commit(plan, 8 + Math.floor(this.rng() * 8));
    } else if (gap > reach) {
      plan.x = toward;
      if (this.rng() < 0.16) plan.jump = true;
      this.commit(plan, 6 + Math.floor(this.rng() * 6));
    } else {
      const roll = this.rng();
      if (roll < 0.42) plan.light = true;
      else if (roll < 0.68) plan.heavy = true;
      else if (roll < 0.76) { plan.down = true; plan.light = true; }
      else if (roll < 0.86) plan.x = -toward;
      else plan.x = toward;
      this.commit(plan, 7 + Math.floor(this.rng() * 9));
    }
    return { ...this.plan };
  }

  commit(plan, steps) {
    this.plan = plan;
    this.holdSteps = steps;
  }

  endStep() { this.thinkSteps += 1; }
}
