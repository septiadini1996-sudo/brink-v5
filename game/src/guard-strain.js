// BRINK v5 — guard strain: blocking is strong, but it is not free.
// Every blocked hit loads the blocker's STRAIN by an amount that grows
// with the blocked move's damage. At STRAIN_MAX the guard shatters —
// GUARD BREAK: the blocker takes a heavy launch and the attacker is
// credited on the result card. Strain decays only after a grace period
// with no blocked hits, so a break is earned by sustained pressure,
// never by one stray poke. Combat.js applies these numbers; the HUD
// draws the same strain value under the health bar and in the corner
// meter.

import { STRAIN_MAX, STRAIN_GRACE_FRAMES, STRAIN_DECAY_PER_FRAME } from './config.js';

/** Strain added by blocking `move`: a blocked SPECIAL loads ~30, a LIGHT ~15. */
export function strainFromBlock(move) {
  return 8 + move.damagePct * 1.6;
}

/** True when this much strain shatters the guard. */
export function guardBreaks(strain) {
  return strain >= STRAIN_MAX;
}

/**
 * One frame of strain upkeep for a fighter who is NOT currently
 * blocking: after STRAIN_GRACE_FRAMES without a blocked hit, strain
 * bleeds away. Returns the new strain.
 */
export function decayStrain(strain, framesSinceBlock) {
  if (framesSinceBlock <= STRAIN_GRACE_FRAMES) return strain;
  return Math.max(0, strain - STRAIN_DECAY_PER_FRAME);
}

export { STRAIN_MAX };
