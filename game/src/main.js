// main.js — boots ASHES & TIDES: sizes the canvas, runs the match on a fixed step (the same
// step the simulation is tuned in, however fast the display is), feeds it the two keyboard
// pads — or the tide-warden's own brain for player two in a one-player game — plays the
// sounds the world reports, and draws every frame. With ?shot=<scene> in the address it
// instead stages that scene from shots.js, draws it once, and stops: the screenshots in
// screenshots/ are made exactly this way, in a real browser, from the real game.

import { STEP, VIEW } from './config.js';
import { Keyboard } from './input.js';
import { Match, CpuPad } from './rounds.js';
import { drawMatch } from './render.js';
import { Sound } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const match = new Match();
const sound = new Sound();

if (shot !== null) {
  stageShot(shot, match);
  drawMatch(ctx, match, 0);
} else {
  const keyboard = new Keyboard();
  const cpu = new CpuPad(match.world, 1);
  let last = performance.now();
  let acc = 0;
  let cpuSteps = 0;

  const startOnKey = (event) => {
    sound.unlock();
    if (match.phase === 'title') {
      if (event.code === 'Digit1') { match.startMatch('cpu'); sound.play('select'); }
      else if (event.code === 'Digit2' || event.code === 'Enter') { match.startMatch('versus'); sound.play('select'); }
    } else if (match.phase === 'matchEnd') {
      if (event.code === 'Enter') { match.startMatch(match.mode); sound.play('select'); }
      else if (event.code === 'KeyT') match.toTitle();
    }
    if (event.code === 'KeyP' && (match.phase === 'fight' || match.phase === 'intro')) match.paused = !match.paused;
    if (event.code === 'KeyM') sound.toggleMute();
  };
  addEventListener('keydown', startOnKey);
  addEventListener('pointerdown', () => {
    sound.unlock();
    if (match.phase === 'title') { match.startMatch('versus'); sound.play('select'); }
    else if (match.phase === 'matchEnd') match.startMatch(match.mode);
  });

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    match.animSteps += 1;
    if (!match.paused) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const inputA = keyboard.read(0);
        let inputB;
        if (match.mode === 'cpu' && match.phase !== 'title') {
          inputB = cpu.read();
          cpuSteps += 1;
        } else {
          inputB = keyboard.read(1);
        }
        keyboard.endStep();
        match.step(inputA, inputB);
        for (const event of match.events) sound.play(event);
        match.events = [];
      }
    }
    sound.tickMusic();
    drawMatch(ctx, match, dt);
  }
  requestAnimationFrame(frame);
}
