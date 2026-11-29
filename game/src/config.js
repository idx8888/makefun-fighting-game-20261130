// config.js — every number that shapes a fight in ASHES & TIDES lives here: the arena, the two
// fighters and their move tables. A move is frames all the way down (startup, active, recovery),
// a reach in pixels, a damage and the stun it deals, so a match-up is something you can read off
// this file: SABLE is quick with a short needle, BORUN is slow with a long anchor arm.

export const VIEW = { width: 960, height: 540 };
export const GROUND_Y = 452;            // where the fighters' feet stand, in view pixels
export const STAGE_LEFT = 36;           // walls of the pier: a fighter's centre never crosses these
export const STAGE_RIGHT = VIEW.width - 36;
export const GRAVITY = 2600;            // px per second squared
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const STEP = 1 / 60;             // the fixed simulation step, seconds

// One move. `band` is where it must be blocked: 'mid' is blocked standing or crouching, 'low'
// only crouching, 'high' only standing. Frames are simulation steps at 60 per second.
function move(fields) {
  return Object.freeze({
    startup: 0, active: 3, recovery: 10, reach: 60, band: 'mid',
    damage: 40, chip: 4, hitstun: 14, blockstun: 8, knockback: 120,
    hitstop: 3, launch: 0, advance: 0, ...fields,
  });
}

export const FIGHTERS = [
  {
    id: 'sable',
    name: 'SABLE',
    title: 'the Ember Fencer',
    hp: 950,
    walkSpeed: 265,
    dashSpeed: 640,
    jumpVelocity: 1010,
    width: 40,          // body half-extent is width / 2 either side of the centre line
    height: 118,
    palette: {
      main: '#c33d2e', dark: '#7e2118', light: '#e8714f', skin: '#e8b48c',
      accent: '#ffb347', blade: '#ffd9a0', trim: '#f4e3c1',
    },
    moves: {
      light: move({ name: 'Needle Lunge', startup: 5, active: 3, recovery: 9, reach: 64, damage: 45, chip: 4, hitstun: 13, blockstun: 7, knockback: 130, hitstop: 3, advance: 300 }),
      heavy: move({ name: 'Crescent Brand', startup: 11, active: 4, recovery: 19, reach: 88, damage: 95, chip: 9, hitstun: 20, blockstun: 11, knockback: 240, hitstop: 6, advance: 380 }),
      low: move({ name: 'Low Flick', startup: 6, active: 3, recovery: 11, reach: 60, band: 'low', damage: 40, chip: 4, hitstun: 12, blockstun: 7, knockback: 110, hitstop: 3, advance: 60 }),
      air: move({ name: 'Diving Pin', startup: 7, active: 5, recovery: 12, reach: 58, band: 'high', damage: 55, chip: 5, hitstun: 15, blockstun: 8, knockback: 170, hitstop: 4 }),
      special: move({ name: 'Ember Dart', startup: 13, active: 2, recovery: 21, reach: 0, damage: 60, chip: 6, hitstun: 16, blockstun: 9, knockback: 150, hitstop: 4 }),
    },
    projectile: { speed: 640, radius: 10, life: 1.4, colour: '#ffb347', core: '#fff3d6' },
  },
  {
    id: 'borun',
    name: 'BORUN',
    title: 'the Tide Warden',
    hp: 1100,
    walkSpeed: 185,
    dashSpeed: 520,
    jumpVelocity: 920,
    width: 56,
    height: 132,
    palette: {
      main: '#1f6f77', dark: '#0f4046', light: '#39a0a8', skin: '#c99b76',
      accent: '#7fd4c1', blade: '#9fb6bd', trim: '#d8e6e2',
    },
    moves: {
      light: move({ name: 'Gauntlet Jab', startup: 7, active: 3, recovery: 12, reach: 68, damage: 60, chip: 6, hitstun: 15, blockstun: 8, knockback: 170, hitstop: 4, advance: 150 }),
      heavy: move({ name: 'Anchor Sweep', startup: 16, active: 5, recovery: 25, reach: 102, damage: 140, chip: 14, hitstun: 26, blockstun: 14, knockback: 330, hitstop: 8, launch: 260, advance: 220 }),
      low: move({ name: 'Tide Hook', startup: 8, active: 3, recovery: 14, reach: 64, band: 'low', damage: 55, chip: 5, hitstun: 14, blockstun: 8, knockback: 150, hitstop: 4, advance: 60 }),
      air: move({ name: 'Harbour Drop', startup: 9, active: 6, recovery: 16, reach: 66, band: 'high', damage: 110, chip: 11, hitstun: 22, blockstun: 12, knockback: 260, hitstop: 6 }),
      special: move({ name: 'Tide Surge', startup: 18, active: 2, recovery: 27, reach: 0, damage: 90, chip: 9, hitstun: 20, blockstun: 11, knockback: 220, hitstop: 5 }),
    },
    projectile: { speed: 430, radius: 16, life: 2.2, colour: '#7fd4c1', core: '#eafffa' },
  },
];

// What each player presses. Player 1 on the left hand (WASD to move, F/G/H to strike),
// player 2 on the right (arrows to move, , . / to strike). Blocking is holding away from the
// opponent, or holding down to crouch-block a low.
export const KEYMAPS = [
  { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', light: 'KeyF', heavy: 'KeyG', special: 'KeyH' },
  { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', light: 'Comma', heavy: 'Period', special: 'Slash' },
];

// The empty input one frame reads: directions as -1/0/1 and buttons as held booleans.
export function blankInput() {
  return { x: 0, down: false, jump: false, light: false, heavy: false, special: false };
}
