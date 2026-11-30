// BRINK v5 — the training room: a practice mode against a dummy the
// player picks, on an infinite clock, with the engine's real geometry
// drawn over the beasts — the hurt box (the body box combat resolves
// against), the hit box (the active strike's reach, the same numbers
// attackReaches tests), and the throw reach (the same gate
// throwConnects enforces). Around the boxes: a live FRAME DATA panel
// and FRAME BAR read from the move tables, a LAST 8 PRESSES log of
// the player's real inputs, and a FOLD meter per fighter that fills
// as their blows land — clean or blocked, combat.js counts both in
// stats.hits — measured against the beast's own crease count from
// fighters.js. Nothing here invents a number: every readout is the
// simulation's own, drawn where a student of the game can study it.

import { clamp } from './config.js';
import { blankIntent } from './input.js';
import { cpuIntent, cpuLevelById } from './ai.js';
import { throwRangeCm, restartRound } from './combat.js';

/** The dummy's three behaviours, cycled with TAB in the room. */
export const DUMMY_MODES = [
  { id: 'stand', label: 'STAND' },
  { id: 'block', label: 'BLOCK' },
  { id: 'cpu', label: 'CPU' },
];

/** A fresh training session: dummy on BLOCK, an empty press log. */
export function createTrainingState(dummyMode = 'block') {
  return {
    dummyMode,
    frame: 0, // training frames elapsed (the press log's clock)
    presses: [], // { label, frame } newest last, capped at 8 shown
    prev: blankIntent(), // last frame's P1 intent, for rising edges
    lastMove: null, // the last move P1 started (the frame-data subject)
    lastAttack: null, // the live attack object, to spot a move starting
  };
}

/** Cycle the dummy's behaviour: STAND -> BLOCK -> CPU -> STAND. */
export function cycleDummyMode(state) {
  const ids = DUMMY_MODES.map((m) => m.id);
  const next = ids[(ids.indexOf(state.dummyMode) + 1) % ids.length];
  state.dummyMode = next;
  return next;
}

/** The dummy's intent for this frame, by its behaviour. */
export function dummyIntent(state, match) {
  if (state.dummyMode === 'block') {
    const out = blankIntent();
    out.block = true;
    return out;
  }
  if (state.dummyMode === 'cpu') {
    return cpuIntent(match.p2, match.p1, cpuLevelById('rival'), match.rng);
  }
  return blankIntent(); // stand: the dummy takes what comes
}

/** The attack intents the press log records, in display order. */
const PRESS_KEYS = ['light', 'heavy', 'special', 'reach', 'launcher', 'rush',
  'throw', 'dash', 'sweep', 'air', 'dive', 'counter', 'super', 'jump'];

/**
 * Record P1's fresh presses: a press is the rising edge of an attack
 * intent, labelled with the direction held at the time (▼+ for a
 * blocking hand, ←/→ for a moving one) — the log a student reads to
 * check their own hands. Ages are frames since the press, counted on
 * the training clock.
 */
export function recordPresses(state, intent) {
  state.frame += 1;
  for (const key of PRESS_KEYS) {
    if (intent[key] && !state.prev[key]) {
      const dir = intent.block ? '▼+' : intent.left ? '←+' : intent.right ? '→+' : '';
      state.presses.push({ label: dir + key.toUpperCase(), frame: state.frame });
      if (state.presses.length > 24) state.presses.shift();
    }
  }
  state.prev = { ...intent };
}

/** The last 8 presses, newest first, each with its age in frames. */
export function recentPresses(state) {
  return state.presses.slice(-8).reverse()
    .map((p) => ({ label: p.label, framesAgo: state.frame - p.frame }));
}

/**
 * The hurt box: the body box itself — x centred on the body, `height`
 * tall from the feet. This is the rectangle bodiesOverlap and
 * attackReaches measure against, drawn where the engine keeps it.
 */
export function hurtBoxRect(f) {
  const b = f.body;
  return { x: b.x - b.width / 2, y: b.y - b.height, w: b.width, h: b.height };
}

/**
 * The hit box of a live strike: from the attacker's front edge to the
 * full reach of the move — the span attackReaches accepts a victim
 * centre into (half-widths plus reachCm, 1 cm = 1 px) — and 140 px
 * tall, the engine's vertical tolerance. Null when no strike is out
 * (or for a COUNTER stance, which has no hit box of its own: it only
 * answers).
 */
export function hitBoxRect(f) {
  if (f.state !== 'attack' || !f.attack || f.attack.counter) return null;
  const b = f.body;
  const front = b.x + f.facing * (b.width / 2);
  const tip = b.x + f.facing * (b.width / 2 + f.attack.reachCm);
  return {
    x: Math.min(front, tip), y: b.y - 140,
    w: Math.abs(tip - front), h: 140,
  };
}

/**
 * The throw reach: the floor band in front of a fighter inside which
 * a victim's centre can be thrown — half-widths plus the fighter's
 * personal throw gate (throwRangeCm, the number throwConnects uses).
 */
export function throwReachRect(f) {
  const b = f.body;
  const span = b.width / 2 + throwRangeCm(f) + b.width / 2;
  const tip = b.x + f.facing * span;
  return {
    x: Math.min(b.x, tip), y: b.y - 26,
    w: Math.abs(tip - b.x), h: 26,
  };
}

/** Axis-aligned rectangle overlap — the training probe's ruler. */
export function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** The frame bar's model for one move at one elapsed frame count. */
export function frameBarFor(move, elapsed) {
  const total = move.startup + move.active + move.recovery;
  return {
    move,
    total,
    elapsed: clamp(elapsed, 0, total),
    segments: [
      { phase: 'startup', label: 'START-UP', frames: move.startup, color: '#57a773' },
      { phase: 'active', label: 'ACTIVE', frames: move.active, color: '#e5534b' },
      { phase: 'recovery', label: 'RECOVERY', frames: move.recovery, color: '#4b7de5' },
    ],
  };
}

/**
 * The frame bar's model for a fighter's live strike: the move's three
 * phases with their real frame counts, and the playhead — frames
 * elapsed into the move, read off the fighter's state exactly as
 * combat.js counts it. Null when no strike is out.
 */
export function frameBarModel(f) {
  if (!f.attack) return null;
  const total = f.attack.startup + f.attack.active + f.attack.recovery;
  return frameBarFor(f.attack, total - f.stateT);
}

/**
 * A fighter's FOLD meter, 0..100: every blow they land — clean or
 * blocked, both counted in stats.hits by combat.js — folds 20% more
 * of the beast. Five landed blows complete the fold.
 */
export function foldPct(f) {
  return clamp(f.stats.hits * 20, 0, 100);
}

/** Creases folded so far, against the beast's own crease count. */
export function creasesFolded(f) {
  return Math.round((foldPct(f) / 100) * f.def.fold.creases);
}

/** True when the fold is complete — the meter's ready state. */
export function foldReady(f) {
  return foldPct(f) >= 100;
}

/**
 * Settle a finished training round: the room has no loser. Scores,
 * the rounds record and the winner are wiped, positions reset
 * through the engine's own round restart, and the clock goes back
 * to infinite. Stats survive — they are the fold meter's memory —
 * and resetPositions (inside restartRound) already returns damage
 * and strain to zero.
 */
export function resetTrainingRound(match) {
  match.rounds = [];
  match.p1.roundsWon = 0;
  match.p2.roundsWon = 0;
  match.winner = null;
  match.endCause = '';
  restartRound(match); // combat.js's own reset path, from either end phase
  match.round = 1;
  match.phase = 'fight';
  match.timerFrames = Number.POSITIVE_INFINITY;
}
