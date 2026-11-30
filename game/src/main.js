// BRINK v5 — entry point and app wiring. Owns the screen state
// (menu / select / versus / fight / end), the four modes (versus,
// solo, title ladder, combo trials), the fixed-step game loop, the
// keyboard controllers and the touch pad, and the ?shot= staging hook
// the kit's screenshot pass drives. All fighting rules live in
// combat.js; this file only routes intent and settles results —
// including the ladder unlocks that unfold NYX and KAITO.

import { makeRng } from './config.js';
import { FIGHTERS, fighterById, fighterIndex } from './fighters.js';
import { makeMatch, stepMatch, rankLetter, matchHighlights } from './combat.js';
import { makeVersusControllers, TouchController, PointerTracker, PAD_BUTTONS, blankIntent, isTouchDevice } from './input.js';
import { cpuIntent, cpuLevelById } from './ai.js';
import { LADDER } from './ladder.js';
import { TRIALS, createTrialRun, driveTrials } from './trials.js';
import { loadUnlocks, unlockFighter, isLocked, LOCKED_RUNG } from './unlocks.js';
import { drawMenu, drawSelect, drawVersus, drawFight, drawTrainingRoom, drawEnd, ARENAS } from './render.js';
import { createTrainingState, dummyIntent, recordPresses, cycleDummyMode, resetTrainingRound } from './training.js';
import { stageShot } from './shots.js';
import { unlockAudio, sfxHit, sfxBlock, sfxSelect, sfxRoundEnd, sfxTrialComplete } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const kb = makeVersusControllers();
const pad = new TouchController();
const tracker = new PointerTracker(pad);

/** The whole app state in one object — renderers read it, never own it. */
export const app = {
  screen: 'menu',
  mode: 'versus',
  sel: { p1: 0, p2: 2 },
  arenaIdx: 0,
  arena: ARENAS[0],
  ladderRung: 1,
  versusT: 0,
  match: null,
  endData: null,
  training: null,
  shotName: null,
  hideLog: false,
  coverStory: null,
  trial: null,
  trialIdx: 0,
  trialsClearedSession: 0,
  unlocks: loadUnlocks(),
  buttons: [],
  touch: isTouchDevice(),
  padHeld: new Set(),
  lastHitSeq: 0,
  lastBlockT: 0,
};

/** Start a match for the current mode and selections. */
export function startMatch() {
  let p1def = FIGHTERS[app.sel.p1];
  let p2def = FIGHTERS[app.sel.p2];
  if (app.mode === 'ladder') {
    p2def = fighterById(LADDER[app.ladderRung - 1].fighterId);
  }
  if (app.mode === 'trials') {
    const trial = TRIALS[app.trialIdx];
    if (trial.fighterId) p1def = fighterById(trial.fighterId);
    app.trial = createTrialRun(trial);
    p2def = fighterById('bruno');
  }
  if (app.mode === 'training') {
    // A fresh room: dummy on BLOCK, an empty press log, no clock.
    app.training = createTrainingState('block');
  }
  app.match = makeMatch(p1def.id, p2def.id, makeRng((Math.random() * 1e9) | 0));
  if (app.mode === 'training') app.match.timerFrames = Number.POSITIVE_INFINITY;
  app.lastHitSeq = 0;
  app.screen = 'fight';
  kb.p1.clear();
  kb.p2.clear();
  tracker.clear();
}

/** The performance badge for a won match, if the play earned one. */
function computeBadge(result, winnerIsP1, unlockedId) {
  if (!winnerIsP1) return null;
  if (unlockedId) {
    return { name: `NEW FIGHTER: ${unlockedId.toUpperCase()}`, line: 'UNLOCKED FOR SELECTION — BEAT THE BOSS, BECOME THE BOSS.' };
  }
  const stats = result.winner.stats;
  if (stats.guardBreaks > 0) return { name: 'GUARD BREAKER', line: 'SHATTERED A GUARD AT 100% STRAIN — THE WALL CAME DOWN.' };
  if (stats.longestLaunchM >= 5) return { name: 'EDGE RUNNER', line: `A ${stats.longestLaunchM.toFixed(1)} M LAUNCH — THE BRIDGE IS ONLY 10 M WIDE.` };
  if (stats.bestCombo >= 4) return { name: 'COMBO SMITH', line: `A ${stats.bestCombo}-HIT COMBO — EVERY BLOW A FOLD, EVERY FOLD A HIT.` };
  if (app.mode === 'ladder') return { name: 'RUNG CLIMBER', line: `RUNG ${app.ladderRung} OF 10 CLEARED — THE LADDER REMEMBERS.` };
  return { name: 'PAPER CHAMPION', line: 'A CLEAN WIN — THE BEAST STAYS FOLDED, THE CROWN DOES NOT.' };
}

/** Settle the finished match on the app: end data, unlocks, screen. */
export function settleMatch() {
  const match = app.match;
  if (!match || match.phase !== 'matchEnd' || !match.winner) return;
  const winner = match.winner;
  const loser = winner === match.p1 ? match.p2 : match.p1;
  const winnerIsP1 = winner === match.p1;
  let unlockedId = null;
  if (app.mode === 'ladder' && winnerIsP1) {
    for (const id of Object.keys(LOCKED_RUNG)) {
      if (LOCKED_RUNG[id] === app.ladderRung && isLocked(app.unlocks, id)) {
        unlockFighter(app.unlocks, id);
        unlockedId = id;
      }
    }
  }
  app.endData = {
    winner,
    loser,
    winnerIsP1,
    winnerTag: winnerIsP1 ? 'PLAYER 1' : 'PLAYER 2',
    rounds: match.rounds,
    highlightsText: matchHighlights(match),
    badge: computeBadge({ winner }, winnerIsP1, unlockedId),
    rankLetter: rankLetter(match),
    rankLine: `THE WINNER'S RANK, FROM THE WINNER'S OWN NUMBERS — DAMAGE DEALT ${Math.round(winner.stats.damageDealt)} · BEST COMBO ${winner.stats.bestCombo}`,
  };
  app.screen = 'end';
}

/** Staging entry point: settle a shot match that has run to its end. */
export function settleStaged(appState) {
  if (appState.match && appState.match.phase === 'matchEnd') settleMatch();
}

/**
 * One frame of match update: step the simulation, sound the hits,
 * drive trials, and settle a finished match exactly once.
 */
function updateMatch(i1, i2) {
  const match = app.match;
  if (!match) return;
  stepMatch(match, { p1: i1, p2: i2 });
  if (match.hitSeq !== app.lastHitSeq) {
    app.lastHitSeq = match.hitSeq;
    if (match.lastHit) sfxHit(match.lastHit.move.forceN);
  }
  if (match.blockFlash && match.blockFlash.t !== app.lastBlockT) {
    app.lastBlockT = match.blockFlash.t;
    sfxBlock();
  }
  if (app.mode === 'training' && app.training) {
    // The room never ends: a finished round resets in place, and the
    // press log + last-move record feed the room's panels.
    recordPresses(app.training, i1);
    if (match.p1.attack && match.p1.attack !== app.training.lastAttack) {
      app.training.lastMove = match.p1.attack;
      app.training.lastAttack = match.p1.attack;
    }
    if (!match.p1.attack) app.training.lastAttack = null;
    if (match.phase === 'roundEnd' || match.phase === 'matchEnd') {
      resetTrainingRound(match);
      return;
    }
  }
  if (app.mode === 'trials' && app.trial) {
    if (driveTrials(app, match) === 'complete') sfxTrialComplete();
  }
  if (match.phase === 'matchEnd' && !match.settled) {
    match.settled = true;
    sfxRoundEnd();
    settleMatch();
  }
}

/** Intent for a CPU-controlled side at the current mode's difficulty. */
function cpuFor(side) {
  const match = app.match;
  const me = side === 'p1' ? match.p1 : match.p2;
  const foe = side === 'p1' ? match.p2 : match.p1;
  let level = cpuLevelById('rival');
  if (app.mode === 'ladder') level = LADDER[app.ladderRung - 1].cpu;
  return cpuIntent(me, foe, level, match.rng);
}

/** Merge two intent objects field by field (keyboard + touch pad). */
function mergeIntents(a, b) {
  const out = blankIntent();
  for (const key of Object.keys(out)) out[key] = !!(a[key] || b[key]);
  return out;
}

/** The per-frame intent routing for the live game. */
function liveIntents() {
  const k1 = kb.p1.read();
  const i1 = app.mode !== 'versus' && app.touch ? mergeIntents(k1, pad.read()) : k1;
  let i2;
  if (app.mode === 'versus') i2 = kb.p2.read();
  else if (app.mode === 'trials') i2 = blankIntent(); // the dummy stands
  else if (app.mode === 'training') i2 = app.training ? dummyIntent(app.training, app.match) : blankIntent();
  else i2 = cpuFor('p2');
  return [i1, i2];
}

/** Move from menu to select in a mode. */
function startSelect(mode) {
  app.mode = mode;
  if (mode === 'ladder') app.ladderRung = 1;
  if (mode === 'trials') app.trialIdx = 0;
  app.screen = 'select';
  sfxSelect();
}

/** Enter the versus splash, with the ladder's rival in the P2 slot. */
function toVersus() {
  if (app.mode === 'ladder') {
    app.sel.p2 = fighterIndex(LADDER[app.ladderRung - 1].fighterId);
  }
  app.screen = 'versus';
  app.versusT = 110;
}

/** The end card's primary action for the Enter key. */
function endPrimaryAction() {
  if (app.mode === 'ladder' && app.endData?.winnerIsP1 && app.ladderRung < 10) return 'next-rung';
  return 'rematch';
}

/** Run a button action from any screen. */
function handleButton(action, btn) {
  if (action === 'mode' && btn) startSelect(btn.mode);
  else if (action === 'next-rung') {
    app.ladderRung = Math.min(10, app.ladderRung + 1);
    toVersus();
  } else if (action === 'rematch') {
    startMatch();
  } else if (action === 'fighters') {
    app.screen = 'select';
  } else if (action === 'menu') {
    app.screen = 'menu';
  }
}

/** Selection-screen keys: pick fighters, cycle stage, confirm. */
function handleSelectKey(code) {
  const n = FIGHTERS.length;
  const step = (idx, dir) => {
    let next = idx;
    for (let tries = 0; tries < n; tries += 1) {
      next = (next + dir + n) % n;
      if (!isLocked(app.unlocks, FIGHTERS[next].id)) return next;
    }
    return idx;
  };
  if (code === 'KeyA') app.sel.p1 = step(app.sel.p1, -1);
  else if (code === 'KeyD') app.sel.p1 = step(app.sel.p1, 1);
  else if (code === 'ArrowLeft') app.sel.p2 = step(app.sel.p2, -1);
  else if (code === 'ArrowRight') app.sel.p2 = step(app.sel.p2, 1);
  else if (code === 'Tab') {
    app.arenaIdx = (app.arenaIdx + 1) % ARENAS.length;
    app.arena = ARENAS[app.arenaIdx];
  } else if (code === 'Enter') toVersus();
  else if (code === 'Escape') app.screen = 'menu';
}

/** Advance the app by one fixed step (1/60 s). */
function tick() {
  if (app.screen === 'versus') {
    app.versusT -= 1;
    if (app.versusT <= 0) startMatch();
  } else if (app.screen === 'fight') {
    const [i1, i2] = liveIntents();
    updateMatch(i1, i2);
  }
}

/** Convert a pointer event to game coordinates (canvas is 1280x720). */
function toGameCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  unlockAudio();
  app.touch = app.touch || e.pointerType === 'touch';
  const p = toGameCoords(e);
  if (app.screen === 'fight') {
    if (app.touch && app.mode !== 'versus') {
      const btn = PAD_BUTTONS.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
      if (btn) {
        tracker.down(e.pointerId, btn.intent);
        app.padHeld.add(btn.intent);
      }
    }
    return;
  }
  if (app.screen === 'versus') { startMatch(); return; }
  if (app.screen === 'menu' || app.screen === 'end') {
    const btn = app.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (btn) handleButton(btn.action, btn);
    return;
  }
  if (app.screen === 'select') {
    // Clicking either fighter panel confirms the picks.
    if ((p.x < 404 || p.x > 876) && p.y >= 84 && p.y <= 464) { toVersus(); return; }
    FIGHTERS.forEach((def, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 424 + col * 148;
      const y = 84 + row * 86;
      if (p.x >= x && p.x <= x + 136 && p.y >= y && p.y <= y + 78) {
        if (isLocked(app.unlocks, def.id)) return;
        if (p.x < 640) app.sel.p1 = i; else app.sel.p2 = i;
      }
    });
  }
});

function releasePointer(e) {
  const intent = tracker.up(e.pointerId);
  if (intent && ![...tracker.held.values()].includes(intent)) app.padHeld.delete(intent);
}
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);

window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (app.screen === 'fight') {
    if (app.mode === 'training' && e.code === 'Tab') {
      if (app.training) cycleDummyMode(app.training);
      e.preventDefault();
      return;
    }
    if (kb.p1.onKeyDown(e.code) || kb.p2.onKeyDown(e.code)) e.preventDefault();
    return;
  }
  if (app.screen === 'select') {
    handleSelectKey(e.code);
    if (['Tab', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    return;
  }
  if (e.repeat) return;
  if (app.screen === 'menu' && e.code === 'Enter') startSelect('versus');
  else if (app.screen === 'versus' && e.code === 'Enter') startMatch();
  else if (app.screen === 'end' && e.code === 'Enter') handleButton(endPrimaryAction());
});
window.addEventListener('keyup', (e) => {
  kb.p1.onKeyUp(e.code);
  kb.p2.onKeyUp(e.code);
});

/** Draw the current screen and remember its buttons. */
function draw(t) {
  let out = { buttons: [] };
  if (app.screen === 'menu') out = drawMenu(ctx, app, t);
  else if (app.screen === 'select') out = drawSelect(ctx, app, t);
  else if (app.screen === 'versus') out = drawVersus(ctx, app, t);
  else if (app.screen === 'fight') {
    if (app.mode === 'training' && app.training) drawTrainingRoom(ctx, app, t);
    else drawFight(ctx, app, t);
  }
  else if (app.screen === 'end') out = drawEnd(ctx, app, t);
  app.buttons = out.buttons ?? [];
}

/** The fixed-step loop: simulation at 60 Hz, drawing every rAF. */
let last = 0;
let acc = 0;
function frame(ts) {
  if (!last) last = ts;
  acc += Math.min(100, ts - last);
  last = ts;
  while (acc >= 1000 / 60) {
    tick();
    acc -= 1000 / 60;
  }
  draw(ts);
  requestAnimationFrame(frame);
}

// Screenshot staging: ?shot=<name>&seed=<n> builds the frame's state
// through shots.js, draws it a few times to settle fonts and the
// paper shading, then flags readiness for the kit's capture.
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) {
  app.shotName = shotName;
  const seed = Number(params.get('seed') ?? 7) || 7;
  const ok = stageShot(app, shotName, seed);
  let drawn = 0;
  const settle = (ts) => {
    draw(ts);
    drawn += 1;
    if (drawn >= 4) {
      window.__shotReady = ok;
      return;
    }
    requestAnimationFrame(settle);
  };
  requestAnimationFrame(settle);
} else {
  requestAnimationFrame(frame);
}
