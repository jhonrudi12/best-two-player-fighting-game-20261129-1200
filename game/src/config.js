// Ember Clash — tuning, palette and move data in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GRAVITY = 2300;
export const JUMP_VELOCITY = -860;

/** Round rules: best of 3 (first to 2 round wins), 60 seconds a round. */
export const ROUND = { time: 60, winsToTakeMatch: 2 };

export const FIGHTER = {
  width: 78,
  height: 190,
  walkSpeed: 300,
  hp: 100,
};

/** Move data, in frames at 60 fps. Ranges are in pixels from the attacker's front. */
export const MOVES = {
  jab: { startup: 5, active: 3, recover: 9, range: 100, damage: 4, hitstun: 11, blockstun: 7, knockback: 90, hitstop: 3, shake: 3 },
  heavy: { startup: 11, active: 4, recover: 17, range: 106, damage: 9, hitstun: 19, blockstun: 11, knockback: 280, hitstop: 5, shake: 7 },
  kick: { startup: 8, active: 4, recover: 14, range: 140, damage: 7, hitstun: 15, blockstun: 9, knockback: 200, hitstop: 4, shake: 5 },
  special: { startup: 13, active: 2, recover: 20, range: 60, damage: 10, hitstun: 16, blockstun: 10, knockback: 240, hitstop: 5, shake: 6, cooldownFrames: 300, projectileSpeed: 560 },
};

/** Per-fighter flavour: Kira is a touch quicker, Bram hits a touch harder. */
export const FIGHTERS = [
  {
    name: 'KIRA',
    title: 'Ember Fist',
    gi: '#e5484d', giDark: '#a92f33', pants: '#2b2f3a', skin: '#f2c094',
    accent: '#ffb020', specialColor: '#ff7a1a', specialName: 'Ember Bolt',
    walkSpeed: 315, jabDamage: 4, heavyDamage: 8, kickRange: 138,
  },
  {
    name: 'BRAM',
    title: 'Storm Breaker',
    gi: '#2fb3a8', giDark: '#1d7d76', pants: '#232a3d', skin: '#e8b48a',
    accent: '#7fe7ff', specialColor: '#37b6ff', specialName: 'Storm Bolt',
    walkSpeed: 285, jabDamage: 5, heavyDamage: 10, kickRange: 148,
  },
];

export const PALETTE = {
  backdrop: '#0d0a18',
  skyTop: '#1b1035',
  skyMid: '#4a2050',
  skyLow: '#c65a2e',
  sun: '#ffb020',
  skylineFar: '#241a3d',
  skylineNear: '#17112b',
  roof: '#241c33',
  roofEdge: '#3a2d52',
  floorLine: '#4a3a68',
  panel: '#171226',
  panelEdge: '#3d2d63',
  text: '#f5efe4',
  muted: '#b9aed4',
  gold: '#ffb020',
  red: '#ff4d5e',
  blue: '#37b6ff',
  green: '#5ee08a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.best';

/**
 * On-screen touch buttons (mouse play): two clusters at the bottom corners, drawn
 * by the renderer and hit-tested by input.js. Each entry: { id, x, y, w, h, label, player, action }.
 * Coordinates are in the 1280x720 logical field.
 */
export const TOUCH_BUTTONS = [
  { id: 'p1-left', x: 24, y: 636, w: 52, h: 52, label: '◀', player: 0, action: 'left' },
  { id: 'p1-right', x: 84, y: 636, w: 52, h: 52, label: '▶', player: 0, action: 'right' },
  { id: 'p1-jump', x: 144, y: 636, w: 52, h: 52, label: '▲', player: 0, action: 'jump' },
  { id: 'p1-block', x: 204, y: 636, w: 52, h: 52, label: 'BLK', player: 0, action: 'block' },
  { id: 'p1-jab', x: 264, y: 636, w: 56, h: 52, label: 'JAB', player: 0, action: 'jab' },
  { id: 'p1-kick', x: 328, y: 636, w: 56, h: 52, label: 'KICK', player: 0, action: 'kick' },
  { id: 'p1-special', x: 392, y: 636, w: 56, h: 52, label: 'SPC', player: 0, action: 'special' },
  { id: 'p2-left', x: 1204, y: 636, w: 52, h: 52, label: '◀', player: 1, action: 'left' },
  { id: 'p2-right', x: 1144, y: 636, w: 52, h: 52, label: '▶', player: 1, action: 'right' },
  { id: 'p2-jump', x: 1084, y: 636, w: 52, h: 52, label: '▲', player: 1, action: 'jump' },
  { id: 'p2-block', x: 1024, y: 636, w: 52, h: 52, label: 'BLK', player: 1, action: 'block' },
  { id: 'p2-jab', x: 960, y: 636, w: 56, h: 52, label: 'JAB', player: 1, action: 'jab' },
  { id: 'p2-kick', x: 896, y: 636, w: 56, h: 52, label: 'KICK', player: 1, action: 'kick' },
  { id: 'p2-special', x: 832, y: 636, w: 56, h: 52, label: 'SPC', player: 1, action: 'special' },
];
