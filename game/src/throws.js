// BRINK v5 — throws: the close-range answer to a held block.
// A throw only connects at point-blank range, only against a grounded
// victim, and it ignores blocking entirely — the one thing a block
// cannot stop. At any longer range, or against a victim in the air, it
// whiffs and the attacker pays the move's full recovery. Combat.js
// resolves the hit; this module owns the gates so the versus table, the
// probes and the engine all read the same numbers.

/**
 * A throw's reach, in centimetres of body gap (1 cm = 1 px, the game's
 * scale). Far tighter than any strike: a LIGHT's gap can be ~100 cm,
 * a throw's must be inside THROW_RANGE_CM.
 */
export const THROW_RANGE_CM = 42;

/**
 * Does a throw from `attackerBody` connect with `victimBody`? Both the
 * gap test and the grounded test are real: a jumping victim cannot be
 * thrown, and a throw started at strike range whiffs. `rangeCm` is the
 * attacker's personal gate — THROW_RANGE_CM by default, wider for a
 * fighter whose RULE extends it (OKTO's LONG POLE).
 */
export function throwConnects(attackerBody, victimBody, rangeCm = THROW_RANGE_CM) {
  if (!victimBody.onGround) return false;
  const gap = Math.abs(victimBody.x - attackerBody.x) - (attackerBody.width + victimBody.width) / 2;
  return gap <= rangeCm;
}
