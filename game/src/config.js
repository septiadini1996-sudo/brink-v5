// BRINK v5 — shared tuning: field geometry, timing and the colour book.
// The playfield is a fixed 1280x720 logical space and the renderer scales
// it to the window, so no rule depends on the screen size. The bridge is
// 10 m wide at 100 px per metre: every edge distance and flight distance
// printed on screen is a real number out of the simulation.

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step in seconds: 60 updates a second at any refresh rate. */
export const STEP = 1 / 60;

/** Pixels per metre on the bridge. */
export const PX_PER_M = 100;

/** The bridge deck: fighters stand and fight between these x coordinates. */
export const BRIDGE = { left: 140, right: 1140, top: 600, widthM: 10 };

/** Gravity in px/s^2, shared by jumps and knockback arcs. */
export const GRAVITY = 2600;

export const TIMER_SECONDS = 99;
export const ROUNDS_TO_WIN = 2;

/** Frames of input buffering: an attack pressed slightly early still comes out. */
export const INPUT_BUFFER_FRAMES = 6;

/** Chip damage (in DAMAGE %) a blocked hit still deals. */
export const CHIP_DAMAGE = 1;

/**
 * Frames after a landed hit in which the next landed hit still counts as
 * the same combo. The combo counter, the HUD readout and the combo trials
 * all read this one number.
 */
export const COMBO_WINDOW_FRAMES = 45;

/** Frames the giant BLOCKED! callout stays on screen after a blocked hit. */
export const BLOCK_FLASH_FRAMES = 75;

/** Frames the giant GUARD BREAK! callout stays on screen after a break. */
export const GUARD_FLASH_FRAMES = 90;

/** Frames the OVERDRIVE super banner stays on screen after a super fires. */
export const SUPER_FLASH_FRAMES = 90;

/** Frames the COUNTER! callout stays on screen after a counter lands. */
export const COUNTER_FLASH_FRAMES = 60;

/**
 * Guard strain: blocking a hit adds strain (guard-strain.js); at 100 the
 * guard shatters. Strain decays only after this many frames without a
 * blocked hit, so pressure must be kept up to break a guard.
 */
export const STRAIN_MAX = 100;
export const STRAIN_GRACE_FRAMES = 50;
export const STRAIN_DECAY_PER_FRAME = 0.45;

/**
 * OVERDRIVE meter: filled by dealing damage and by taking it
 * (overdrive.js); at 100 a fighter's signature SUPER is armed. The meter
 * survives rounds — a super earned in round 1 can be spent in round 2.
 */
export const METER_MAX = 100;

export const PALETTE = {
  skyDay: '#f7c873',
  skyDusk: '#e07856',
  skyNight: '#1c2340',
  gorge: '#241a2e',
  gorgeDeep: '#120d1a',
  bridge: '#6b5a44',
  bridgeDark: '#4a3d2e',
  bridgeEdge: '#c9a86a',
  panel: '#14101d',
  panelEdge: '#3a2f52',
  text: '#f5efe0',
  muted: '#b8ab8d',
  gold: '#f2c94c',
  red: '#e5534b',
  teal: '#3fc1c9',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/**
 * The headline face: a condensed black grotesque — the poster type
 * of the bracket's champions. Falls back to the system sans where
 * the condensed face is not installed; the weight carries the read.
 */
export const FONT_HEAD = '"Noto Sans Condensed", "Arial Narrow", "Liberation Sans Narrow", system-ui, sans-serif';

/** Deterministic RNG (mulberry32): the same seed always gives the same match. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a number between lo and hi. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Round to one decimal for on-screen numbers. */
export function r1(v) {
  return Math.round(v * 10) / 10;
}
