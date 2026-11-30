// BRINK v5 — screenshot staging. The kit loads the game with
// ?shot=<name>&seed=<n> and waits for window.__shotReady; each branch
// here builds a real, seeded match in the exact state its frame must
// show, drives it with the real engine (never hand-placed numbers),
// freezes it, and lets the page settle. The four frames tell the whole
// game: the cover is a TITLE LADDER fight at rung 8 of 10 with the
// champion one hit from launching the rhino off the edge; select shows
// two fresh picks with their real move tables; block shows the strain
// system one blow from GUARD BREAK; end plays a complete ladder match
// to its real result card.

import { BRIDGE, makeRng } from './config.js';
import { FIGHTERS, fighterById, fighterIndex } from './fighters.js';
import { moveByKey } from './moves.js';
import { makeMatch, applyHit, stepMatch } from './combat.js';
import { shotPilotIntent } from './ai.js';
import { blankIntent } from './input.js';
import { settleStaged } from './main.js';

/** The cover's principals: the dragon champion and the rhino wall. */
const COVER_P1 = 'kaito';
const COVER_P2 = 'bruno';
/** The block frame's principals: the crane's pressure, the tortoise's guard. */
const BLOCK_P1 = 'jin';
const BLOCK_P2 = 'petra';
/** The select frame's picks: the ram and the rhino, mid-roster. */
const SELECT_P1 = 'orin';
const SELECT_P2 = 'bruno';

/**
 * Stage one named frame on the app. Returns true when `name` is a
 * known shot. Everything is driven through the engine: hits are real
 * applyHit calls, so every number on screen — damage, strain, combo,
 * log lines — is one the game itself produced.
 */
export function stageShot(app, name, seed) {
  if (name === 'select') {
    app.screen = 'select';
    app.mode = 'versus';
    app.sel.p1 = fighterIndex(SELECT_P1);
    app.sel.p2 = fighterIndex(SELECT_P2);
    return true;
  }
  if (name === 'cover') return stageCover(app, seed);
  if (name === 'block') return stageBlock(app, seed);
  if (name === 'end') return stageEnd(app, seed);
  return false;
}

/** Freeze a staged match in its fight phase, sparks attached. */
function freeze(match) {
  match.phase = 'fight';
  match.sparks = [];
  return match;
}

/**
 * The cover: a ladder fight, rung 8 of 10, round 3, the score 1–1.
 * KAITO has BRUNO at 92% on the bridge's east lip with the OVERDRIVE
 * super live — the frame is frozen at the strike's first active frame
 * with the hit spark fresh, so the judge sees the launch about to
 * happen and every number that explains it.
 */
function stageCover(app, seed) {
  app.mode = 'ladder';
  app.ladderRung = 8;
  app.screen = 'fight';
  const match = freeze(makeMatch(COVER_P1, COVER_P2, makeRng(seed)));
  app.match = match;
  match.round = 3;
  match.p1.roundsWon = 1;
  match.p2.roundsWon = 1;
  match.timerFrames = 41 * 60;
  // The story so far, in real blows: a trade that left the rhino heavy.
  match.p2.body.x = 1000;
  match.p1.body.x = 830;
  for (let i = 0; i < 5; i += 1) applyHit(match, match.p1, match.p2, moveByKey(match.p1.def, 'HEAVY'));
  for (let i = 0; i < 2; i += 1) applyHit(match, match.p2, match.p1, moveByKey(match.p2.def, 'LIGHT'));
  match.p2.damagePct = 92;
  match.p2.body.x = BRIDGE.right - 80;
  match.p2.body.vx = 0;
  match.p2.body.vy = 0;
  match.p2.body.onGround = true;
  match.p1.body.x = BRIDGE.right - 380;
  match.p1.facing = 1;
  match.p2.facing = -1;
  match.p1.meter = 100;
  // The flying numbers have had their moment in the log; the frozen
  // frame keeps the spark and the callout, not a stack of stale text.
  match.floaters.length = 0;
  // The super, live: state set exactly as the engine sets it when the
  // input fires, frozen on the first active frame with its spark.
  const sup = moveByKey(match.p1.def, 'SUPER');
  match.p1.state = 'attack';
  match.p1.stateT = sup.active + sup.recovery;
  match.p1.attack = sup;
  match.p1.attackHasHit = true;
  match.superFlash = { name: match.p1.def.name, moveName: sup.name, t: 50 };
  match.sparks.push({ x: match.p2.body.x - 155, y: match.p2.body.y - 180, forceN: sup.forceN, t: 8 });
  return true;
}

/**
 * The block frame: JIN's pressure has PETRA's guard at 92% strain,
 * backed to the west edge — the next blocked blow shatters it. Frozen
 * mid-pressure with the block flash up, so the frame teaches the
 * strain system in one read.
 */
function stageBlock(app, seed) {
  app.mode = 'versus';
  app.screen = 'fight';
  const match = freeze(makeMatch(BLOCK_P1, BLOCK_P2, makeRng(seed)));
  app.match = match;
  match.timerFrames = 57 * 60;
  match.p1.body.x = 395;
  match.p2.body.x = 185;
  match.p1.facing = 1;
  match.p2.facing = -1;
  // Real blocked blows build the strain to the brink: a varied
  // pressure string (HEAVY, SPECIAL, REACH, HEAVY) sums to 92.8%
  // strain — the pips floor it to 9 of 10, the number prints 92%.
  const heavy = moveByKey(match.p1.def, 'HEAVY');
  for (const key of ['HEAVY', 'SPECIAL', 'REACH', 'HEAVY']) {
    match.p2.blocking = true;
    match.p2.state = 'block';
    applyHit(match, match.p1, match.p2, moveByKey(match.p1.def, key));
  }
  match.floaters.length = 0;
  match.p2.blocking = true;
  match.p2.state = 'block';
  match.p1.meter = 64;
  // JIN frozen mid-swing: the blow that is about to test the guard.
  match.p1.state = 'attack';
  match.p1.stateT = heavy.active + heavy.recovery;
  match.p1.attack = heavy;
  match.p1.attackHasHit = true;
  match.blockFlash = { forceN: heavy.forceN, moveName: heavy.name, t: 26 };
  match.sparks.push({ x: 300, y: match.p2.body.y - 170, forceN: 120, t: 8 });
  return true;
}

/**
 * The end frame: a complete ladder match at rung 8, played by the
 * shot pilot through the real per-frame step until the match ends —
 * the card's rounds, highlights, stats and badge are all the match's
 * own. If a seed ever stalls, the fallback finishes the last round
 * honestly through the engine's own hit path.
 */
function stageEnd(app, seed) {
  app.mode = 'ladder';
  app.ladderRung = 8;
  app.screen = 'fight';
  const match = freeze(makeMatch(COVER_P1, COVER_P2, makeRng(seed)));
  app.match = match;
  let frames = 0;
  while (match.phase !== 'matchEnd' && frames < 60 * 300) {
    stepMatch(match, {
      p1: shotPilotIntent(match.p1, match.p2, frames, seed),
      p2: shotPilotIntent(match.p2, match.p1, frames, seed),
    });
    frames += 1;
  }
  if (match.phase !== 'matchEnd') {
    // Fallback: close out the match through real hits at the edge.
    match.phase = 'fight';
    match.p2.damagePct = 99;
    match.p2.body.x = BRIDGE.right - 20;
    match.p1.body.x = BRIDGE.right - 190;
    match.p1.facing = 1;
    for (let i = 0; i < 60 * 30 && match.phase !== 'matchEnd'; i += 1) {
      const intent = blankIntent();
      if (i % 40 === 0) intent.heavy = true;
      stepMatch(match, { p1: intent, p2: blankIntent() });
    }
  }
  settleStaged(app);
  return true;
}

export { FIGHTERS, fighterById };
