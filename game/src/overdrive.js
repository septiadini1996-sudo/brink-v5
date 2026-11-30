// BRINK v5 — OVERDRIVE: the meter that arms each fighter's super.
// The meter fills from the fight itself — dealing damage fills it fast,
// taking damage fills it slower, so a one-sided beating and a desperate
// comeback both end with a super armed. At METER_MAX the fighter's
// signature SUPER (moves.js) can be fired; firing spends the whole
// meter whether it lands or whiffs. The meter survives rounds: what
// round 1 earns, round 2 can spend. Combat.js applies these numbers;
// the HUD draws the same meter under the health bar.

import { METER_MAX } from './config.js';

/** Meter gained for dealing `damagePct` percent of clean damage. */
export function meterFromDealing(damagePct) {
  return damagePct * 1.1;
}

/** Meter gained for taking `damagePct` percent of clean damage. */
export function meterFromTaking(damagePct) {
  return damagePct * 0.8;
}

/** Meter both fighters gain from a blocked hit (the blocker's share is larger). */
export function meterFromBlock(move) {
  return { attacker: move.damagePct * 0.3, blocker: move.damagePct * 0.5 };
}

/** True when the meter is full and the super is armed. */
export function superArmed(meter) {
  return meter >= METER_MAX;
}

/** Clamp a meter value into range. */
export function clampMeter(meter) {
  return Math.max(0, Math.min(METER_MAX, meter));
}

export { METER_MAX };
