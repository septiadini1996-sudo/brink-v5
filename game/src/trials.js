// BRINK v5 — combo trials: 48 target sequences against a standing
// dummy. The eight original fighters keep their five trials each,
// dealt in that fighter's own move names; the four later fighters
// bring one debut chain each; four open trials any fighter may run
// complete the set. A trial completes only when the sequence is landed
// as one unbroken combo — the trials driver in main.js reads
// combat.js's combo counter and hit sequence, so a printed check mark
// always means the moves really landed in order.

import { FIGHTERS, fighterById } from './fighters.js';
import { moveByKey } from './moves.js';

/**
 * The sequence shapes every fighter's five trials use. Shapes are
 * chain-checked against the lightest dummy: every follow-up must be
 * landable inside the 45-frame combo window at the flight distance the
 * previous hit produces — which is why the THROW, with its 4 m launch,
 * closes its chain instead of opening it.
 */
const FIGHTER_TRIAL_SHAPES = [
  ['LIGHT', 'LIGHT', 'HEAVY'],
  ['LIGHT', 'REACH', 'LAUNCHER'],
  ['RUSH', 'HEAVY', 'SPECIAL'],
  ['LIGHT', 'SWEEP', 'THROW'],
  ['SWEEP', 'LIGHT', 'SPECIAL'],
];

/** The four open trials: longer chains, any fighter. */
const OPEN_TRIAL_SHAPES = [
  ['LIGHT', 'LIGHT', 'REACH', 'HEAVY'],
  ['REACH', 'LAUNCHER', 'SPECIAL'],
  ['RUSH', 'LIGHT', 'LAUNCHER', 'SPECIAL'],
  ['LIGHT', 'HEAVY', 'REACH', 'LAUNCHER', 'SPECIAL'],
];

/** The later fighters' debut chains: one signature sequence each,
 *  built from the proven shapes — a throw still closes, never opens. */
const DEBUT_TRIALS = [
  { fighterId: 'orin', sequence: ['LIGHT', 'SWEEP', 'THROW'] },
  { fighterId: 'tilda', sequence: ['LIGHT', 'REACH', 'LAUNCHER'] },
  { fighterId: 'rufo', sequence: ['RUSH', 'HEAVY', 'SPECIAL'] },
  { fighterId: 'nyx', sequence: ['SWEEP', 'LIGHT', 'SPECIAL'] },
];
const ORIGINAL_IDS = ['mira', 'jin', 'bruno', 'sable', 'okto', 'vesk', 'petra', 'kaito'];

/** All 48 trials: { id, fighterId (null = open), name, sequence of move keys }. */
export const TRIALS = [
  ...FIGHTERS.filter((f) => ORIGINAL_IDS.includes(f.id)).flatMap((f) => FIGHTER_TRIAL_SHAPES.map((shape, i) => ({
    id: `${f.id}-${i + 1}`,
    fighterId: f.id,
    name: `${f.name} TRIAL ${i + 1}`,
    sequence: shape,
  }))),
  ...DEBUT_TRIALS.map((d) => ({
    id: `${d.fighterId}-debut`,
    fighterId: d.fighterId,
    name: `${fighterById(d.fighterId).name} DEBUT`,
    sequence: d.sequence,
  })),
  ...OPEN_TRIAL_SHAPES.map((shape, i) => ({
    id: `open-${i + 1}`,
    fighterId: null,
    name: `OPEN TRIAL ${i + 1} — ANY FIGHTER`,
    sequence: shape,
  })),
];

/** The trials a fighter can run: their own five, then the four open ones. */
export function trialsForFighter(fighterId) {
  return TRIALS.filter((t) => t.fighterId === fighterId || t.fighterId === null);
}

/** A trial's sequence written in a fighter's own move names, for the panel. */
export function trialSequenceText(trial, fighterDef) {
  return trial.sequence.map((key) => moveByKey(fighterDef, key).name.toUpperCase()).join(' → ');
}

/** A live trial run: the trial, how much of its chain has landed. */
export function createTrialRun(trial) {
  return { trial, progress: 0, lastHitSeq: 0 };
}

/**
 * The trials driver: call it with the app and the match after every
 * step. It watches combat.js's hit sequence — when the player's
 * latest clean hit matches the next move of the sequence the progress
 * advances; a combo that drops, or a wrong move opening a new combo,
 * resets it. On the hit that finishes the sequence the trial is
 * counted, the campaign advances to the next trial, and 'complete'
 * comes back; otherwise 'progress', 'reset', or null when idle.
 */
export function driveTrials(app, match) {
  const run = app.trial;
  if (!run) return null;
  if (match.hitSeq === run.lastHitSeq) {
    // No new hit: a dropped combo (window expired) resets progress.
    if (run.progress > 0 && !match.combo) {
      run.progress = 0;
      return 'reset';
    }
    return null;
  }
  run.lastHitSeq = match.hitSeq;
  if (!match.lastHit || match.lastHit.attacker !== match.p1) return null;
  const key = match.lastHit.move.key;
  if (key === run.trial.sequence[run.progress]) {
    run.progress += 1;
    if (run.progress >= run.trial.sequence.length) {
      app.trialsClearedSession += 1;
      app.trialIdx = (app.trialIdx + 1) % TRIALS.length;
      app.trial = createTrialRun(TRIALS[app.trialIdx]);
      return 'complete';
    }
    return 'progress';
  }
  // Wrong move: if it opens the sequence, it counts as the first hit.
  run.progress = key === run.trial.sequence[0] ? 1 : 0;
  return 'reset';
}

export { fighterById };
