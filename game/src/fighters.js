// BRINK v5 — the roster: twelve fighters, their bodies and their styles.
// The original four (MIRA, JIN, BRUNO, SABLE) keep their exact v1
// numbers, the middle four (the ferryman, the ropewalker, the
// quarrywoman, the storm herald) keep theirs, and the last four are
// gorge folk added later: ORIN the bellringer, TILDA the sailmender,
// RUFO the mason who built the bridge, and NYX the night fisher. NYX
// and KAITO are the ladder's last two bosses: present in the roster
// from the start, selectable only once beaten at their rungs
// (unlocks.js).
// Mass enters the launch formula for real, reachCm is the hit test, and
// frameScale stretches or tightens a fighter's startup and recovery
// frames in moves.js — so every printed number is the number the engine
// uses. Every fighter has a RULE: one passive, printed on the select
// screen, and enforced by combat.js with real numbers — BALLAST cuts
// the strain MIRA's guard takes, TEMPEST strengthens KAITO's air
// strikes, SECOND WIND makes a hurt ORIN hit harder, and so on. A rule
// is never a printed-only claim: the probes measure each one in the
// simulation.

/**
 * A fighter definition. walkSpeed is px/s, jumpV is px/s of jump
 * velocity, reachCm is arm + weapon reach in centimetres (1 cm = 1 px
 * at this scale), frameScale multiplies startup and recovery frames
 * (below 1 = quicker). `beast` names the origami creature the renderer
 * folds for this fighter (origami.js). `fold` is the beast's fold
 * note: how the paper creature is made — its creases (always mountain
 * + valley), the fold steps the pattern takes, and its difficulty.
 * The select screen prints it and the training room's FOLD meter
 * fills against its crease count, so the note is data, not flavour.
 */
export const FIGHTERS = [
  {
    id: 'mira', name: 'MIRA', title: 'Dockworker',
    massKg: 92, reachCm: 118, walkSpeed: 300, jumpV: 980, frameScale: 1.0,
    color: '#e5534b', dark: '#8e2f2a', accent: '#f2c94c',
    blurb: 'Slow, heavy, hits like a crane hook.',
    build: 'heavy', beast: 'bull',
    fold: { creases: 12, mountain: 5, valley: 7, steps: 9, difficulty: 'MEDIUM' },
    rule: { id: 'ballast', name: 'BALLAST', text: 'Guard strain taken −25%' },
  },
  {
    id: 'jin', name: 'JIN', title: 'Kite Monk',
    massKg: 54, reachCm: 96, walkSpeed: 460, jumpV: 1120, frameScale: 0.85,
    color: '#3fc1c9', dark: '#1d6f76', accent: '#f5efe0',
    blurb: 'Fast, light, floats — and flies far.',
    build: 'slim', beast: 'crane',
    fold: { creases: 16, mountain: 7, valley: 9, steps: 13, difficulty: 'HARD' },
    rule: { id: 'tailwind', name: 'TAILWIND', text: 'OVERDRIVE gain +30%' },
  },
  {
    id: 'bruno', name: 'BRUNO', title: 'Welder',
    massKg: 110, reachCm: 108, walkSpeed: 260, jumpV: 900, frameScale: 1.1,
    color: '#f2994a', dark: '#8a4d16', accent: '#3fc1c9',
    blurb: 'The anvil. Almost impossible to launch.',
    build: 'brute', beast: 'rhino',
    fold: { creases: 11, mountain: 5, valley: 6, steps: 8, difficulty: 'MEDIUM' },
    rule: { id: 'anvil', name: 'ANVIL', text: 'Launch velocity taken −12%' },
  },
  {
    id: 'sable', name: 'SABLE', title: 'Knife Dancer',
    massKg: 63, reachCm: 104, walkSpeed: 420, jumpV: 1060, frameScale: 0.9,
    color: '#9b7ede', dark: '#543d8f', accent: '#f2c94c',
    blurb: 'Quick slashes, long dancer\'s reach.',
    build: 'dancer', beast: 'fox',
    fold: { creases: 13, mountain: 6, valley: 7, steps: 10, difficulty: 'MEDIUM' },
    rule: { id: 'riposte', name: 'RIPOSTE', text: 'Counter window +4 frames' },
  },
  {
    id: 'okto', name: 'OKTO', title: 'Ferryman',
    massKg: 78, reachCm: 138, walkSpeed: 330, jumpV: 1000, frameScale: 1.05,
    color: '#57a773', dark: '#2f5d3a', accent: '#f5efe0',
    blurb: 'A ferryman\'s pole: the longest reach here.',
    build: 'pole', beast: 'heron',
    fold: { creases: 15, mountain: 6, valley: 9, steps: 12, difficulty: 'HARD' },
    rule: { id: 'longpole', name: 'LONG POLE', text: 'Throw range +14 cm' },
  },
  {
    id: 'vesk', name: 'VESK', title: 'Ropewalker',
    massKg: 58, reachCm: 100, walkSpeed: 480, jumpV: 1160, frameScale: 0.8,
    color: '#d94f70', dark: '#7e2742', accent: '#f2c94c',
    blurb: 'Fastest feet on the gorge. Falls farthest.',
    build: 'acrobat', beast: 'hare',
    fold: { creases: 10, mountain: 4, valley: 6, steps: 8, difficulty: 'EASY' },
    rule: { id: 'momentum', name: 'MOMENTUM', text: 'Dash attacks +3% damage' },
  },
  {
    id: 'petra', name: 'PETRA', title: 'Quarrywoman',
    massKg: 104, reachCm: 106, walkSpeed: 275, jumpV: 920, frameScale: 1.08,
    color: '#8d99ae', dark: '#4a5568', accent: '#e5534b',
    blurb: 'Cut from the cliff itself. Barely launches.',
    build: 'stocky', beast: 'tortoise',
    fold: { creases: 9, mountain: 4, valley: 5, steps: 7, difficulty: 'EASY' },
    rule: { id: 'bedrock', name: 'BEDROCK', text: 'Takes no chip damage' },
  },
  {
    id: 'kaito', name: 'KAITO', title: 'Storm Herald',
    massKg: 71, reachCm: 122, walkSpeed: 390, jumpV: 1090, frameScale: 0.95,
    color: '#4b7de5', dark: '#27407e', accent: '#f2c94c',
    blurb: 'The ladder\'s champion. Every move flows.',
    build: 'tall', beast: 'dragon',
    fold: { creases: 21, mountain: 9, valley: 12, steps: 17, difficulty: 'MASTER' },
    rule: { id: 'tempest', name: 'TEMPEST', text: 'Air strikes +15% force' },
  },
  {
    id: 'orin', name: 'ORIN', title: 'Bellringer',
    massKg: 98, reachCm: 112, walkSpeed: 285, jumpV: 940, frameScale: 1.12,
    color: '#e0b33c', dark: '#7a5c14', accent: '#f5efe0',
    blurb: 'Swings the chapel bell\'s clapper. Hits harder hurt.',
    build: 'bell', beast: 'ram',
    fold: { creases: 14, mountain: 6, valley: 8, steps: 11, difficulty: 'HARD' },
    rule: { id: 'secondwind', name: 'SECOND WIND', text: 'Past 50% damage, his hits deal +20%' },
  },
  {
    id: 'tilda', name: 'TILDA', title: 'Sailmender',
    massKg: 66, reachCm: 116, walkSpeed: 405, jumpV: 1030, frameScale: 0.92,
    color: '#ef8354', dark: '#8a4526', accent: '#3fc1c9',
    blurb: 'Stitches sails — and guards. Blocking feeds her meter.',
    build: 'sail', beast: 'moth',
    fold: { creases: 12, mountain: 5, valley: 7, steps: 9, difficulty: 'MEDIUM' },
    rule: { id: 'patchwork', name: 'PATCHWORK', text: 'Blocking also restores +6 meter' },
  },
  {
    id: 'rufo', name: 'RUFO', title: 'Mason',
    massKg: 88, reachCm: 110, walkSpeed: 310, jumpV: 990, frameScale: 1.02,
    color: '#9c6644', dark: '#5d3a22', accent: '#f2c94c',
    blurb: 'Built the bridge. A thrown mason lands close.',
    build: 'mason', beast: 'boar',
    fold: { creases: 11, mountain: 5, valley: 6, steps: 8, difficulty: 'MEDIUM' },
    rule: { id: 'counterweight', name: 'COUNTERWEIGHT', text: 'Throws against him fly 25% shorter' },
  },
  {
    id: 'nyx', name: 'NYX', title: 'Night Fisher',
    massKg: 59, reachCm: 124, walkSpeed: 435, jumpV: 1100, frameScale: 0.88,
    color: '#7209b7', dark: '#3d0666', accent: '#8be9d9',
    blurb: 'Casts her net at night. Drifts twice as fast mid-air.',
    build: 'wraith', beast: 'owl',
    fold: { creases: 13, mountain: 5, valley: 8, steps: 10, difficulty: 'MEDIUM' },
    rule: { id: 'slipstream', name: 'SLIPSTREAM', text: 'Drifts twice as fast mid-air' },
  },
];

/** Look a fighter up by id; unknown ids fall back to the first fighter. */
export function fighterById(id) {
  return FIGHTERS.find((f) => f.id === id) ?? FIGHTERS[0];
}

/** A fighter's index in the roster (the versus grid position). */
export function fighterIndex(id) {
  return Math.max(0, FIGHTERS.findIndex((f) => f.id === id));
}
