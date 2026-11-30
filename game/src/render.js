// render.js — draws everything: the Lantern Pier stage at dusk, the two fighters as articulated
// flat-shaded figures (a slim ember fencer and a hulking tide warden, posed by their state),
// projectiles, sparks and dust, and the HUD — slanted health bars with a trailing damage ghost,
// round pips, the timer plaque and the big centre banners. The stage is kept muted indigo and
// brown so the fighters' ember and tide colours carry the picture.

import { GROUND_Y, ROUND_SECONDS, VIEW } from './config.js';

const W = VIEW.width;
const H = VIEW.height;

function line(ctx, x1, y1, x2, y2, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function poly(ctx, points, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function text(ctx, value, x, y, size, colour, align = 'center', weight = 800) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

/** The stage: dusk sky, a low sun, the sea, headland and lighthouse silhouettes, the pier deck. */
function drawStage(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#171f3d');
  sky.addColorStop(0.55, '#3c2c50');
  sky.addColorStop(1, '#a34d38');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, GROUND_Y + 2);
  // The low sun and its glow, just over the sea line.
  const glow = ctx.createRadialGradient(480, 356, 8, 480, 356, 210);
  glow.addColorStop(0, 'rgba(255,166,88,0.5)');
  glow.addColorStop(1, 'rgba(255,166,88,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(180, 120, 600, 300);
  circle(ctx, 480, 356, 34, '#ffb066');
  circle(ctx, 480, 356, 27, '#ffd29b');
  // Distant headlands and a lighthouse, kept dark so the fighters own the foreground.
  poly(ctx, [[0, 356], [0, 300], [90, 272], [190, 306], [250, 356]], '#232038');
  poly(ctx, [[960, 356], [960, 292], [872, 268], [806, 312], [760, 356]], '#232038');
  poly(ctx, [[834, 292], [850, 292], [852, 214], [832, 214]], '#1b1830');
  circle(ctx, 842, 208, 6, '#ffe9a8');
  // The sea: a dark band with slow shimmer strokes.
  ctx.fillStyle = '#152a44';
  ctx.fillRect(0, 356, W, GROUND_Y - 356);
  ctx.strokeStyle = 'rgba(150,190,220,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const y = 366 + i * 10;
    const off = Math.sin(t * 0.7 + i * 1.7) * 14;
    ctx.beginPath();
    ctx.moveTo(300 + off + i * 22, y);
    ctx.lineTo(356 + off + i * 22, y);
    ctx.stroke();
  }
  // The pier deck: planks running to the water, a heavy front beam, posts and lanterns.
  ctx.fillStyle = '#5d4128';
  ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (let x = 24; x < W; x += 48) ctx.fillRect(x, GROUND_Y, 3, H - GROUND_Y);
  ctx.fillStyle = '#77572f';
  ctx.fillRect(0, GROUND_Y, W, 7);
  ctx.fillStyle = 'rgba(255,205,130,0.13)';
  ctx.fillRect(0, GROUND_Y + 7, W, 3);
  for (const px of [70, W - 70]) {
    ctx.fillStyle = '#3d2a18';
    ctx.fillRect(px - 5, GROUND_Y - 96, 10, 96);
    const flicker = 0.85 + Math.sin(t * 7 + px) * 0.08;
    const lamp = ctx.createRadialGradient(px, GROUND_Y - 104, 2, px, GROUND_Y - 104, 44 * flicker);
    lamp.addColorStop(0, 'rgba(255,196,96,0.75)');
    lamp.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(px - 50, GROUND_Y - 154, 100, 100);
    ctx.fillStyle = '#ffca6a';
    ctx.fillRect(px - 6, GROUND_Y - 112, 12, 15);
    ctx.fillStyle = '#2c1e10';
    ctx.fillRect(px - 8, GROUND_Y - 116, 16, 4);
  }
  // Barrels and a crate at the edges, low and out of the fight's way.
  ctx.fillStyle = '#4a3520';
  ctx.fillRect(14, GROUND_Y - 34, 30, 34);
  ctx.fillRect(916, GROUND_Y - 27, 34, 27);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(14, GROUND_Y - 22, 30, 4);
  ctx.fillRect(916, GROUND_Y - 17, 34, 4);
}

/** A soft ellipse shadow under a body; the higher the body, the fainter and smaller. */
function drawShadow(ctx, f) {
  const scale = Math.max(0.35, 1 - f.air / 340);
  ctx.fillStyle = `rgba(10,6,4,${0.34 * scale})`;
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 9, (f.def.width * 0.9 + 14) * scale, 7 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** How far a striking hand has travelled: pulled back in startup, fully out while active. */
function strikeReach(f) {
  if (f.state !== 'attack' || f.move === null) return 0;
  const mv = f.move;
  if (f.moveFrame < mv.startup) return -0.35 * (f.moveFrame / Math.max(1, mv.startup));
  if (f.moveFrame < mv.startup + mv.active) return 1;
  const into = f.moveFrame - mv.startup - mv.active;
  return Math.max(0, 1 - into / Math.max(1, mv.recovery));
}

/** Joint positions for a standing fighter, from its state. All the posing lives here. */
function pose(f, t) {
  const d = f.facing;
  const fh = f.def.height;
  const fw = f.def.width;
  const feet = f.feetY;
  let crouch = f.state === 'crouch' ? 1 : 0;
  if (f.state === 'attack' && f.move !== null && f.move.band === 'low') crouch = 0.8;
  const bob = f.state === 'idle' ? Math.sin(t * 2.4 + f.side * 2.1) * 1.7 : 0;
  const hipY = feet - fh * 0.5 * (1 - crouch * 0.34) + bob;
  const chestY = hipY - fh * 0.3 * (1 - crouch * 0.3);
  let lean = 0;
  if (f.state === 'walk') lean = 3;
  if (f.state === 'dash') lean = 13;
  if (f.state === 'hurt') lean = -11;
  if (f.state === 'blockstun') lean = -5;
  if (f.state === 'attack') lean = 6 * strikeReach(f);
  const chestX = f.x + d * lean;
  const headY = chestY - fh * 0.155;
  const headX = chestX + d * lean * 0.3;

  // Feet: planted and striding on the ground, tucked in the air, trailing in a dash.
  let frontFoot = { x: f.x + d * fw * 0.46, y: feet };
  let backFoot = { x: f.x - d * fw * 0.46, y: feet };
  if (f.state === 'walk') {
    const s = Math.sin(t * 11 + f.side);
    frontFoot = { x: f.x + d * (fw * 0.46 + s * 11), y: feet - Math.max(0, s) * 5 };
    backFoot = { x: f.x - d * (fw * 0.46 + s * 11), y: feet - Math.max(0, -s) * 5 };
  } else if (crouch > 0) {
    frontFoot = { x: f.x + d * fw * 0.66, y: feet };
    backFoot = { x: f.x - d * fw * 0.6, y: feet };
  } else if (f.air > 0) {
    frontFoot = { x: f.x + d * fw * 0.34, y: feet - fh * 0.2 };
    backFoot = { x: f.x - d * fw * 0.3, y: feet - fh * 0.3 };
  } else if (f.state === 'dash') {
    frontFoot = { x: f.x - d * fw * 0.05, y: feet - 3 };
    backFoot = { x: f.x - d * fw * 0.78, y: feet - 8 };
  }

  // Hands: a guard by the chin, unless striking, hurt, or raised in victory.
  const guard = { x: chestX + d * fw * 0.6, y: chestY + fh * 0.03 };
  let frontHand = { ...guard };
  if (f.state === 'attack' && f.move !== null) {
    const e = strikeReach(f);
    const bandY = f.move.band === 'low' ? hipY + fh * 0.08
      : f.move.band === 'high' ? headY + fh * 0.04 : chestY + fh * 0.02;
    frontHand = {
      x: guard.x + d * e * f.move.reach * 0.74,
      y: guard.y + (bandY - guard.y) * Math.max(0, e),
    };
  } else if (f.state === 'hurt') {
    frontHand = { x: chestX - d * fw * 0.1, y: chestY - fh * 0.17 };
  } else if (f.state === 'win') {
    frontHand = { x: chestX + d * fw * 0.24, y: headY - fh * 0.24 };
  }
  const backHand = f.state === 'win'
    ? { x: chestX - d * fw * 0.4, y: hipY }
    : { x: chestX - d * fw * 0.34, y: chestY + fh * 0.1 };
  return { hipY, chestY, chestX, headX, headY, frontFoot, backFoot, frontHand, backHand, crouch };
}

/** A fighter lying on the deck: beaten, or launched and not yet up. */
function drawDown(ctx, f, t) {
  const p = f.def.palette;
  const d = f.facing;
  const feet = f.feetY;
  const hipX = f.x - d * 6;
  const chestX = f.x - d * f.def.width * 0.95;
  line(ctx, hipX, feet - 10, f.x + d * f.def.width * 0.85, feet - 4, 12, p.dark);
  line(ctx, hipX, feet - 12, f.x + d * f.def.width * 0.55, feet - 16, 12, p.dark);
  poly(ctx, [[hipX + 6, feet - 22], [chestX - 4, feet - 26], [chestX - 2, feet - 8], [hipX + 4, feet - 4]], p.main);
  line(ctx, chestX, feet - 18, chestX - d * 20, feet - 30, 9, p.main);
  circle(ctx, chestX - d * (f.def.width * 0.32), feet - 20, f.def.height * 0.088, p.skin);
  if (f.state === 'ko') {
    // Little circling stars over the beaten fighter's head.
    for (let i = 0; i < 3; i += 1) {
      const a = t * 2.4 + i * 2.1;
      circle(ctx, chestX - d * (f.def.width * 0.32) + Math.cos(a) * 16, feet - 40 + Math.sin(a) * 5, 2.4, '#ffe9a8');
    }
  }
}

/** SABLE, the Ember Fencer: slim, crimson coat and amber scarf, a long needle of a sword. */
function drawSable(ctx, f, t) {
  const p = f.def.palette;
  const d = f.facing;
  const j = pose(f, t);
  const fw = f.def.width;
  // Scarf, streaming behind her.
  const wave = Math.sin(t * 5 + 1) * 4;
  line(ctx, j.chestX - d * 4, j.chestY + 2, j.chestX - d * (26 + wave), j.chestY + 8 + wave, 6, p.accent);
  // Legs and coat tails.
  line(ctx, f.x, j.hipY, j.frontFoot.x, j.frontFoot.y, 10, p.dark);
  line(ctx, f.x, j.hipY, j.backFoot.x, j.backFoot.y, 10, p.dark);
  poly(ctx, [[f.x - d * 4, j.hipY - 2], [f.x - d * 22, j.hipY + 20 + Math.sin(t * 3) * 2], [f.x - d * 8, j.hipY + 6]], p.dark);
  // Torso: a slim tapered coat.
  poly(ctx, [
    [j.chestX - fw * 0.26, j.chestY], [j.chestX + fw * 0.26, j.chestY],
    [f.x + fw * 0.18, j.hipY + 4], [f.x - fw * 0.18, j.hipY + 4],
  ], p.main);
  line(ctx, j.chestX, j.chestY + 2, f.x, j.hipY, 3, p.trim);
  // Back arm, then head with its feathered cap.
  line(ctx, j.chestX, j.chestY + 4, j.backHand.x, j.backHand.y, 8, p.main);
  circle(ctx, j.backHand.x, j.backHand.y, 4.6, p.skin);
  circle(ctx, j.headX, j.headY, f.def.height * 0.088, p.skin);
  poly(ctx, [[j.headX - 11, j.headY - 3], [j.headX + 11, j.headY - 3], [j.headX + 6, j.headY - 12], [j.headX - 7, j.headY - 12]], p.dark);
  line(ctx, j.headX - d * 6, j.headY - 11, j.headX - d * 17, j.headY - 19 + Math.sin(t * 6) * 1.6, 3, p.accent);
  // Front arm and the needle: its tip reaches as far as the strike does.
  line(ctx, j.chestX, j.chestY + 4, j.frontHand.x, j.frontHand.y, 8, p.main);
  circle(ctx, j.frontHand.x, j.frontHand.y, 4.6, p.skin);
  const striking = f.state === 'attack' && strikeReach(f) > 0.6;
  const bladeLen = 54 + (striking ? 16 : 0);
  const droop = f.state === 'attack' ? 0 : 12;
  const tipX = j.frontHand.x + d * bladeLen;
  const tipY = j.frontHand.y + droop;
  line(ctx, j.frontHand.x, j.frontHand.y, tipX, tipY, 3.4, p.blade);
  line(ctx, j.frontHand.x, j.frontHand.y, j.frontHand.x + d * 7, j.frontHand.y + 4, 5, p.accent);
  if (striking) circle(ctx, tipX, tipY, 3, '#fff3d6');
}

/** BORUN, the Tide Warden: broad plate, a kettle helm, and an anchor for a gauntlet. */
function drawBorun(ctx, f, t) {
  const p = f.def.palette;
  const d = f.facing;
  const j = pose(f, t);
  const fw = f.def.width;
  // Legs like pier posts.
  line(ctx, f.x, j.hipY, j.frontFoot.x, j.frontFoot.y, 14, p.dark);
  line(ctx, f.x, j.hipY, j.backFoot.x, j.backFoot.y, 14, p.dark);
  // Torso: a barrel of plate with a tide-line trim.
  poly(ctx, [
    [j.chestX - fw * 0.52, j.chestY], [j.chestX + fw * 0.52, j.chestY],
    [f.x + fw * 0.4, j.hipY + 5], [f.x - fw * 0.4, j.hipY + 5],
  ], p.main);
  line(ctx, j.chestX - fw * 0.44, j.chestY + 12, j.chestX + fw * 0.44, j.chestY + 12, 4, p.accent);
  poly(ctx, [[j.chestX - fw * 0.52, j.chestY], [j.chestX + fw * 0.52, j.chestY], [j.chestX + fw * 0.3, j.chestY - 8], [j.chestX - fw * 0.3, j.chestY - 8]], p.light);
  // Back arm and head: skin, then the horned kettle helm.
  line(ctx, j.chestX, j.chestY + 6, j.backHand.x, j.backHand.y, 12, p.main);
  circle(ctx, j.backHand.x, j.backHand.y, 6, p.skin);
  circle(ctx, j.headX, j.headY, f.def.height * 0.09, p.skin);
  poly(ctx, [[j.headX - 13, j.headY - 2], [j.headX + 13, j.headY - 2], [j.headX + 8, j.headY - 14], [j.headX - 8, j.headY - 14]], p.dark);
  line(ctx, j.headX - 12, j.headY - 8, j.headX - 17, j.headY - 15, 3.4, p.blade);
  line(ctx, j.headX + 12, j.headY - 8, j.headX + 17, j.headY - 15, 3.4, p.blade);
  // Front arm, ending in the anchor gauntlet: a fist of iron with shank, bar and flukes.
  line(ctx, j.chestX, j.chestY + 6, j.frontHand.x, j.frontHand.y, 13, p.main);
  const hx = j.frontHand.x;
  const hy = j.frontHand.y;
  circle(ctx, hx, hy, 10.5, p.blade);
  line(ctx, hx, hy + 4, hx + d * 3, hy + 24, 5.4, p.blade);
  line(ctx, hx - 8, hy + 12, hx + 8, hy + 12, 4.4, p.blade);
  line(ctx, hx + d * 3, hy + 24, hx - d * 7, hy + 17, 4.4, p.blade);
  line(ctx, hx + d * 3, hy + 24, hx + d * 13, hy + 17, 4.4, p.blade);
  circle(ctx, hx, hy - 2, 3.4, p.accent);
}

function drawFighter(ctx, f, t) {
  if (f.state === 'ko' || f.state === 'down') { drawDown(ctx, f, t); return; }
  if (f.def.id === 'sable') drawSable(ctx, f, t); else drawBorun(ctx, f, t);
  // A white flash on the first steps of a hurt reaction sells the impact.
  if (f.state === 'hurt' && f.stateSteps <= 4) {
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.ellipse(f.x, f.feetY - f.def.height * 0.55, f.def.width * 0.72, f.def.height * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawProjectile(ctx, p) {
  const glow = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.radius * 3);
  glow.addColorStop(0, p.colour);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - p.radius * 3, p.y - p.radius * 3, p.radius * 6, p.radius * 6);
  ctx.globalAlpha = 1;
  // A rolling body with a foam wake behind it, so the shot reads at a glance: a bright head,
  // two trailing lobes shrinking away, and spray kicked up off the top of the lead lobe.
  circle(ctx, p.x - p.dir * p.radius * 2.6, p.y + p.radius * 0.24, p.radius * 0.34, p.colour);
  circle(ctx, p.x - p.dir * p.radius * 1.8, p.y + p.radius * 0.12, p.radius * 0.5, p.colour);
  circle(ctx, p.x - p.dir * p.radius * 1.1, p.y, p.radius * 0.55, p.colour);
  circle(ctx, p.x, p.y, p.radius * 0.8, p.colour);
  circle(ctx, p.x, p.y, p.radius * 0.42, p.core);
  circle(ctx, p.x - p.dir * p.radius * 0.4, p.y - p.radius * 0.78, p.radius * 0.22, p.core);
  circle(ctx, p.x - p.dir * p.radius * 1.5, p.y - p.radius * 0.55, p.radius * 0.15, p.core);
}

function drawEffects(ctx, effects) {
  for (const p of effects.particles) {
    const k = 1 - p.age / p.life;
    if (p.kind === 'streak') {
      const len = p.size * k;
      const mag = Math.max(1, Math.hypot(p.vx, p.vy));
      ctx.globalAlpha = Math.min(1, k * 1.6);
      line(ctx, p.x, p.y, p.x - (p.vx / mag) * len, p.y - (p.vy / mag) * len, 2.6, p.colour);
    } else if (p.kind === 'ring') {
      ctx.globalAlpha = k * 0.8;
      ctx.strokeStyle = p.colour;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + (1 - k) * 2.4), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'shield') {
      ctx.globalAlpha = k * 0.9;
      ctx.strokeStyle = p.colour;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.1 - k * 0.25), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      ctx.globalAlpha = k * 0.32;
      circle(ctx, p.x, p.y, p.size * (1.6 - k * 0.6), p.colour);
    } else {
      ctx.globalAlpha = k;
      circle(ctx, p.x, p.y, p.size, p.colour);
    }
  }
  ctx.globalAlpha = 1;
  for (const t of effects.texts) {
    const k = 1 - t.age / t.life;
    ctx.globalAlpha = Math.min(1, k * 2);
    text(ctx, String(t.amount), t.x, t.y, 19, t.colour);
  }
  ctx.globalAlpha = 1;
}

/** One health bar: a slanted slab with the damage ghost trailing behind the true health. */
function drawBar(ctx, match, i) {
  const f = match.world.fighters[i];
  const p = f.def.palette;
  const w = 392;
  const h = 23;
  const x = i === 0 ? 26 : W - 26 - w;
  const y = 24;
  const slant = 13;
  const dir = i === 0 ? 1 : -1;
  const slab = () => (i === 0
    ? [[x + slant, y], [x + w, y], [x + w - slant, y + h], [x, y + h]]
    : [[x, y], [x + w - slant, y], [x + w, y + h], [x + slant, y + h]]);
  poly(ctx, slab(), '#12101d');
  // The ghost: health the fighter had a moment ago, draining away in pale cream.
  const ghostFrac = Math.max(0, match.ghost[i] / f.def.hp);
  const hpFrac = Math.max(0, f.hp / f.def.hp);
  const fill = (frac, colour) => {
    if (frac <= 0) return;
    const fw = (w - 6) * frac;
    const fx = dir > 0 ? x + 3 : x + w - 3 - fw;
    ctx.fillStyle = colour;
    ctx.fillRect(fx, y + 3.5, fw, h - 7);
  };
  fill(ghostFrac, '#e9e2d0');
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, p.light);
  grad.addColorStop(1, p.main);
  fill(hpFrac, grad);
  ctx.strokeStyle = 'rgba(244,227,193,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const s = slab();
  ctx.moveTo(s[0][0], s[0][1]);
  for (let k = 1; k < 4; k += 1) ctx.lineTo(s[k][0], s[k][1]);
  ctx.closePath();
  ctx.stroke();
  // Name and title on the outer side, round pips beneath.
  const align = i === 0 ? 'left' : 'right';
  const nameX = i === 0 ? x + 4 : x + w - 4;
  text(ctx, f.def.name, nameX, y - 8, 17, '#f4e3c1', align);
  text(ctx, f.def.title, nameX, y + h + 24, 11.5, 'rgba(244,227,193,0.66)', align, 600);
  for (let pip = 0; pip < 2; pip += 1) {
    const px = i === 0 ? x + 12 + pip * 19 : x + w - 12 - pip * 19;
    circle(ctx, px, y + h + 10, 6, pip < f.wins ? p.accent : 'rgba(255,255,255,0.16)');
  }
}

/**
 * The versus cards of the round intro: one panel per fighter naming all five of their moves
 * with the numbers that make the match-up — reach in pixels, damage, and startup in frames —
 * so the duel about to start can be read at a glance: SABLE's needle is fast and short,
 * BORUN's anchor is slow, long and launches, and each special crosses the whole pier.
 */
function drawVersusCards(ctx, match) {
  for (let i = 0; i < 2; i += 1) {
    const f = match.world.fighters[i];
    const p = f.def.palette;
    const w = 296;
    const h = 128;
    const x = i === 0 ? 16 : W - 16 - w;
    const y = 318;
    ctx.fillStyle = 'rgba(10,8,20,0.78)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = p.main;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    const align = i === 0 ? 'left' : 'right';
    const tx = i === 0 ? x + 12 : x + w - 12;
    text(ctx, `${f.def.name} — ${f.def.title}`, tx, y + 17, 14.5, p.accent, align);
    const rows = [
      ['light', 'LIGHT'], ['heavy', 'HEAVY'], ['low', 'LOW'], ['air', 'AIR'], ['special', 'SPECIAL'],
    ];
    rows.forEach(([key, label], r) => {
      const mv = f.def.moves[key];
      const reach = key === 'special' ? 'full pier' : `reach ${mv.reach}`;
      const band = mv.band === 'mid' ? '' : ` · ${mv.band}`;
      text(ctx, `${label}  ${mv.name} — ${reach} · ${mv.damage} dmg · ${mv.startup}f${band}`, tx, y + 38 + r * 16, 11.5, 'rgba(244,227,193,0.92)', align, 600);
    });
    text(ctx, i === 0 ? 'hold away to block · crouch to block low' : 'double-tap to dash · first to 2 rounds', tx, y + h - 9, 10.5, 'rgba(244,227,193,0.55)', align, 600);
  }
}

/** The timer plaque between the bars. */
function drawTimer(ctx, match) {
  circle(ctx, W / 2, 40, 27, '#2c1e10');
  ctx.strokeStyle = '#c9a35f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W / 2, 40, 27, 0, Math.PI * 2);
  ctx.stroke();
  const seconds = Math.max(0, Math.ceil(match.timerSteps / 60));
  text(ctx, String(seconds), W / 2, 41, 27, seconds <= 10 && match.phase === 'fight' ? '#ff7a5c' : '#f4e3c1');
}

/** The big centre banner of the moment: ROUND, FIGHT, K.O., a name and a verdict. */
function drawBanner(ctx, match) {
  const b = match.banner;
  if (b === null) return;
  const scale = b.scale ?? 1;
  ctx.save();
  ctx.translate(W / 2, 208);
  ctx.scale(scale, scale);
  ctx.globalAlpha = b.alpha ?? 1;
  ctx.lineWidth = 9;
  ctx.strokeStyle = 'rgba(16,10,8,0.85)';
  ctx.font = `900 ${b.size ?? 64}px "Trebuchet MS", "Segoe UI", Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(b.text, 0, 0);
  ctx.fillStyle = b.colour ?? '#ffd9a0';
  ctx.fillText(b.text, 0, 0);
  ctx.restore();
  if (b.sub) {
    ctx.globalAlpha = b.alpha ?? 1;
    text(ctx, b.sub, W / 2, 208 + (b.size ?? 64) * 0.72, 20, '#f4e3c1');
    ctx.globalAlpha = 1;
  }
}

function drawTitle(ctx, match) {
  const grad = ctx.createLinearGradient(0, 60, 0, 300);
  grad.addColorStop(0, 'rgba(10,8,20,0)');
  grad.addColorStop(0.5, 'rgba(10,8,20,0.55)');
  grad.addColorStop(1, 'rgba(10,8,20,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 60, W, 250);
  const titleGrad = ctx.createLinearGradient(0, 108, 0, 168);
  titleGrad.addColorStop(0, '#ffe1a8');
  titleGrad.addColorStop(0.55, '#ff9a4d');
  titleGrad.addColorStop(1, '#7fd4c1');
  ctx.fillStyle = titleGrad;
  ctx.font = '900 66px "Trebuchet MS", "Segoe UI", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ASHES & TIDES', W / 2, 138);
  text(ctx, 'a two-player duel at Lantern Pier', W / 2, 182, 19, '#f4e3c1', 'center', 600);
  const blink = Math.sin(match.animSteps * 0.06) > -0.2;
  if (blink) text(ctx, 'press 1 for one player vs the tide-warden · press 2 (or click) for two players', W / 2, 226, 16.5, '#ffd9a0');
  text(ctx, 'SABLE — A/D move · W jump · S crouch · F light · G heavy · H ember dart · hold away to block', W / 2, 268, 13.5, 'rgba(244,227,193,0.85)', 'center', 600);
  text(ctx, 'BORUN — arrows move · ↓ crouch · , light · . heavy · / tide surge · double-tap a direction to dash', W / 2, 290, 13.5, 'rgba(244,227,193,0.85)', 'center', 600);
}

function drawMatchEnd(ctx, match) {
  ctx.fillStyle = 'rgba(8,6,16,0.45)';
  ctx.fillRect(0, 120, W, 190);
  const winner = match.matchWinner;
  if (winner === null) return;
  text(ctx, `${winner.def.name} WINS THE DUEL`, W / 2, 178, 44, winner.def.palette.accent);
  text(ctx, `${winner.def.name}, ${winner.def.title}, takes the pier tonight`, W / 2, 222, 18, '#f4e3c1', 'center', 600);
  const blink = Math.sin(match.animSteps * 0.06) > -0.2;
  if (blink) text(ctx, 'press Enter or click to fight again · T for the title', W / 2, 268, 16, '#ffd9a0', 'center', 600);
}

/**
 * Draw the whole match. `match` is rounds.js's Match; `dt` is the real seconds since the last
 * frame and only eases the health ghosts — the picture itself comes from simulation state.
 */
export function drawMatch(ctx, match, dt) {
  const world = match.world;
  const t = match.animSteps / 60;
  // Ease the damage ghosts toward the truth.
  for (let i = 0; i < 2; i += 1) {
    const f = world.fighters[i];
    if (match.ghost[i] > f.hp) match.ghost[i] = Math.max(f.hp, match.ghost[i] - f.def.hp * dt * 0.55);
    else match.ghost[i] = f.hp;
  }
  drawStage(ctx, t);
  const shake = match.effects.shakeOffset();
  ctx.save();
  ctx.translate(shake.x, shake.y);
  for (const f of world.fighters) drawShadow(ctx, f);
  // The farther fighter draws first so the nearer one overlaps at the clinch.
  const order = [...world.fighters].sort((a, b) => a.air - b.air);
  for (const f of order) drawFighter(ctx, f, t);
  for (const p of world.projectiles) drawProjectile(ctx, p);
  drawEffects(ctx, match.effects);
  ctx.restore();
  if (match.effects.flash > 0) {
    ctx.fillStyle = `rgba(255,244,220,${match.effects.flash * 0.4})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (match.phase !== 'title') {
    drawBar(ctx, match, 0);
    drawBar(ctx, match, 1);
    drawTimer(ctx, match);
  }
  if (match.phase === 'title') drawTitle(ctx, match);
  if (match.phase === 'matchEnd') drawMatchEnd(ctx, match);
  if (match.phase === 'intro') drawVersusCards(ctx, match);
  drawBanner(ctx, match);
  if (match.paused) {
    ctx.fillStyle = 'rgba(8,6,16,0.55)';
    ctx.fillRect(0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, H / 2, 40, '#f4e3c1');
  }
  if (match.phase !== 'title') {
    text(ctx, match.mode === 'cpu' ? 'one player — P pause · M sound' : 'two players — P pause · M sound', W / 2, H - 14, 12, 'rgba(244,227,193,0.5)', 'center', 600);
  }
}
