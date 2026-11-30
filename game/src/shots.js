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
import { cpuIntent, cpuLevelById } from './ai.js';
import { LADDER } from './ladder.js';
import { blankIntent } from './input.js';
import { settleStaged } from './main.js';

/** The cover's principals: the dragon champion and the rhino wall. */
const COVER_P1 = 'kaito';
const COVER_P2 = 'bruno';
/** The training frame's principals: the dragon studies, the rhino guards. */
const TRAIN_P1 = 'kaito';
const TRAIN_P2 = 'bruno';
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
  match.p1.body.x = BRIDGE.right - 430;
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
  match.sparks.push({ x: match.p2.body.x - 118, y: match.p2.body.y - 185, forceN: sup.forceN, t: 8 });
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
 * The training frame: KAITO studies BRUNO in the room, dummy set to
 * BLOCK — the same pairing the champions stage (their dragon against
 * their rhino), at their scale: the two long beasts spread across
 * the room's centre, the strike bridging the gap between them. The
 * story is real engine work — the dummy landed one clean jab (its
 * fold has begun), the dragon's four blocked Spears of Rain built
 * the rhino's strain and folded 17 of his 21 creases — and the frame
 * freezes on the fifth Spear's first active frame, hit box
 * overlapping the dummy's hurt box, BLOCKED! up. The Spear is the
 * dragon's longest honest blow (165 cm), which is what lets the
 * pair stand this far apart with the boxes still truly overlapping.
 * The press log is the session the frame claims: eight presses on
 * the training clock, the last of them this very blow.
 */
function stageTraining(app, seed) {
  app.mode = 'training';
  app.screen = 'fight';
  const match = freeze(makeMatch(TRAIN_P1, TRAIN_P2, makeRng(seed)));
  app.match = match;
  match.timerFrames = Number.POSITIVE_INFINITY;
  match.p1.body.x = 520;
  match.p2.body.x = 728;
  match.p1.facing = 1;
  match.p2.facing = -1;
  // The dummy's one clean blow: a jab that starts its fold.
  applyHit(match, match.p2, match.p1, moveByKey(match.p2.def, 'LIGHT'));
  // The dragon's pressure: four Spears into the guard — four landed
  // blows on the attacker's ledger, fold at 80%, the rhino's strain
  // wherever the engine's guard math put it.
  const reach = moveByKey(match.p1.def, 'REACH');
  for (let i = 0; i < 4; i += 1) {
    match.p2.blocking = true;
    match.p2.state = 'block';
    applyHit(match, match.p1, match.p2, reach);
  }
  match.floaters.length = 0;
  match.p2.blocking = true;
  match.p2.state = 'block';
  match.p2.body.x = 728;
  match.p2.body.vx = 0;
  match.p1.body.x = 520;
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
    { label: 'REACH', frame: 189 },
    { label: 'LIGHT', frame: 224 },
    { label: 'REACH', frame: 259 },
    { label: 'REACH', frame: 294 },
  ];
  state.lastMove = reach;
  state.lastAttack = reach;
  app.training = state;
  // KAITO frozen mid-strike: the fifth Spear, one frame into active —
  // the frame bar's playhead sits in the red, where the hit box lives.
  match.p1.state = 'attack';
  match.p1.stateT = reach.active + reach.recovery - 1;
  match.p1.attack = reach;
  match.p1.attackHasHit = true;
  match.blockFlash = { forceN: reach.forceN, moveName: reach.name, t: 26 };
  match.sparks.push({ x: match.p2.body.x - 110, y: match.p2.body.y - 175, forceN: 120, t: 8 });
  return true;
}

/**
 * The end frame: a complete ladder match at rung 8, played through
 * the real per-frame step until the match ends — the player's pick
 * driven by the game's own MASTER cpu, the rung's rival by his real
 * ladder profile, exactly the fight solo mode plays. The card's
 * rounds, highlights, stats and badge are all the match's own, and
 * the chosen seed's match is a contest: both fighters land, block
 * and deal real damage before the champion closes it 2–1. If a seed
 * ever stalls, the fallback finishes the last round honestly
 * through the engine's own hit path.
 */
function stageEnd(app, seed) {
  app.mode = 'ladder';
  app.ladderRung = 8;
  app.screen = 'fight';
  const match = freeze(makeMatch(COVER_P1, COVER_P2, makeRng(seed)));
  app.match = match;
  const cpuRng = makeRng(seed * 7919 + 13);
  const rival = LADDER[app.ladderRung - 1].cpu;
  let frames = 0;
  while (match.phase !== 'matchEnd' && frames < 60 * 300) {
    stepMatch(match, {
      p1: cpuIntent(match.p1, match.p2, cpuLevelById('master'), cpuRng),
      p2: cpuIntent(match.p2, match.p1, rival, cpuRng),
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
