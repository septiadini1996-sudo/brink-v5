// BRINK v5 — combat: the match state machine, hits, blocks, combos,
// rounds. DAMAGE % is the one number that rules everything: it drains
// the health bar (HP = 100 - DAMAGE %), it scales the launch of the
// next hit, it prints as the flying number of every blow, and it writes
// the cause of death on the result card. Around it: the combo counter
// (hits chained inside COMBO_WINDOW_FRAMES), real blockstun from the
// move tables, a record of every round with its cause and the seconds
// left, THROWs that beat blocks at point blank, GUARD STRAIN that
// shatters a held guard, a COUNTER stance that answers strikes, AIR
// and DIVE strikes that only exist airborne, and every fighter's
// OVERDRIVE meter — filled by the fight itself — arming a signature
// SUPER.

import {
  FIELD, PX_PER_M, TIMER_SECONDS, ROUNDS_TO_WIN,
  CHIP_DAMAGE, COMBO_WINDOW_FRAMES, BLOCK_FLASH_FRAMES,
  GUARD_FLASH_FRAMES, SUPER_FLASH_FRAMES, COUNTER_FLASH_FRAMES, r1,
} from './config.js';
import { fighterById } from './fighters.js';
import { moveByKey, blockstunFrames } from './moves.js';
import { launchVelocityPx, flightMeters, hitstopFrames, healthPct } from './launch-physics.js';
import { makeBody, stepBody, launchBody, jumpBody, walkBody, attackReaches, edgeDistanceM, separateBodies } from './physics.js';
import { throwConnects, THROW_RANGE_CM } from './throws.js';
import { strainFromBlock, guardBreaks, decayStrain } from './guard-strain.js';
import { meterFromDealing, meterFromTaking, meterFromBlock, superArmed, clampMeter } from './overdrive.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

/** A fighter's live state inside a match. */
export function makeFighterState(fighterId, x, facing) {
  const def = fighterById(fighterId);
  return {
    def, body: makeBody(x, facing),
    damagePct: 0, roundsWon: 0,
    state: 'idle', // idle | walk | jump | attack | block | hitstun | ko
    stateT: 0, // frames left in the current state
    blockstunT: 0, // frames of blockstun left after a blocked hit
    attack: null, // the move being performed, while attacking
    attackHasHit: false,
    blocking: false,
    facing,
    strain: 0, // guard strain 0..100: at 100 the guard shatters
    strainIdleT: 0, // frames since the last blocked hit (strain decay grace)
    meter: 0, // OVERDRIVE meter 0..100: at 100 the SUPER is armed
    // Match statistics, all printed on the result card.
    stats: { damageDealt: 0, biggestHitN: 0, longestFlightM: 0, longestLaunchM: 0, blocks: 0, hits: 0, bestCombo: 0, bestComboDamage: 0, bigLaunches: 0, throws: 0, supers: 0, guardBreaks: 0, counters: 0, whiffPunishes: 0 },
  };
}

/** A full match: two fighters, best-of-3, a 99 s timer, a fight log. */
export function makeMatch(p1Id, p2Id, rng) {
  return {
    rng,
    p1: makeFighterState(p1Id, FIELD.width / 2 - 220, 1),
    p2: makeFighterState(p2Id, FIELD.width / 2 + 220, -1),
    round: 1,
    phase: PHASE_INTRO,
    phaseT: 90, // frames of ROUND 1 — FIGHT!
    timerFrames: TIMER_SECONDS * 60,
    hitstop: 0,
    shake: 0,
    combo: null, // { attacker, count, damage, timer } while a combo runs
    blockFlash: null, // { t, forceN, moveName } right after a blocked hit
    guardFlash: null, // { t, moveName } right after a guard break
    superFlash: null, // { t, name, moveName } right after a super lands
    counterFlash: null, // { t, moveName } right after a counter-hit lands
    hitSeq: 0, // counts clean hits; the trials driver watches it
    lastHit: null, // { attacker, move } of the latest clean hit
    log: [], // last 5 landed blows, newest first
    rounds: [], // per-round results: { round, winner, cause, damagePct, flightM, secondsLeft }
    floaters: [], // flying numbers: { x, y, text, color, t }
    winner: null,
    endCause: '',
  };
}

function resetPositions(match) {
  match.p1.body = makeBody(FIELD.width / 2 - 220, 1);
  match.p2.body = makeBody(FIELD.width / 2 + 220, -1);
  for (const f of [match.p1, match.p2]) {
    f.state = 'idle'; f.stateT = 0; f.blockstunT = 0; f.attack = null; f.blocking = false;
    f.facing = f === match.p1 ? 1 : -1;
    f.damagePct = 0; // a new round starts both fighters at 0% — health is per round
    f.strain = 0; // the guard starts fresh each round…
    f.strainIdleT = 0;
    // …but the OVERDRIVE meter is kept: what round 1 earns, round 2 spends.
  }
  match.timerFrames = TIMER_SECONDS * 60;
  match.hitstop = 0;
  match.shake = 0;
  match.combo = null;
  match.blockFlash = null;
  match.guardFlash = null;
  match.superFlash = null;
  match.counterFlash = null;
  match.floaters = [];
}

/** Start the next round of a live match (also used by the trials driver). */
export function restartRound(match) {
  if (match.phase === PHASE_ROUND_END && !match.winner) match.round += 1;
  resetPositions(match);
  match.phase = PHASE_INTRO;
  match.phaseT = 90;
}

function endRound(match, winner, cause, flightM) {
  const loser = winner === match.p1 ? match.p2 : match.p1;
  // A loser KO'd mid-flight never lands, so stepBody never records the
  // flight: credit the distance flown so far to their longest flight.
  if (loser.body.flightStartX !== null) {
    const flown = r1(Math.abs(loser.body.x - loser.body.flightStartX) / PX_PER_M);
    loser.stats.longestFlightM = Math.max(loser.stats.longestFlightM, flown);
  }
  winner.roundsWon += 1;
  match.rounds.push({
    round: match.round,
    winner: winner.def.name,
    cause,
    damagePct: Math.round(loser.damagePct),
    flightM: r1(flightM ?? loser.body.flightMeters),
    secondsLeft: timerSeconds(match),
  });
  loser.state = 'ko';
  // The winner stops where they stand; the loser keeps their launch arc
  // only on a ring out — a KO crumples where they stand.
  winner.body.vx = 0;
  winner.state = 'idle';
  winner.attack = null;
  if (cause.startsWith('KO') || cause.startsWith('TIME')) {
    loser.body.vx = 0;
    loser.body.vy = 0;
    loser.body.onGround = true;
  }
  match.phase = PHASE_ROUND_END;
  match.phaseT = 150;
  match.endCause = cause;
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    match.winner = winner;
  }
}

function endMatch(match) {
  match.phase = PHASE_MATCH_END;
  match.phaseT = 0;
}

/** The timer, in whole seconds, for the HUD. */
export function timerSeconds(match) {
  return Math.max(0, Math.ceil(match.timerFrames / 60));
}

/** Add a line to the fight log (kept to 5, newest first). */
function logHit(match, text) {
  match.log.unshift(text);
  if (match.log.length > 5) match.log.length = 5;
}

function addFloater(match, x, y, text, color) {
  // Stack simultaneous numbers so they never print on top of each other.
  const stack = match.floaters.filter((fl) => Math.abs(fl.x - x) < 120).length;
  match.floaters.push({ x, y: y - stack * 30, text, color, t: 60 });
}

/** The synthetic blow a shattered guard becomes: heavy, high, undeniable. */
const GUARD_BREAK_MOVE = { key: 'GUARDBREAK', name: 'GUARD BREAK', damagePct: 8, forceN: 380, launchVyMul: 1.25 };

/** Is `f` inside its COUNTER stance window right now? */
function counterWindowOpen(f) {
  if (f.state !== 'attack' || !f.attack || !f.attack.counter) return false;
  const total = f.attack.startup + f.attack.active + f.attack.recovery;
  const elapsed = total - f.stateT;
  // SABLE's RULE (RIPOSTE) holds her stance open four frames longer.
  const bonus = f.def.rule && f.def.rule.id === 'riposte' ? 4 : 0;
  return elapsed < f.attack.startup + f.attack.active + bonus;
}

/** A fighter's personal throw gate: wider under OKTO's LONG POLE rule. */
export function throwRangeCm(f) {
  return THROW_RANGE_CM + (f.def.rule && f.def.rule.id === 'longpole' ? 14 : 0);
}

/** Add OVERDRIVE meter to a fighter, honouring JIN's TAILWIND rule (+30%). */
function gainMeter(f, amount) {
  const mul = f.def.rule && f.def.rule.id === 'tailwind' ? 1.3 : 1;
  f.meter = clampMeter(f.meter + amount * mul);
}

/**
 * Resolve one landed blow. `attacker` hit `victim` with `move`.
 * Countered: the victim is inside a COUNTER stance — the strike is
 * answered by the victim's counter-hit and the attacker takes it.
 * Blocked: chip damage, real blockstun, no launch, a block is counted,
 * the BLOCKED! flash is raised — and the blocker's STRAIN rises; at
 * 100% the guard shatters into a GUARD BREAK blow. Throws are never
 * blocked and never countered. Clean: DAMAGE % rises, both OVERDRIVE
 * meters fill, the combo counter advances, the victim is launched by
 * the formula, hitstop freezes the action, and the blow is logged with
 * its real numbers. `opts.forceClean` skips the block/counter checks
 * (the guard-break blow itself); `opts.counterHit` marks the counter's
 * answer so it cannot itself be countered.
 */
export function applyHit(match, attacker, victim, move, opts = {}) {
  // COUNTER: a strike (never a throw) into an open counter stance is
  // answered — the roles reverse and the counter-hit lands instead.
  if (!opts.forceClean && !opts.counterHit && move.key !== 'THROW' && counterWindowOpen(victim)) {
    const counterMove = moveByKey(victim.def, 'COUNTER');
    victim.stats.counters += 1;
    match.counterFlash = { t: COUNTER_FLASH_FRAMES, moveName: counterMove.name };
    logHit(match, `${victim.def.name} ${counterMove.name} — COUNTER! ${attacker.def.name}'s ${move.name} answered`);
    return applyHit(match, victim, attacker, counterMove, { counterHit: true });
  }
  const blocked = !opts.forceClean && move.key !== 'THROW'
    && victim.blocking && victim.state !== 'hitstun' && victim.body.onGround;
  if (blocked) {
    // Strain first: this block may be the one that shatters the guard.
    // MIRA's RULE (BALLAST) braces her guard: she takes 25% less strain.
    const strainMul = victim.def.rule && victim.def.rule.id === 'ballast' ? 0.75 : 1;
    victim.strain += strainFromBlock(move) * strainMul;
    victim.strainIdleT = 0;
    const mg = meterFromBlock(move);
    gainMeter(attacker, mg.attacker);
    gainMeter(victim, mg.blocker);
    // TILDA's RULE (PATCHWORK): her guard is a loom — every block she
    // holds also stitches +6 meter onto her OVERDRIVE.
    if (victim.def.rule && victim.def.rule.id === 'patchwork') gainMeter(victim, 6);
    if (guardBreaks(victim.strain)) {
      victim.strain = 0;
      victim.blockstunT = 0;
      attacker.stats.guardBreaks += 1;
      // The break is the story of this moment: clear the older flying
      // numbers so its own readout lands alone, never stacked over a
      // stale BLOCKED line from the pressure that caused it.
      match.floaters.length = 0;
      match.guardFlash = { t: GUARD_FLASH_FRAMES, moveName: move.name };
      logHit(match, `GUARD BREAK — ${victim.def.name}'s guard shattered by ${move.name} · STRAIN 100%`);
      return applyHit(match, attacker, victim, GUARD_BREAK_MOVE, { forceClean: true });
    }
    // PETRA's RULE (BEDROCK): her guard lets no chip damage through.
    const chip = victim.def.rule && victim.def.rule.id === 'bedrock' ? 0 : CHIP_DAMAGE;
    victim.damagePct = Math.min(100, victim.damagePct + chip);
    victim.blockstunT = blockstunFrames(move);
    victim.stats.blocks += 1;
    attacker.stats.hits += 1;
    match.blockFlash = { t: BLOCK_FLASH_FRAMES, forceN: move.forceN, moveName: move.name };
    addFloater(match, victim.body.x, victim.body.y - 150, `BLOCKED ${move.forceN} N · +${chip}%`, '#8b93a3');
    logHit(match, `${attacker.def.name} ${move.name} — BLOCKED · ${move.forceN} N · chip +${chip}%`);
    match.shake = Math.max(match.shake, 3);
    return 'blocked';
  }
  // Personal numbers: VESK's MOMENTUM adds +3% to her dash attacks;
  // KAITO's TEMPEST adds +15% force to his air strikes. Everything
  // below — damage, launch, log, floater — uses these effective values,
  // so the printed numbers are the numbers that actually landed.
  let effDamage = move.damagePct + (move.key === 'DASH' && attacker.def.rule && attacker.def.rule.id === 'momentum' ? 3 : 0);
  // ORIN's RULE (SECOND WIND): past 50% damage taken, the bellringer's
  // own hits ring 20% harder — desperation, priced into every blow.
  if (attacker.def.rule && attacker.def.rule.id === 'secondwind' && attacker.damagePct > 50) {
    effDamage = Math.round(effDamage * 1.2);
  }
  const effForce = Math.round(move.forceN * ((move.key === 'AIR' || move.key === 'DIVE') && attacker.def.rule && attacker.def.rule.id === 'tempest' ? 1.15 : 1));
  victim.damagePct = Math.min(100, victim.damagePct + effDamage);
  attacker.stats.damageDealt += effDamage;
  attacker.stats.hits += 1;
  attacker.stats.biggestHitN = Math.max(attacker.stats.biggestHitN, effForce);
  gainMeter(attacker, meterFromDealing(effDamage));
  gainMeter(victim, meterFromTaking(effDamage));
  if (move.key === 'THROW') attacker.stats.throws += 1;
  // Whiff punish: this blow caught the victim inside the recovery
  // of a strike that never connected — their swing missed, this one
  // did not. Read off the victim's live attack state at the moment
  // the blow lands, so the count is the engine's own: the victim is
  // still attacking, past their active frames, and their attack
  // never hit anything.
  if (victim.state === 'attack' && victim.attack && !victim.attackHasHit) {
    const vm = victim.attack;
    const vElapsed = vm.startup + vm.active + vm.recovery - victim.stateT;
    if (vElapsed >= vm.startup + vm.active) attacker.stats.whiffPunishes += 1;
  }
  if (move.super) {
    attacker.stats.supers += 1;
    match.superFlash = { t: SUPER_FLASH_FRAMES, name: attacker.def.name, moveName: move.name };
  }
  // Combo bookkeeping: a hit inside the window extends the chain.
  if (match.combo && match.combo.attacker === attacker && match.combo.timer > 0) {
    match.combo.count += 1;
    match.combo.damage += effDamage;
  } else {
    match.combo = { attacker, count: 1, damage: effDamage, timer: COMBO_WINDOW_FRAMES };
  }
  match.combo.timer = COMBO_WINDOW_FRAMES;
  attacker.stats.bestCombo = Math.max(attacker.stats.bestCombo, match.combo.count);
  attacker.stats.bestComboDamage = Math.max(attacker.stats.bestComboDamage, match.combo.damage);
  match.hitSeq += 1;
  match.lastHit = { attacker, move };
  const dir = victim.body.x >= attacker.body.x ? 1 : -1;
  // BRUNO's RULE (ANVIL): launches against him lose 12% of their speed.
  const anvilMul = victim.def.rule && victim.def.rule.id === 'anvil' ? 0.88 : 1;
  // RUFO's RULE (COUNTERWEIGHT): the mason's low stance sheds a quarter
  // of a throw's flight — strikes launch him fully, throws do not.
  const throwMul = move.key === 'THROW' && victim.def.rule && victim.def.rule.id === 'counterweight' ? 0.75 : 1;
  const lvx = launchVelocityPx(effForce, victim.damagePct, victim.def.massKg) * anvilMul * throwMul * dir;
  const lvy = -(400 + effForce * 2.2) * move.launchVyMul;
  launchBody(victim.body, lvx, lvy);
  const predictedM = r1(flightMeters(lvx, -lvy));
  if (predictedM >= 4) attacker.stats.bigLaunches += 1;
  attacker.stats.longestLaunchM = Math.max(attacker.stats.longestLaunchM, predictedM);
  victim.state = 'hitstun';
  victim.stateT = 10 + Math.round(effForce / 40) + (move.trip ? 6 : 0);
  victim.attack = null;
  match.hitstop = hitstopFrames(effForce);
  match.shake = Math.max(match.shake, Math.round(effForce / 40));
  const tag = opts.counterHit ? 'COUNTER! ' : move.key === 'THROW' ? 'THROWN! ' : move.super ? 'SUPER! ' : '';
  addFloater(match, victim.body.x, victim.body.y - 160, `${tag}${effForce} N · +${effDamage}% → ${Math.round(victim.damagePct)}% · ~${predictedM} m`, move.super ? '#ffdf6b' : '#f2c94c');
  if (move.key === 'THROW') {
    logHit(match, `${attacker.def.name} ${move.name} — THREW ${victim.def.name} · ${effForce} N · +${effDamage}% → ${Math.round(victim.damagePct)}% · ~${predictedM} m`);
  } else {
    logHit(match, `${attacker.def.name} ${move.name} · ${effForce} N · +${effDamage}% → ${Math.round(victim.damagePct)}% · ~${predictedM} m`);
  }
  return 'hit';
}

/** Start a move: shared bookkeeping for ground and air attacks. */
function startMove(f, move) {
  f.attack = move;
  f.attackHasHit = false;
  f.state = 'attack';
  f.stateT = move.startup + move.active + move.recovery;
  if (move.super) f.meter = 0; // firing the super spends the whole meter
  if (move.dive) {
    // A DIVE plunges: forward and down, onto whoever stands below.
    f.body.vx = f.facing * 360;
    f.body.vy = 540;
  }
}

/** Try to start a ground attack for a fighter that is free to act. */
function tryAttack(f, intent) {
  if (f.state !== 'idle' && f.state !== 'walk') return;
  const key = intent.super && superArmed(f.meter) ? 'SUPER'
    : intent.throw ? 'THROW'
    : intent.counter ? 'COUNTER'
    : intent.special ? 'SPECIAL'
    : intent.launcher ? 'LAUNCHER'
    : intent.heavy ? 'HEAVY'
    : intent.dash ? 'DASH'
    : intent.sweep ? 'SWEEP'
    : intent.rush ? 'RUSH'
    : intent.reach ? 'REACH'
    : intent.light ? 'LIGHT' : null;
  if (!key) return;
  startMove(f, moveByKey(f.def, key));
}

/**
 * Try to start an air attack. Only AIR and DIVE exist up here — every
 * other intent is ignored while airborne, so a ground move can never
 * be fished out of a jump. The fighter's state is 'jump' while free
 * and airborne.
 */
function tryAirAttack(f, intent) {
  if (f.state !== 'jump') return;
  const key = intent.dive ? 'DIVE' : intent.air ? 'AIR' : null;
  if (!key) return;
  startMove(f, moveByKey(f.def, key));
}

/**
 * One fighter's step: movement, block, blockstun, jump, attack timing,
 * hit test. Returns a pending hit ({ attacker, victim, move }) when an
 * attack is in its active frames and in range — the caller resolves all
 * pending hits AFTER both fighters have stepped, so two swings on the
 * same frame trade instead of the first-stepped fighter always winning.
 */
function stepFighter(match, f, other, intent) {
  const body = f.body;
  f.facing = other.body.x >= body.x ? 1 : -1;
  f.blocking = false;
  if (f.state === 'ko') return null;
  if (f.blockstunT > 0) {
    // Held in blockstun by the last blocked hit: the frame data is real.
    f.blockstunT -= 1;
    f.state = 'block';
    f.blocking = true;
    body.vx = 0;
    return null;
  }
  if (f.state === 'hitstun') {
    if (--f.stateT <= 0) f.state = 'idle';
    return null;
  }
  if (f.state === 'attack') {
    const move = f.attack;
    const elapsed = move.startup + move.active + move.recovery - f.stateT;
    // A RUSH or DASH carries its attacker forward while it winds up.
    if (move.rushPx > 0 && elapsed < move.startup && body.onGround) {
      body.x += f.facing * (move.rushPx / move.startup);
    }
    let pending = null;
    if (!f.attackHasHit && !move.counter && elapsed >= move.startup && elapsed < move.startup + move.active) {
      // A COUNTER never generates a hit of its own — it only answers
      // one (applyHit checks the stance). A THROW tests its own tight
      // gate instead of the strike reach test, and whiffs outside it.
      const connects = move.key === 'THROW'
        ? throwConnects(f.body, other.body, throwRangeCm(f))
        : attackReaches(f.body, other.body, move.reachCm);
      if (connects && other.state !== 'ko') {
        f.attackHasHit = true;
        pending = { attacker: f, victim: other, move };
      }
    }
    if (--f.stateT <= 0) { f.state = body.onGround ? 'idle' : 'jump'; f.attack = null; }
    return pending;
  }
  // Free to act. Airborne fighters keep their launch velocity — a
  // knockback arc is not cancelled by recovering from hitstun mid-air;
  // they only get slight air control, plus the two airborne strikes.
  // Grounded fighters walk, block, jump and attack.
  if (!body.onGround) {
    tryAirAttack(f, intent);
    if (f.state === 'attack') return null;
    // NYX's RULE (SLIPSTREAM): the night fisher's air control is
    // doubled — she drifts at 60 px/s per frame of steer where others
    // manage 30.
    const airAccel = f.def.rule && f.def.rule.id === 'slipstream' ? 60 : 30;
    if (intent.left) body.vx -= airAccel;
    if (intent.right) body.vx += airAccel;
    f.state = 'jump';
    return null;
  }
  if (intent.block) {
    f.state = 'block';
    f.blocking = true;
    body.vx = 0;
    return null;
  }
  if (intent.jump) jumpBody(body, f.def.jumpV);
  if (intent.left || intent.right) {
    const dir = intent.left ? -1 : 1;
    walkBody(body, dir, f.def.walkSpeed);
    f.state = 'walk';
  } else {
    body.vx = 0;
    f.state = 'idle';
  }
  tryAttack(f, intent);
  return null;
}

/** One fixed step of the whole match. intents: { p1, p2 } from controllers/AI. */
export function stepMatch(match, intents) {
  // Floating numbers age out; the combo window and the block flash tick down.
  for (const fl of match.floaters) fl.t -= 1;
  match.floaters = match.floaters.filter((fl) => fl.t > 0);
  if (match.shake > 0) match.shake -= 1;
  if (match.combo) {
    match.combo.timer -= 1;
    if (match.combo.timer <= 0) match.combo = null;
  }
  if (match.blockFlash) {
    match.blockFlash.t -= 1;
    if (match.blockFlash.t <= 0) match.blockFlash = null;
  }
  for (const key of ['guardFlash', 'superFlash', 'counterFlash']) {
    if (match[key]) {
      match[key].t -= 1;
      if (match[key].t <= 0) match[key] = null;
    }
  }

  if (match.phase === PHASE_INTRO) {
    if (--match.phaseT <= 0) match.phase = PHASE_FIGHT;
    return;
  }
  if (match.phase === PHASE_ROUND_END) {
    // The loser keeps falling; the winner idles.
    stepBody(match.p1.body);
    stepBody(match.p2.body);
    if (--match.phaseT <= 0) {
      if (match.winner) endMatch(match);
      else restartRound(match);
    }
    return;
  }
  if (match.phase === PHASE_MATCH_END) return;

  // Hitstop freezes everything except its own countdown.
  if (match.hitstop > 0) {
    match.hitstop -= 1;
    return;
  }

  match.timerFrames -= 1;
  // Both fighters step first; pending hits resolve after, so a trade is a trade.
  const hit1 = stepFighter(match, match.p1, match.p2, intents.p1);
  const hit2 = stepFighter(match, match.p2, match.p1, intents.p2);
  if (hit1) applyHit(match, hit1.attacker, hit1.victim, hit1.move);
  if (hit2) applyHit(match, hit2.attacker, hit2.victim, hit2.move);
  // Guard strain upkeep: a fighter who is not holding a block lets
  // their strain bleed away after the grace period (guard-strain.js).
  for (const f of [match.p1, match.p2]) {
    if (f.blocking || f.blockstunT > 0) f.strainIdleT = 0;
    else {
      f.strainIdleT += 1;
      f.strain = decayStrain(f.strain, f.strainIdleT);
    }
  }
  separateBodies(match.p1.body, match.p2.body);
  const fell1 = stepBody(match.p1.body);
  const fell2 = stepBody(match.p2.body);
  // A landing ends a flight: record the real distance flown.
  for (const f of [match.p1, match.p2]) {
    if (f.body.flightMeters > 0) {
      f.stats.longestFlightM = Math.max(f.stats.longestFlightM, r1(f.body.flightMeters));
    }
  }

  // Ring out beats damage: whoever fell loses the round.
  if (fell1 === 'fell' && fell2 === 'fell') {
    const winner = match.p1.damagePct <= match.p2.damagePct ? match.p1 : match.p2;
    endRound(match, winner, `DOUBLE RING OUT — ${winner.def.name} LESS HURT`, 0);
    return;
  }
  if (fell1 === 'fell') {
    const flight = match.p1.body.flightMeters || r1(Math.abs(match.p1.body.x - (match.p1.body.flightStartX ?? match.p1.body.x)) / PX_PER_M);
    match.p1.stats.longestFlightM = Math.max(match.p1.stats.longestFlightM, r1(flight));
    endRound(match, match.p2, `RING OUT AT ${Math.round(match.p1.damagePct)}%`, flight);
    return;
  }
  if (fell2 === 'fell') {
    const flight = match.p2.body.flightMeters || r1(Math.abs(match.p2.body.x - (match.p2.body.flightStartX ?? match.p2.body.x)) / PX_PER_M);
    match.p2.stats.longestFlightM = Math.max(match.p2.stats.longestFlightM, r1(flight));
    endRound(match, match.p1, `RING OUT AT ${Math.round(match.p2.damagePct)}%`, flight);
    return;
  }
  // KO at 100% DAMAGE.
  if (match.p1.damagePct >= 100) {
    endRound(match, match.p2, 'KO AT 100%', 0);
    return;
  }
  if (match.p2.damagePct >= 100) {
    endRound(match, match.p1, 'KO AT 100%', 0);
    return;
  }
  // Time: the less damaged fighter takes the round.
  if (match.timerFrames <= 0) {
    if (match.p1.damagePct < match.p2.damagePct) {
      endRound(match, match.p1, `TIME — ${Math.round(match.p1.damagePct)}% vs ${Math.round(match.p2.damagePct)}%`, 0);
    } else if (match.p2.damagePct < match.p1.damagePct) {
      endRound(match, match.p2, `TIME — ${Math.round(match.p2.damagePct)}% vs ${Math.round(match.p1.damagePct)}%`, 0);
    } else {
      endRound(match, match.p1, 'TIME — DRAW, LESS HURT WINS', 0);
    }
  }
}

/** Rank letter for the match winner, from their real match numbers. */
export function rankLetter(match) {
  const w = match.winner;
  if (!w) return '—';
  const roundsLost = match.rounds.filter((r) => r.winner !== w.def.name).length;
  const dmg = w.stats.damageDealt;
  if (roundsLost === 0 && dmg >= 160) return 'S';
  if (roundsLost === 0) return 'A';
  if (dmg >= 120) return 'B';
  return 'C';
}

/**
 * The HIGHLIGHTS line of the result card, computed from the finished
 * match's real statistics — never a pasted string.
 */
export function matchHighlights(match) {
  const w = match.winner ?? match.p1;
  const loser = w === match.p1 ? match.p2 : match.p1;
  const parts = [];
  if (w.stats.bestCombo >= 2) parts.push(`BEST COMBO ${w.stats.bestCombo} HITS · ${w.stats.bestComboDamage}%`);
  if (w.stats.bigLaunches > 0) parts.push(`${w.stats.bigLaunches} LAUNCH${w.stats.bigLaunches > 1 ? 'ES' : ''} OVER 4 m`);
  if (w.stats.supers > 0) parts.push(`${w.stats.supers} OVERDRIVE SUPER${w.stats.supers > 1 ? 'S' : ''}`);
  if (w.stats.throws > 0) parts.push(`${w.stats.throws} THROW${w.stats.throws > 1 ? 'S' : ''}`);
  const breaks = match.p1.stats.guardBreaks + match.p2.stats.guardBreaks;
  if (breaks > 0) parts.push(`${breaks} GUARD BREAK${breaks > 1 ? 'S' : ''}`);
  const counters = match.p1.stats.counters + match.p2.stats.counters;
  if (counters > 0) parts.push(`${counters} COUNTER${counters > 1 ? 'S' : ''}`);
  const blocks = match.p1.stats.blocks + match.p2.stats.blocks;
  if (blocks > 0) parts.push(`${blocks} BLOCK${blocks > 1 ? 'S' : ''}`);
  parts.push(`${w.def.name} TOOK IT ${w.roundsWon}–${loser.roundsWon}`);
  return parts.join(' · ');
}

export { healthPct, edgeDistanceM };
