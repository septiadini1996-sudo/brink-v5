// BRINK v5 — launch physics: the one formula the whole game hangs on.
// A hit's knockback scales with the victim's DAMAGE % (more damage =
// flies farther) and divides by the victim's mass (heavier = flies less
// far). Every launch number printed anywhere — move tables, flying
// numbers, the result card — is computed here from the same inputs the
// combat code uses.

import { clamp } from './config.js';

/**
 * Knockback velocity in px/s for a hit of `forceN` newtons on a victim at
 * `victimDamagePct` percent damage with mass `victimMassKg`. Tuned so a
 * 214 N heavy at 120% on a 92 kg fighter flies about 6.4 m.
 */
export function launchVelocityPx(forceN, victimDamagePct, victimMassKg) {
  return forceN * (1 + victimDamagePct / 100) / victimMassKg * 95;
}

/** Predicted flight distance in metres for a launch velocity and arc height. */
export function flightMeters(launchVx, launchVy) {
  // Air time of the knockback arc under gravity, then horizontal travel.
  const airTime = launchVy > 0 ? (2 * launchVy) / 2600 : 0.45;
  return (Math.abs(launchVx) * airTime) / 100;
}

/** Hitstop frames for a hit, scaled by force: heavy hits freeze the action. */
export function hitstopFrames(forceN) {
  return clamp(Math.round(forceN / 55), 3, 6);
}

/** Damage % read as health: HP = 100 - DAMAGE %. KO at 100%. */
export function healthPct(damagePct) {
  return Math.max(0, 100 - damagePct);
}

/**
 * How many times farther fighter A flies than fighter B from the same
 * newton: the matchup note on the versus screen, from real masses.
 */
export function flightRatio(a, b) {
  return Math.round((b.massKg / a.massKg) * 10) / 10;
}
