// input.js — turns the keyboard into per-player inputs for the simulation. It tracks what is
// held and what was pressed this step (the edge), because a fighting game lives on edges: an
// attack pressed a few steps early is buffered by the fighter, and a double-tap of a direction
// becomes a dash. Nothing here knows the rules; it only reports the pads faithfully.

import { blankInput, KEYMAPS } from './config.js';

const DASH_WINDOW_STEPS = 16;   // two taps of one direction inside this gap read as a dash

export class Keyboard {
  constructor() {
    this.held = new Set();
    this.pressedEdges = new Set();
    this.lastTap = KEYMAPS.map(() => ({ left: -99, right: -99 }));
    this.stepCount = 0;
    addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.held.add(event.code);
      this.pressedEdges.add(event.code);
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) event.preventDefault();
    });
    addEventListener('keyup', (event) => { this.held.delete(event.code); });
    addEventListener('blur', () => { this.held.clear(); });
  }

  /** Read one player's pad for this step and note direction taps for the dash. */
  read(player) {
    const map = KEYMAPS[player];
    const input = blankInput();
    const left = this.held.has(map.left);
    const right = this.held.has(map.right);
    input.x = (right ? 1 : 0) - (left ? 1 : 0);
    input.down = this.held.has(map.down);
    input.jump = this.pressedEdges.has(map.up);
    input.light = this.pressedEdges.has(map.light);
    input.heavy = this.pressedEdges.has(map.heavy);
    input.special = this.pressedEdges.has(map.special);
    input.dash = 0;
    const taps = this.lastTap[player];
    if (this.pressedEdges.has(map.left)) {
      if (this.stepCount - taps.left <= DASH_WINDOW_STEPS) input.dash = -1;
      taps.left = this.stepCount;
    }
    if (this.pressedEdges.has(map.right)) {
      if (this.stepCount - taps.right <= DASH_WINDOW_STEPS) input.dash = 1;
      taps.right = this.stepCount;
    }
    return input;
  }

  /** Call once per simulation step, after every pad has been read. */
  endStep() {
    this.pressedEdges.clear();
    this.stepCount += 1;
  }

  anyHeld(codes) {
    return codes.some((code) => this.held.has(code));
  }

  wasPressed(code) {
    return this.pressedEdges.has(code);
  }
}

/**
 * A pad driven by a script: an array of [steps, partialInput] spans, replayed exactly.
 * The screenshot scenes and the attract mode steer both fighters this way, so a staged
 * frame is the real game played by a tireless, perfectly consistent pair of hands.
 */
export class ScriptedPad {
  constructor(script) {
    this.script = script;
    this.stepCount = 0;
  }

  read() {
    const input = blankInput();
    input.dash = 0;
    let at = 0;
    for (const [steps, partial] of this.script) {
      if (this.stepCount < at + steps) { Object.assign(input, partial); break; }
      at += steps;
    }
    return input;
  }

  endStep() { this.stepCount += 1; }
}
