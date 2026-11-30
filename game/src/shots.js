// shots.js — the screenshot scenes behind ?shot=cover|clash|special|ko. Each scene plays the
// real game forward from a fresh match with scripted hands (fixed spans, or simple drivers
// that read the world and answer it), so the frame kept is a frame the game itself produced:
// a real strike landing inside its hitstop, a real surge passing under a real jump, a real
// knockout at the end of a real beating. The same seed and script give the same frame.

import { blankInput } from './config.js';

function run(match, driver, maxSteps, until) {
  const world = match.world;
  const seen = [];
  for (let i = 0; i < maxSteps; i += 1) {
    const [inputA, inputB] = driver(world, i);
    world.step(inputA, inputB);
    seen.push(...world.events);
    world.events = [];
    if (until !== undefined && until(world, seen, i)) break;
  }
  return seen;
}

const idle = () => [blankInput(), blankInput()];

/** cover — the round about to begin: the fighters walk in to a face-off at the pier's centre,
 *  full bars, the versus cards up with every move's reach and frames, ROUND 1 on the banner. */
function cover(match) {
  match.world.resetMatch();
  const walkIn = (world, i) => {
    const a = blankInput();
    const b = blankInput();
    if (i < 15) { a.x = 1; b.x = -1; }
    return [a, b];
  };
  run(match, walkIn, 22);
  match.phase = 'intro';
  match.phaseSteps = 20;
  match.timerSteps = 60 * 60;
}

/** clash — SABLE walks in behind BORUN's guard and lands the Crescent Brand, frozen in hitstop. */
function clash(match) {
  match.world.resetMatch();
  let struck = false;
  const driver = (world, i) => {
    const [sable, borun] = world.fighters;
    const a = blankInput();
    const b = blankInput();
    const gap = borun.x - sable.x;
    if (!struck) {
      if (i < 20) { a.x = 1; b.x = -1; }
      else if (gap > 150) a.x = 1;
      else if (sable.actionable) { a.heavy = true; struck = true; }
    }
    return [a, b];
  };
  run(match, driver, 120, (world, seen) => seen.includes('hit-heavy') && world.hitstop > 0);
  match.phase = 'fight';
  match.phaseSteps = 0;
  match.timerSteps = 59 * 60;
  match.ghost[1] = Math.min(match.world.fighters[1].def.hp, match.world.fighters[1].hp + 95);
}

/** special — a traded blow apiece behind them, BORUN's Tide Surge rolls in and SABLE leaps it. */
function special(match) {
  match.world.resetMatch();
  let stage = 'close';
  let surged = false;
  const driver = (world) => {
    const [sable, borun] = world.fighters;
    const a = blankInput();
    const b = blankInput();
    const gap = borun.x - sable.x;
    if (stage === 'close') {
      if (gap > 128) { a.x = 1; b.x = -1; }
      else stage = 'trade';
    } else if (stage === 'trade') {
      if (sable.actionable && borun.hp === borun.def.hp) a.light = true;
      else if (borun.actionable && sable.hp === sable.def.hp && sable.state !== 'hurt') b.light = true;
      else if (sable.hp < sable.def.hp && borun.hp < borun.def.hp) stage = 'part';
    } else if (stage === 'part') {
      if (gap < 330) { a.x = -1; b.x = 1; } else stage = 'surge';
    } else if (stage === 'surge') {
      if (!surged && borun.actionable) { b.special = true; surged = true; }
      const p = world.projectiles[0];
      if (p !== undefined && p.x - sable.x < 118 && sable.air === 0) a.jump = true;
    }
    return [a, b];
  };
  run(match, driver, 420, (world) => {
    const p = world.projectiles[0];
    const sable = world.fighters[0];
    // Keep the frame at the read that matters: the surge at full size directly under a
    // leaping SABLE, close enough that the wave and the jump fill the middle of the stage.
    return surged && p !== undefined && Math.abs(p.x - sable.x) < 44 && sable.air > 64;
  });
  match.phase = 'fight';
  match.phaseSteps = 0;
  match.timerSteps = 47 * 60;
}

/** ko — BORUN walks bravely into everything SABLE has until the last heavy puts him down. */
function ko(match) {
  match.world.resetMatch();
  match.world.fighters[1].hp = 100; // the end of a long round: two heavies will finish him
  const driver = (world) => {
    const [sable, borun] = world.fighters;
    const a = blankInput();
    const b = blankInput();
    const gap = borun.x - sable.x;
    if (borun.state !== 'ko') b.x = -1;
    // SABLE holds her ground mid-stage and strikes when he walks into range.
    if (sable.actionable && gap <= 150) a.heavy = true;
    return [a, b];
  };
  run(match, driver, 3600, (world) => world.over);
  run(match, idle, 30);   // let the loser land and the dust burst
  const winner = match.world.winner();
  if (winner !== null && winner.air === 0) winner.state = 'win';
  match.roundWinner = winner;
  match.phase = 'ko';
  match.phaseSteps = 50;
  match.timerSteps = 41 * 60;
}

/**
 * Stage the named scene on `match` (any other name is the cover). The caller draws one frame
 * and stops: the scene is the game, set up and played by script, not a posed picture.
 */
export function stageShot(name, match) {
  if (name === 'clash') clash(match);
  else if (name === 'special') special(match);
  else if (name === 'ko') ko(match);
  else cover(match);
  match.animSteps = 30;
  if (name !== 'clash') match.ghost = match.world.fighters.map((f) => f.hp);
}
