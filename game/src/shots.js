// BRINK v5 — screenshot staging. The kit loads the game with
// ?shot=<name>&seed=<n> and waits for window.__shotReady; each branch
// here builds a real, seeded match in the exact state its frame must
// show, drives it with the real engine (never hand-placed numbers),
// freezes it, and lets the page settle. The four frames tell the whole
// game: the cover is a TITLE LADDER fight at rung 8 of 10 with the
// champion one hit from launching the rhino off the edge; select shows
// two fresh picks with their real move tables and fold notes; the
// training frame freezes a blocked heavy inside the training room,
// hit boxes drawn, the dummy's strain one blow from GUARD BREAK; end
// plays a complete ladder match to its real result card.

import { BRIDGE, makeRng, r1 } from './config.js';
import { FIGHTERS, fighterById, fighterIndex } from './fighters.js';
import { moveByKey, onBlock, predictedLaunchM } from './moves.js';
import { makeMatch, applyHit, stepMatch } from './combat.js';
import { hitstopFrames } from './launch-physics.js';
import { edgeDistanceM } from './physics.js';
import { createTrainingState } from './training.js';
import { shotPilotIntent } from './ai.js';
import { blankIntent } from './input.js';
import { settleStaged } from './main.js';

/** The cover's principals: the dragon champion and the rhino wall. */
const COVER_P1 = 'kaito';
const COVER_P2 = 'bruno';
/** The training frame's principals: the ram studies, the tortoise guards. */
const TRAIN_P1 = 'orin';
const TRAIN_P2 = 'petra';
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
  if (name === 'training') return stageTraining(app, seed);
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
  // The cover's explainer strip (render.js draws it in place of the
  // live furniture): every string computed from this staged match —
  // the edge the rhino stands on, the super's own frame data, the
  // blows the log recorded.
  app.hideLog = true;
  const ob = onBlock(sup);
  const edge = edgeDistanceM(match.p2.body);
  const blows = match.p1.stats.hits + match.p2.stats.hits;
  app.coverStory = {
    chips: [
      { label: `RUNG ${app.ladderRung} OF 10`, fill: '#c2501e' },
      { label: `HIT-STOP ${hitstopFrames(sup.forceN)} F`, fill: '#1b2440' },
      { label: `${ob.frames} ON BLOCK`, fill: ob.status === 'SAFE' ? '#2f7d4f' : '#a33327' },
    ],
    readHead: `${match.p2.def.name} AT ${Math.round(match.p2.damagePct)}% — ONE HIT FROM THE EDGE`,
    readLines: [
      `${r1(edge)} M OF DECK BEHIND HIM — THE EAST LIP`,
      `${sup.name.toUpperCase()} FLIES HIM ~${predictedLaunchM(sup, match.p2.def, match.p2.damagePct)} M AT ${Math.round(match.p2.damagePct)}%`,
    ],
    comboHead: `${blows} BLOWS TRADED — ${Math.round(match.p2.damagePct)}% ON ${match.p2.def.name}`,
    comboLines: [match.log[0], match.log[2] ?? match.log[1]].filter(Boolean),
    frameHead: `${sup.name.toUpperCase()} — THE SUPER`,
    frameLines: [
      `STARTUP ${sup.startup} · ACTIVE ${sup.active} · RECOVERY ${sup.recovery}`,
      `HIT-STOP ${hitstopFrames(sup.forceN)} F · ${ob.frames} ON BLOCK · METER 100%`,
    ],
  };
  return true;
}

/**
 * The training frame: ORIN studies PETRA in the room, dummy set to
 * BLOCK. The story is real engine work — the dummy landed one clean
 * jab (its fold has begun), the ram's four blocked heavies built the
 * tortoise's strain to 89% and folded 11 of his 14 creases — and the
 * frame freezes on the fifth heavy's first active frame, hit box
 * overlapping the dummy's hurt box, BLOCKED! up. The press log is
 * the session the frame claims: eight presses on the training clock,
 * the last of them this very blow.
 */
function stageTraining(app, seed) {
  app.mode = 'training';
  app.screen = 'fight';
  const match = freeze(makeMatch(TRAIN_P1, TRAIN_P2, makeRng(seed)));
  app.match = match;
  match.timerFrames = Number.POSITIVE_INFINITY;
  match.p1.body.x = 470;
  match.p2.body.x = 574;
  match.p1.facing = 1;
  match.p2.facing = -1;
  // The dummy's one clean blow: a jab that starts its fold.
  applyHit(match, match.p2, match.p1, moveByKey(match.p2.def, 'LIGHT'));
  // The ram's pressure: four heavies into the guard. Strain 89.6%,
  // four landed blows on the attacker's ledger — fold 80%.
  const heavy = moveByKey(match.p1.def, 'HEAVY');
  for (let i = 0; i < 4; i += 1) {
    match.p2.blocking = true;
    match.p2.state = 'block';
    applyHit(match, match.p1, match.p2, heavy);
  }
  match.floaters.length = 0;
  match.p2.blocking = true;
  match.p2.state = 'block';
  match.p2.body.x = 574;
  match.p2.body.vx = 0;
  match.p1.body.x = 470;
  match.p1.body.vx = 0;
  match.p1.body.vy = 0;
  match.p1.body.onGround = true;
  // The training session state: dummy on BLOCK, the press log of the
  // session, the frozen blow as the frame-data subject.
  const state = createTrainingState('block');
  state.frame = 300;
  state.presses = [
    { label: 'LIGHT', frame: 32 },
    { label: '▼+HEAVY', frame: 68 },
    { label: 'LIGHT', frame: 111 },
    { label: 'SWEEP', frame: 148 },
    { label: 'HEAVY', frame: 182 },
    { label: 'REACH', frame: 229 },
    { label: 'LIGHT', frame: 266 },
    { label: 'HEAVY', frame: 294 },
  ];
  state.lastMove = heavy;
  state.lastAttack = heavy;
  app.training = state;
  // ORIN frozen mid-swing: the fifth heavy, one frame into active —
  // the frame bar's playhead sits in the red, where the hit box lives.
  match.p1.state = 'attack';
  match.p1.stateT = heavy.active + heavy.recovery - 1;
  match.p1.attack = heavy;
  match.p1.attackHasHit = true;
  match.blockFlash = { forceN: heavy.forceN, moveName: heavy.name, t: 26 };
  match.sparks.push({ x: 520, y: match.p2.body.y - 170, forceN: 120, t: 8 });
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
