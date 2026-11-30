// BRINK v5 — the move lists: thirteen moves per fighter, 156 in all,
// each with full frame data. The three original classes keep their
// exact damage and force (LIGHT 4% / 120 N, HEAVY 9% / 214 N, SPECIAL
// 14% / 320 N); the rest of the set adds REACH, LAUNCHER and RUSH, then
// THROW (unblockable, point-blank only), DASH (a lunging strike), SWEEP
// (a low trip), AIR and DIVE (airborne only), COUNTER (a timed stance
// whose hit only exists when it answers a strike) and SUPER (the
// OVERDRIVE signature, meter-gated). A fighter's own reach and
// frameScale shape each row, and the block numbers are real: blockstun
// is enforced by combat.js, and on-block advantage is blockstun minus
// recovery, printed as SAFE or PUNISH.

import { flightMeters, launchVelocityPx } from './launch-physics.js';
import { r1 } from './config.js';
import { THROW_RANGE_CM } from './throws.js';

/**
 * The thirteen move classes. reachMul scales the fighter's reachCm;
 * launchVyMul scales the upward arc in combat; rushPx is how far a
 * lunging move carries the attacker forward during its startup frames.
 * Flags: airOnly (can only start airborne), dive (plunges downward on
 * start), counter (a stance — lands only as a counter-hit), super
 * (costs a full OVERDRIVE meter), trip (extra hitstun on a clean hit).
 * reachCmAbs overrides the reach computation (a throw's gate is fixed).
 */
export const MOVE_CLASSES = [
  { key: 'LIGHT', damagePct: 4, forceN: 120, reachMul: 0.85, startup: 5, active: 3, recovery: 9, launchVyMul: 1.0, rushPx: 0 },
  { key: 'HEAVY', damagePct: 9, forceN: 214, reachMul: 1.0, startup: 11, active: 4, recovery: 18, launchVyMul: 1.0, rushPx: 0 },
  { key: 'REACH', damagePct: 6, forceN: 150, reachMul: 1.35, startup: 9, active: 3, recovery: 16, launchVyMul: 0.8, rushPx: 0 },
  { key: 'LAUNCHER', damagePct: 8, forceN: 260, reachMul: 0.9, startup: 13, active: 4, recovery: 22, launchVyMul: 1.5, rushPx: 0 },
  { key: 'RUSH', damagePct: 7, forceN: 190, reachMul: 1.1, startup: 10, active: 4, recovery: 15, launchVyMul: 0.9, rushPx: 90 },
  { key: 'SPECIAL', damagePct: 14, forceN: 320, reachMul: 1.15, startup: 18, active: 5, recovery: 28, launchVyMul: 1.1, rushPx: 0 },
  { key: 'THROW', damagePct: 7, forceN: 240, reachMul: 0, reachCmAbs: THROW_RANGE_CM, startup: 8, active: 2, recovery: 22, launchVyMul: 1.25, rushPx: 0 },
  { key: 'DASH', damagePct: 8, forceN: 205, reachMul: 1.05, startup: 8, active: 4, recovery: 16, launchVyMul: 0.9, rushPx: 150 },
  { key: 'SWEEP', damagePct: 5, forceN: 135, reachMul: 1.1, startup: 8, active: 3, recovery: 14, launchVyMul: 0.45, rushPx: 0, trip: true },
  { key: 'AIR', damagePct: 6, forceN: 175, reachMul: 1.0, startup: 7, active: 4, recovery: 12, launchVyMul: 0.9, rushPx: 0, airOnly: true },
  { key: 'DIVE', damagePct: 10, forceN: 285, reachMul: 0.95, startup: 9, active: 5, recovery: 20, launchVyMul: 1.0, rushPx: 0, airOnly: true, dive: true },
  { key: 'COUNTER', damagePct: 12, forceN: 340, reachMul: 1.0, startup: 3, active: 10, recovery: 14, launchVyMul: 1.1, rushPx: 0, counter: true },
  { key: 'SUPER', damagePct: 22, forceN: 520, reachMul: 1.3, startup: 16, active: 6, recovery: 34, launchVyMul: 1.35, rushPx: 0, super: true },
];

/** Each fighter's own names for the thirteen classes — the flavour is per fighter, the numbers are per class. */
export const MOVE_NAMES = {
  mira: { LIGHT: 'Dock Jab', HEAVY: 'Crane Hook', REACH: 'Cargo Pole', LAUNCHER: 'Lift Toss', RUSH: 'Shoulder Barge', SPECIAL: 'Harbour Slam', THROW: 'Harbour Heave', DASH: 'Crane Charge', SWEEP: 'Anchor Sweep', AIR: 'Hook Drop', DIVE: 'Cargo Plunge', COUNTER: 'Dockside Parry', SUPER: 'TIDAL CRUSH' },
  jin: { LIGHT: 'Palm Tap', HEAVY: 'Kite Sweep', REACH: 'Ribbon Poke', LAUNCHER: 'Updraft Palm', RUSH: 'Glide Rush', SPECIAL: 'Cyclone Kick', THROW: 'Kite Snare', DASH: 'Tailwind Rush', SWEEP: 'Low Ribbon', AIR: 'Sky Palm', DIVE: 'Dart Plunge', COUNTER: 'Still Air', SUPER: 'MONSOON DANCE' },
  bruno: { LIGHT: 'Welder Jab', HEAVY: 'Anvil Swing', REACH: 'Torch Lunge', LAUNCHER: 'Forge Upper', RUSH: 'Slag Charge', SPECIAL: 'Furnace Blow', THROW: 'Slag Heave', DASH: 'Forge Ram', SWEEP: 'Anvil Trip', AIR: 'Spark Drop', DIVE: 'Furnace Dive', COUNTER: 'Cold Slag Guard', SUPER: 'CORE MELTDOWN' },
  sable: { LIGHT: 'Knife Flick', HEAVY: 'Dancer\'s Arc', REACH: 'Blade Reach', LAUNCHER: 'Pirouette Rise', RUSH: 'Waltz Rush', SPECIAL: 'Final Curtain', THROW: 'Curtain Snare', DASH: 'Waltz Lunge', SWEEP: 'Hem Sweep', AIR: 'Aerial Fleche', DIVE: 'Finale Plunge', COUNTER: 'En Garde', SUPER: 'THOUSAND CUTS' },
  okto: { LIGHT: 'Pole Tap', HEAVY: 'Ferry Sweep', REACH: 'Long Pole', LAUNCHER: 'Oar Lift', RUSH: 'Current Rush', SPECIAL: 'River Verdict', THROW: 'Ferry Heave', DASH: 'Current Charge', SWEEP: 'Oar Trip', AIR: 'Pole Vault Strike', DIVE: 'Anchor Drop', COUNTER: 'Ferryman\'s Ward', SUPER: 'UNDERTOW VERDICT' },
  vesk: { LIGHT: 'Toe Tap', HEAVY: 'Rope Whip', REACH: 'Balance Prod', LAUNCHER: 'Somersault', RUSH: 'Wire Sprint', SPECIAL: 'Highwire Fall', THROW: 'Wire Snare', DASH: 'Sprint Lunge', SWEEP: 'Low Wire', AIR: 'Somersault Strike', DIVE: 'Highwire Plunge', COUNTER: 'Balance Point', SUPER: 'VERTIGO FALL' },
  petra: { LIGHT: 'Chisel Tap', HEAVY: 'Quarry Maul', REACH: 'Pick Swing', LAUNCHER: 'Seismic Upper', RUSH: 'Landslide', SPECIAL: 'Mountainfall', THROW: 'Quarry Heave', DASH: 'Landslide Rush', SWEEP: 'Seismic Trip', AIR: 'Boulder Drop', DIVE: 'Fault Plunge', COUNTER: 'Bedrock Ward', SUPER: 'CONTINENTAL DRIFT' },
  kaito: { LIGHT: 'Storm Tap', HEAVY: 'Gale Cutter', REACH: 'Spear of Rain', LAUNCHER: 'Thunder Rise', RUSH: 'Squall Rush', SPECIAL: 'Tempest Verdict', THROW: 'Storm Heave', DASH: 'Squall Lunge', SWEEP: 'Rain Sweep', AIR: 'Gale Strike', DIVE: 'Thunder Plunge', COUNTER: 'Eye of the Storm', SUPER: 'APEX TEMPEST' },
  orin: { LIGHT: 'Bell Tap', HEAVY: 'Clapper Swing', REACH: 'Rope Pull', LAUNCHER: 'Bell Lift', RUSH: 'Toll Rush', SPECIAL: 'Peal of Doom', THROW: 'Bell Heave', DASH: 'Toll Charge', SWEEP: 'Rope Trip', AIR: 'Bell Drop', DIVE: 'Clapper Plunge', COUNTER: 'Muffled Guard', SUPER: 'FINAL TOLL' },
  tilda: { LIGHT: 'Needle Prick', HEAVY: 'Canvas Slap', REACH: 'Seam Rip', LAUNCHER: 'Hoist Needle', RUSH: 'Stitch Rush', SPECIAL: 'Sailmaker\'s Knot', THROW: 'Canvas Heave', DASH: 'Stitch Lunge', SWEEP: 'Hem Trip', AIR: 'Needle Drop', DIVE: 'Ballast Plunge', COUNTER: 'Patch Guard', SUPER: 'PERFECT SEAM' },
  rufo: { LIGHT: 'Trowel Tap', HEAVY: 'Mortar Swing', REACH: 'Plumb Line', LAUNCHER: 'Scaffold Lift', RUSH: 'Brick Rush', SPECIAL: 'Foundation Blow', THROW: 'Brick Heave', DASH: 'Mason Charge', SWEEP: 'Mortar Trip', AIR: 'Brick Drop', DIVE: 'Keystone Plunge', COUNTER: 'Brick Ward', SUPER: 'KEYSTONE FALL' },
  nyx: { LIGHT: 'Hook Tap', HEAVY: 'Net Swing', REACH: 'Long Cast', LAUNCHER: 'Lantern Lift', RUSH: 'Night Rush', SPECIAL: 'Abyss Verdict', THROW: 'Net Heave', DASH: 'Shadow Lunge', SWEEP: 'Net Trip', AIR: 'Lantern Drop', DIVE: 'Abyss Plunge', COUNTER: 'Dark Water', SUPER: 'MIDNIGHT CATCH' },
};

/** Frames a blocker is held in blockstun when this move is blocked. */
export function blockstunFrames(move) {
  return 6 + Math.ceil(move.damagePct / 2);
}

/**
 * The on-block read for a move: advantage = blockstun - recovery. At -3
 * or better the attacker is SAFE; any worse and the defender can
 * PUNISH. Both numbers are the ones combat.js enforces, so the table
 * cannot lie.
 */
export function onBlock(move) {
  const frames = blockstunFrames(move) - move.recovery;
  return { frames, status: frames >= -3 ? 'SAFE' : 'PUNISH' };
}

/**
 * One fighter's full move list: the thirteen classes with this
 * fighter's reach and frameScale applied, each row carrying everything
 * the versus table, the training panel and the combat code need —
 * including the mechanic flags combat.js enforces (airOnly, dive,
 * counter, super, trip), so a printed row and the engine can never
 * disagree.
 */
export function moveTable(fighter) {
  const names = MOVE_NAMES[fighter.id] ?? {};
  return MOVE_CLASSES.map((c) => ({
    key: c.key,
    name: names[c.key] ?? c.key,
    damagePct: c.damagePct,
    forceN: c.forceN,
    reachCm: c.reachCmAbs ?? Math.round(fighter.reachCm * c.reachMul),
    startup: Math.max(3, Math.round(c.startup * fighter.frameScale)),
    active: c.active,
    recovery: Math.max(4, Math.round(c.recovery * fighter.frameScale)),
    launchVyMul: c.launchVyMul,
    rushPx: c.rushPx,
    airOnly: !!c.airOnly,
    dive: !!c.dive,
    counter: !!c.counter,
    super: !!c.super,
    trip: !!c.trip,
  }));
}

/** One move from a fighter's list, by class key. */
export function moveByKey(fighter, key) {
  return moveTable(fighter).find((m) => m.key === key);
}

/**
 * Predicted launch in metres if `move` lands on `victimDef` at
 * `victimDamagePct`: the LAUNCH column of the versus move table,
 * computed against the actual opponent standing on the other side of
 * the screen.
 */
export function predictedLaunchM(move, victimDef, victimDamagePct) {
  const vx = launchVelocityPx(move.forceN, victimDamagePct, victimDef.massKg);
  const vy = (400 + move.forceN * 2.2) * move.launchVyMul;
  return r1(flightMeters(vx, vy));
}

/** Total moves in the game: 12 fighters x 13 classes. Printed on the versus strip. */
export function totalMoveCount(fighterCount) {
  return fighterCount * MOVE_CLASSES.length;
}
