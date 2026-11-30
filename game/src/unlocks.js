// BRINK v5 — roster unlocks: the ladder's last two bosses are on the
// roster from the first bell — printed in the grid, counted in the
// totals — but they are not selectable until they have been beaten on
// the ladder. NYX holds rung 9, KAITO rung 10: beat a boss at their
// rung and that fighter unlocks for selection, for good. The unlock
// map persists in localStorage; the moment a rung falls, main.js
// records the unlock in the same map, so a session's progress counts
// immediately and forever after.

/** The locked fighters and the rung that frees each: id -> rung. */
export const LOCKED_RUNG = { nyx: 9, kaito: 10 };

const STORAGE_KEY = 'brink-v5-unlocks';

/** The persisted unlock map ({ fighterId: true }), or {} anywhere storage is unavailable. */
export function loadUnlocks() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

/** Persist the unlock map; a no-op where storage is unavailable. */
export function saveUnlocks(unlocks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(unlocks));
  } catch {
    /* storage unavailable — the session's map still counts */
  }
}

/** Record a fighter as unlocked, in the map and in storage. */
export function unlockFighter(unlocks, fighterId) {
  if (unlocks[fighterId]) return;
  unlocks[fighterId] = true;
  saveUnlocks(unlocks);
}

/**
 * Is `fighterId` locked under the unlock map? Fighters outside
 * LOCKED_RUNG are never locked; a boss is locked until its unlock has
 * been recorded — by beating its rung, in this session or any earlier
 * one. Selection refuses a locked fighter by keyboard and mouse alike.
 */
export function isLocked(unlocks, fighterId) {
  if (!LOCKED_RUNG[fighterId]) return false;
  return !(unlocks && unlocks[fighterId]);
}
