// BRINK v5 — keyboard and touch input, with a 6-frame input buffer.
// P1 (left): A/D move, W jump, S block, F light, G heavy, H special,
// R reach, T launcher, E rush, Q throw, V dash, B sweep, Z air strike,
// X dive, N counter, C super. P2 (right): arrows move/jump/block,
// K light, L heavy, ; special, O reach, P launcher, ' rush, U throw,
// I super, J air strike, , dive, M dash, . sweep, / counter.
// On touch devices the solo-mode pad (Pointer Events) feeds the same
// intents: the twelve pad buttons cover movement, the six strike
// classes, THROW, SUPER and BLOCK; the remaining classes live on the
// keyboard in versus and solo play alike.

import { INPUT_BUFFER_FRAMES } from './config.js';

/** The intents a controller can express in one frame. */
export function blankIntent() {
  return {
    left: false, right: false, jump: false, block: false,
    light: false, heavy: false, special: false,
    reach: false, launcher: false, rush: false,
    throw: false, dash: false, sweep: false,
    air: false, dive: false, counter: false, super: false,
  };
}

const BUFFERED = ['light', 'heavy', 'special', 'reach', 'launcher', 'rush', 'jump',
  'throw', 'dash', 'sweep', 'air', 'dive', 'counter', 'super'];

const P1_KEYS = {
  KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'block',
  KeyF: 'light', KeyG: 'heavy', KeyH: 'special',
  KeyR: 'reach', KeyT: 'launcher', KeyE: 'rush',
  KeyQ: 'throw', KeyV: 'dash', KeyB: 'sweep',
  KeyZ: 'air', KeyX: 'dive', KeyN: 'counter', KeyC: 'super',
};
const P2_KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'block',
  KeyK: 'light', KeyL: 'heavy', Semicolon: 'special',
  KeyO: 'reach', KeyP: 'launcher', Quote: 'rush',
  KeyU: 'throw', KeyI: 'super', KeyJ: 'air', Comma: 'dive',
  KeyM: 'dash', Period: 'sweep', Slash: 'counter',
};

/**
 * A keyboard controller for one player. Tracks held keys and a short
 * buffer of freshly pressed attack buttons, so an attack pressed a few
 * frames early still comes out when the fighter recovers (input
 * buffer, 6 frames).
 */
export class KeyboardController {
  constructor(keyMap) {
    this.keyMap = keyMap;
    this.held = new Set();
    this.buffer = []; // { intent, framesLeft }
  }
  onKeyDown(code) {
    const intent = this.keyMap[code];
    if (!intent) return false;
    if (!this.held.has(code)) {
      this.held.add(code);
      if (BUFFERED.includes(intent)) {
        this.buffer.push({ intent, framesLeft: INPUT_BUFFER_FRAMES });
      }
    }
    return true;
  }
  onKeyUp(code) {
    this.held.delete(code);
  }
  /** Read this frame's intent and age the buffer. */
  read() {
    const out = blankIntent();
    for (const code of this.held) {
      const intent = this.keyMap[code];
      if (intent) out[intent] = true;
    }
    for (const b of this.buffer) {
      if (b.framesLeft > 0) out[b.intent] = true;
    }
    this.buffer = this.buffer.filter((b) => --b.framesLeft > 0);
    return out;
  }
  /** Clear the buffer (round start, mode change). */
  clear() {
    this.buffer = [];
  }
}

/**
 * A touch pad controller (Pointer Events) for solo play on iPad.
 * Buttons feed the same intents as the keyboard, so one combat path
 * serves both.
 */
export class TouchController {
  constructor() {
    this.held = new Set();
    this.buffer = [];
  }
  press(intent) {
    this.held.add(intent);
    if (BUFFERED.includes(intent)) {
      this.buffer.push({ intent, framesLeft: INPUT_BUFFER_FRAMES });
    }
  }
  release(intent) {
    this.held.delete(intent);
  }
  read() {
    const out = blankIntent();
    for (const intent of this.held) out[intent] = true;
    for (const b of this.buffer) {
      if (b.framesLeft > 0) out[b.intent] = true;
    }
    this.buffer = this.buffer.filter((b) => --b.framesLeft > 0);
    return out;
  }
  clear() {
    this.buffer = [];
    this.held.clear();
  }
}

/** Build the two keyboard controllers for versus mode. */
export function makeVersusControllers() {
  return { p1: new KeyboardController(P1_KEYS), p2: new KeyboardController(P2_KEYS) };
}

/**
 * The touch pad's buttons, in 1280x720 game coordinates — the single
 * source the renderer draws and the pointer handlers hit-test, so the
 * two can never drift apart. Twelve buttons: movement (◀ ▶ JUMP)
 * bottom left; bottom right a 3x3 grid — the six strike classes,
 * THROW, SUPER and BLOCK.
 */
export const PAD_BUTTONS = [
  // Movement, one row, bottom left.
  { intent: 'left', label: '◀', x: 16, y: 396, w: 84, h: 60 },
  { intent: 'right', label: '▶', x: 108, y: 396, w: 84, h: 60 },
  { intent: 'jump', label: 'JUMP', x: 200, y: 396, w: 84, h: 60 },
  // Strikes and answers, a 3x3 grid, bottom right.
  { intent: 'light', label: 'LIGHT', x: 972, y: 264, w: 92, h: 60 },
  { intent: 'heavy', label: 'HEAVY', x: 1072, y: 264, w: 92, h: 60 },
  { intent: 'special', label: 'SPECIAL', x: 1172, y: 264, w: 92, h: 60 },
  { intent: 'reach', label: 'REACH', x: 972, y: 330, w: 92, h: 60 },
  { intent: 'launcher', label: 'LAUNCHER', x: 1072, y: 330, w: 92, h: 60 },
  { intent: 'rush', label: 'RUSH', x: 1172, y: 330, w: 92, h: 60 },
  { intent: 'throw', label: 'THROW', x: 972, y: 396, w: 92, h: 60 },
  { intent: 'super', label: 'SUPER', x: 1072, y: 396, w: 92, h: 60 },
  { intent: 'block', label: 'BLOCK', x: 1172, y: 396, w: 92, h: 60 },
];

/** The intents the touch pad covers (the rest are keyboard-only). */
export const PAD_INTENTS = PAD_BUTTONS.map((b) => b.intent);

/**
 * Tracks which pad button each active pointer holds, by pointerId. A
 * press is released by pointerId alone — never by where the finger
 * lifts — so sliding off a button cannot leave an intent stuck, and
 * two fingers can hold two buttons at once.
 */
export class PointerTracker {
  constructor(controller) {
    this.controller = controller;
    this.held = new Map(); // pointerId -> intent
  }
  /** A pointer went down on a pad button: hold that intent for it. */
  down(pointerId, intent) {
    this.held.set(pointerId, intent);
    this.controller.press(intent);
  }
  /**
   * A pointer lifted or was cancelled: release exactly the intent it
   * held, wherever the finger happens to be now. If another pointer
   * still holds the same intent, it stays held. Returns the released
   * intent, or null when the pointer held nothing.
   */
  up(pointerId) {
    const intent = this.held.get(pointerId);
    if (intent === undefined) return null;
    this.held.delete(pointerId);
    if (![...this.held.values()].includes(intent)) this.controller.release(intent);
    return intent;
  }
  /** Forget every pointer (screen change): nothing stays held. */
  clear() {
    this.held.clear();
    this.controller.clear();
  }
}

/** True when this device has a coarse (touch) pointer: show the touch pad. */
export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
}
