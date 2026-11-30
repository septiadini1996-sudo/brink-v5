// BRINK v5 — the ladder: ten named CPU rivals, climbed one rung at a
// time. Each rung's numbers are printed on the result card's ladder
// panel and used by ai.js as they stand — the panel cannot promise a
// harder rival than the one that actually fights you. Beating rung 9
// or 10 also unlocks that boss for selection (unlocks.js).

import { fighterById } from './fighters.js';

/** The ten rungs, bottom to top. cpu feeds cpuIntent in ai.js unchanged. */
export const LADDER = [
  { rung: 1, fighterId: 'mira', cpu: { name: 'ROOKIE', aggression: 0.35, reaction: 22, blockChance: 0.12 } },
  { rung: 2, fighterId: 'sable', cpu: { name: 'ROOKIE+', aggression: 0.45, reaction: 18, blockChance: 0.18 } },
  { rung: 3, fighterId: 'jin', cpu: { name: 'RIVAL', aggression: 0.55, reaction: 14, blockChance: 0.25 } },
  { rung: 4, fighterId: 'okto', cpu: { name: 'RIVAL+', aggression: 0.62, reaction: 12, blockChance: 0.30 } },
  { rung: 5, fighterId: 'tilda', cpu: { name: 'MASTER-', aggression: 0.66, reaction: 11, blockChance: 0.32 } },
  { rung: 6, fighterId: 'vesk', cpu: { name: 'MASTER', aggression: 0.70, reaction: 10, blockChance: 0.34 } },
  { rung: 7, fighterId: 'rufo', cpu: { name: 'MASTER+', aggression: 0.74, reaction: 9, blockChance: 0.36 } },
  { rung: 8, fighterId: 'bruno', cpu: { name: 'GRANDMASTER-', aggression: 0.78, reaction: 8, blockChance: 0.38 } },
  { rung: 9, fighterId: 'nyx', cpu: { name: 'GRANDMASTER', aggression: 0.82, reaction: 7, blockChance: 0.42 } },
  { rung: 10, fighterId: 'kaito', cpu: { name: 'CHAMPION', aggression: 0.85, reaction: 6, blockChance: 0.45 } },
];

/** One rung by its number (1..10), clamped to the ladder. */
export function rungAt(n) {
  const i = Math.min(LADDER.length, Math.max(1, n)) - 1;
  const r = LADDER[i];
  return { ...r, fighter: fighterById(r.fighterId) };
}

/**
 * The rows of the ladder panel for a climber who has beaten `beaten`
 * rungs and is fighting rung `current`: each row is beaten (check),
 * current (YOU ARE HERE), the next rival, or still locked above.
 */
export function ladderPanelRows(beaten, current) {
  return LADDER.map((r) => {
    const state = r.rung <= beaten ? 'beaten'
      : r.rung === current ? 'here'
      : r.rung === beaten + 1 ? 'next'
      : 'locked';
    return { ...r, fighter: fighterById(r.fighterId), state };
  });
}

/** The next rival's name for HUD lines, or 'THE TOP' when the ladder is climbed. */
export function nextRivalName(beaten) {
  if (beaten >= LADDER.length) return 'THE TOP — LADDER CLIMBED';
  return rungAt(beaten + 1).fighter.name;
}
