// BRINK v5 — the origami menagerie: every fighter drawn as a big
// folded-paper beast. Flat-shaded polygon facets with crease strokes,
// three shades of the fighter's own colour plus a cream paper edge —
// no image assets, all geometry. Each beast is posed from the same
// state machine the engine runs: a strike lunges the head and the
// striking limb, a block raises a paper shield facet, a counter holds
// a ward, a launched beast tumbles, a KO'd beast lies folded flat.
// Drawn in facing-right figure space (feet at y=0, forward = +x) and
// mirrored by the canvas transform, so one art set serves both sides.

import { FIELD, clamp } from './config.js';

/** Mix a #rrggbb colour toward another by t (0..1). */
function mix(hex, other, t) {
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(other.slice(i, i + 2), 16));
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** The paper shades of one fighter: base, deep fold, lit face, mid tone, cream edge. */
export function paperShades(def) {
  return {
    base: def.color,
    dark: def.dark,
    deep: mix(def.dark, '#0a0612', 0.35),
    light: mix(def.color, '#f5efe0', 0.42),
    mid: mix(def.color, def.dark, 0.45),
    accent: def.accent,
    cream: '#f5efe0',
  };
}

/** Fill one facet and stroke its crease. Points are [x, y] pairs. */
function facet(ctx, pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(24,14,10,0.28)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

/** A folded leg: a tapered two-segment facet from hip to foot, knee bowed forward. */
function paperLeg(ctx, hipX, hipY, footX, footY, wTop, wFoot, fill) {
  const kneeX = (hipX + footX) / 2 + 10;
  const kneeY = (hipY + footY) / 2;
  facet(ctx, [
    [hipX - wTop / 2, hipY], [hipX + wTop / 2, hipY],
    [kneeX + wTop * 0.32, kneeY], [footX + wFoot, footY],
    [footX - wFoot * 0.4, footY], [kneeX - wTop * 0.32, kneeY],
  ], fill);
}

/** A striking limb: a tapered facet from a shoulder anchor to a paw point. */
function paperLimb(ctx, x1, y1, x2, y2, w, fill) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = (-dy / len) * (w / 2);
  const ny = (dx / len) * (w / 2);
  facet(ctx, [
    [x1 + nx, y1 + ny], [x2 + nx * 0.45, y2 + ny * 0.45],
    [x2 - nx * 0.45, y2 - ny * 0.45], [x1 - nx, y1 - ny],
  ], fill);
}

/**
 * The pose of a fighter, read off its engine state — the same read
 * the scrap-bots used, widened for paper: `ext` is how far the strike
 * is extended (1 in the frozen shot frames), `guard` a held block,
 * `ward` a counter stance, `air` airborne, `ko` down and out.
 */
export function poseOf(f) {
  const move = f.state === 'attack' ? f.attack : null;
  return {
    move,
    ext: move ? 1 : 0,
    guard: f.state === 'block',
    ward: !!(move && move.counter),
    air: !f.body.onGround,
    ko: f.state === 'ko',
    hit: f.state === 'hitstun',
    walk: f.state === 'walk',
  };
}

// ---------------------------------------------------------------------
// The beasts. Each draws in figure space: feet near y=0, body centred
// around y=-150, head forward at +x. Sizes are paper units; the fight
// draws at ~1.3 scale so a beast stands ~330 px tall on the 720 field.
// ---------------------------------------------------------------------

function beastBull(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 16 : 0;
  // Far legs, then tail, then the great barrel body.
  paperLeg(ctx, -52, -118, -58 - stride * 0.4, 0, 30, 13, C.deep);
  paperLeg(ctx, 62, -118, 74 + stride * 0.4, 0, 30, 13, C.deep);
  facet(ctx, [[-108, -196], [-138, -150], [-128, -96], [-104, -140]], C.dark);
  facet(ctx, [[-112, -208], [-40, -238], [66, -232], [104, -196], [96, -128], [30, -104], [-70, -110], [-108, -150]], C.base);
  facet(ctx, [[-40, -238], [66, -232], [96, -128], [30, -104], [-18, -150]], C.mid);
  facet(ctx, [[-70, -110], [30, -104], [20, -128], [-58, -134]], C.light);
  // Near legs.
  paperLeg(ctx, -46, -112, -40 + stride, 0, 34, 15, C.dark);
  paperLeg(ctx, 56, -112, 48 - stride, 0, 34, 15, C.dark);
  // Head: low, wide, lunging with the strike; the horns are the read.
  const hx = 96 + P.ext * 46;
  const hy = -196 + P.ext * 18 + (P.guard ? 8 : 0);
  facet(ctx, [[hx - 62, hy - 38], [hx + 8, hy - 52], [hx + 40, hy - 20], [hx + 30, hy + 30], [hx - 30, hy + 44], [hx - 64, hy + 12]], C.base);
  facet(ctx, [[hx - 62, hy - 38], [hx + 8, hy - 52], [hx + 2, hy - 6], [hx - 40, hy + 6]], C.light);
  facet(ctx, [[hx + 30, hy + 30], [hx - 30, hy + 44], [hx - 44, hy + 2], [hx + 6, hy - 4]], C.dark);
  // Horns: two great cream crescents.
  facet(ctx, [[hx - 52, hy - 34], [hx - 88, hy - 66], [hx - 60, hy - 70], [hx - 30, hy - 46]], C.cream);
  facet(ctx, [[hx + 22, hy - 40], [hx + 52, hy - 74], [hx + 62, hy - 44], [hx + 40, hy - 22]], C.cream);
  facet(ctx, [[hx + 24, hy + 8], [hx + 38, hy + 10], [hx + 36, hy + 20], [hx + 24, hy + 18]], '#14101d');
  if (P.guard) facet(ctx, [[118, -238], [150, -196], [148, -96], [116, -70]], 'rgba(139,201,255,0.4)');
}

function beastCrane(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 13 : 0;
  // Long stilt legs.
  paperLeg(ctx, -16, -128, -30 - stride * 0.4, 0, 15, 8, C.deep);
  paperLeg(ctx, 8, -128, 22 + stride * 0.4, 0, 15, 8, C.deep);
  paperLeg(ctx, -8, -124, -14 + stride, 0, 17, 9, C.dark);
  paperLeg(ctx, 16, -124, 8 - stride, 0, 17, 9, C.dark);
  // Body: a slim teardrop with a great folded wing.
  facet(ctx, [[-78, -196], [-30, -238], [44, -230], [76, -186], [44, -140], [-40, -142]], C.base);
  facet(ctx, [[-30, -238], [44, -230], [30, -176], [-38, -182]], C.light);
  facet(ctx, [[-62, -204], [8, -222], [40, -188], [6, -152], [-48, -164]], C.dark);
  facet(ctx, [[-78, -196], [-108, -238], [-84, -160], [-52, -168]], C.mid);
  // Neck: a long folded S up to the head; the beak is the strike.
  const hx = 74 + P.ext * 52;
  const hy = -262 + P.ext * 26;
  facet(ctx, [[34, -226], [58, -218], [hx - 18, hy + 22], [hx - 34, hy + 30], [44, -186]], C.base);
  facet(ctx, [[hx - 36, hy + 4], [hx + 6, hy - 12], [hx + 26, hy + 2], [hx + 14, hy + 26], [hx - 22, hy + 28]], C.light);
  facet(ctx, [[hx + 14, hy + 6], [hx + 74 + P.ext * 30, hy + 16], [hx + 12, hy + 20]], C.accent);
  // Crest ribbons streaming back.
  facet(ctx, [[hx - 28, hy - 2], [hx - 66, hy - 20], [hx - 58, hy + 8], [hx - 30, hy + 10]], C.accent);
  facet(ctx, [[hx + 2, hy - 8], [hx + 8, hy - 8], [hx + 7, hy + 1], [hx + 1, hy + 1]], '#14101d');
  if (P.guard) facet(ctx, [[66, -250], [98, -206], [96, -120], [64, -96]], 'rgba(139,201,255,0.4)');
}

function beastRhino(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 12 : 0;
  paperLeg(ctx, -58, -110, -66 - stride * 0.4, 0, 34, 15, C.deep);
  paperLeg(ctx, 58, -110, 70 + stride * 0.4, 0, 34, 15, C.deep);
  // Armoured barrel: overlapping plate facets.
  facet(ctx, [[-116, -190], [-52, -232], [58, -228], [102, -186], [92, -116], [16, -96], [-84, -104], [-114, -146]], C.base);
  facet(ctx, [[-52, -232], [10, -238], [24, -160], [-30, -150]], C.dark);
  facet(ctx, [[10, -238], [58, -228], [80, -168], [24, -160]], C.mid);
  facet(ctx, [[-84, -104], [16, -96], [8, -126], [-66, -130]], C.light);
  facet(ctx, [[-116, -190], [-92, -196], [-84, -150], [-108, -140]], C.dark);
  paperLeg(ctx, -50, -104, -42 + stride, 0, 38, 17, C.dark);
  paperLeg(ctx, 52, -104, 44 - stride, 0, 38, 17, C.dark);
  // Head: a wedge with one great horn; it drops as the strike lands.
  const hx = 92 + P.ext * 40;
  const hy = -182 + P.ext * 24 + (P.guard ? 6 : 0);
  facet(ctx, [[hx - 58, hy - 44], [hx + 16, hy - 40], [hx + 44, hy - 8], [hx + 28, hy + 34], [hx - 34, hy + 40], [hx - 60, hy + 2]], C.mid);
  facet(ctx, [[hx - 58, hy - 44], [hx + 16, hy - 40], [hx + 4, hy - 4], [hx - 42, hy + 2]], C.light);
  facet(ctx, [[hx + 18, hy - 34], [hx + 52, hy - 84], [hx + 40, hy - 16]], C.cream);
  facet(ctx, [[hx - 8, hy - 30], [hx + 10, hy - 62], [hx + 14, hy - 26]], C.cream);
  facet(ctx, [[hx + 26, hy + 2], [hx + 38, hy + 4], [hx + 36, hy + 13], [hx + 25, hy + 11]], '#14101d');
  if (P.guard) facet(ctx, [[116, -226], [148, -184], [146, -88], [114, -64]], 'rgba(139,201,255,0.4)');
}

function beastFox(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 17 : 0;
  paperLeg(ctx, -48, -104, -56 - stride * 0.4, 0, 20, 9, C.deep);
  paperLeg(ctx, 52, -104, 62 + stride * 0.4, 0, 20, 9, C.deep);
  // The great tail first — it is half the silhouette.
  facet(ctx, [[-84, -168], [-150, -196], [-168, -138], [-128, -92], [-84, -118]], C.dark);
  facet(ctx, [[-150, -196], [-168, -138], [-146, -150], [-128, -176]], C.cream);
  // Sleek body.
  facet(ctx, [[-88, -172], [-34, -200], [52, -194], [86, -158], [58, -112], [-44, -106], [-86, -134]], C.base);
  facet(ctx, [[-34, -200], [52, -194], [66, -156], [-6, -146]], C.light);
  facet(ctx, [[-44, -106], [58, -112], [44, -134], [-30, -132]], C.mid);
  paperLeg(ctx, -42, -100, -34 + stride, 0, 22, 10, C.dark);
  paperLeg(ctx, 46, -100, 38 - stride, 0, 22, 10, C.dark);
  // Head: a sharp wedge with two tall ears; the muzzle is the strike.
  const hx = 82 + P.ext * 48;
  const hy = -186 + P.ext * 14;
  facet(ctx, [[hx - 44, hy - 26], [hx + 10, hy - 34], [hx + 52, hy - 6], [hx + 30, hy + 22], [hx - 26, hy + 26], [hx - 46, hy + 4]], C.base);
  facet(ctx, [[hx - 30, hy - 30], [hx - 40, hy - 74], [hx - 12, hy - 44]], C.dark);
  facet(ctx, [[hx + 2, hy - 34], [hx + 12, hy - 76], [hx + 24, hy - 36]], C.dark);
  facet(ctx, [[hx + 30, hy + 22], [hx - 26, hy + 26], [hx - 10, hy + 2], [hx + 20, hy - 2]], C.cream);
  facet(ctx, [[hx + 22, hy - 4], [hx + 33, hy - 3], [hx + 32, hy + 5], [hx + 21, hy + 4]], '#14101d');
  if (P.guard) facet(ctx, [[104, -216], [134, -176], [132, -92], [102, -70]], 'rgba(139,201,255,0.4)');
}

function beastHeron(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 12 : 0;
  paperLeg(ctx, -14, -136, -26 - stride * 0.4, 0, 16, 8, C.deep);
  paperLeg(ctx, 12, -136, 24 + stride * 0.4, 0, 16, 8, C.deep);
  paperLeg(ctx, -6, -132, -10 + stride, 0, 18, 9, C.dark);
  paperLeg(ctx, 20, -132, 12 - stride, 0, 18, 9, C.dark);
  // Body held high, wing folded along the back.
  facet(ctx, [[-80, -208], [-28, -248], [48, -240], [80, -196], [46, -148], [-44, -150]], C.base);
  facet(ctx, [[-28, -248], [48, -240], [34, -184], [-40, -190]], C.light);
  facet(ctx, [[-64, -214], [4, -230], [42, -196], [4, -158], [-50, -172]], C.dark);
  facet(ctx, [[-44, -150], [46, -148], [30, -168], [-30, -170]], C.mid);
  // The S-neck and the ferryman's beak — the longest reach on the bridge.
  const hx = 82 + P.ext * 56;
  const hy = -282 + P.ext * 30;
  facet(ctx, [[36, -238], [60, -228], [hx - 26, hy + 30], [hx - 44, hy + 34], [40, -196]], C.base);
  facet(ctx, [[54, -232], [72, -240], [hx - 30, hy + 28], [hx - 40, hy + 32]], C.light);
  facet(ctx, [[hx - 38, hy + 6], [hx + 4, hy - 10], [hx + 24, hy + 4], [hx + 10, hy + 28], [hx - 26, hy + 28]], C.mid);
  facet(ctx, [[hx + 12, hy + 8], [hx + 96 + P.ext * 34, hy + 20], [hx + 10, hy + 22]], C.accent);
  facet(ctx, [[hx - 2, hy - 4], [hx + 8, hy - 3], [hx + 7, hy + 5], [hx - 3, hy + 4]], '#14101d');
  if (P.guard) facet(ctx, [[72, -262], [102, -218], [100, -132], [70, -108]], 'rgba(139,201,255,0.4)');
}

function beastHare(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 15 : 0;
  // Long hind legs, folded small front legs.
  paperLeg(ctx, -34, -96, -66 - stride * 0.4, 0, 26, 12, C.deep);
  paperLeg(ctx, -26, -92, -52 + stride, 0, 30, 14, C.dark);
  paperLimb(ctx, 34, -150, 52, -96, 15, C.dark);
  // Upright body, leaning into the run.
  facet(ctx, [[-56, -120], [-52, -196], [-6, -228], [44, -206], [58, -140], [24, -96], [-30, -94]], C.base);
  facet(ctx, [[-6, -228], [44, -206], [48, -156], [-8, -152]], C.light);
  facet(ctx, [[-30, -94], [24, -96], [16, -128], [-26, -126]], C.cream);
  facet(ctx, [[-52, -196], [-72, -160], [-56, -120], [-38, -150]], C.mid);
  // Head with the two great ears — the tallest silhouette here.
  const hx = 40 + P.ext * 42;
  const hy = -238 + P.ext * 16;
  facet(ctx, [[hx - 30, hy - 16], [hx + 14, hy - 22], [hx + 34, hy - 2], [hx + 18, hy + 24], [hx - 22, hy + 22], [hx - 34, hy + 2]], C.base);
  facet(ctx, [[hx - 20, hy - 20], [hx - 30, hy - 96], [hx - 8, hy - 88], [hx - 2, hy - 28]], C.dark);
  facet(ctx, [[hx + 6, hy - 24], [hx + 16, hy - 100], [hx + 32, hy - 84], [hx + 20, hy - 26]], C.dark);
  facet(ctx, [[hx - 16, hy - 84], [hx - 12, hy - 40], [hx - 4, hy - 42], [hx - 8, hy - 80]], C.light);
  facet(ctx, [[hx + 20, hy - 2], [hx + 30, hy - 1], [hx + 29, hy + 7], [hx + 19, hy + 6]], '#14101d');
  facet(ctx, [[hx + 28, hy + 12], [hx + 42, hy + 14], [hx + 40, hy + 21], [hx + 27, hy + 19]], C.cream);
  if (P.guard) facet(ctx, [[66, -226], [94, -186], [92, -108], [64, -86]], 'rgba(139,201,255,0.4)');
}

function beastTortoise(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 8 : 0;
  paperLeg(ctx, -56, -78, -64 - stride * 0.4, 0, 30, 14, C.deep);
  paperLeg(ctx, 52, -78, 62 + stride * 0.4, 0, 30, 14, C.deep);
  paperLeg(ctx, -48, -74, -42 + stride, 0, 33, 15, C.dark);
  paperLeg(ctx, 46, -74, 40 - stride, 0, 33, 15, C.dark);
  // The shell is the body: a great dome of plates.
  facet(ctx, [[-104, -84], [-96, -168], [-40, -216], [36, -218], [88, -176], [102, -88], [40, -66], [-50, -66]], C.base);
  facet(ctx, [[-40, -216], [36, -218], [52, -156], [-16, -150]], C.light);
  facet(ctx, [[-96, -168], [-40, -216], [-16, -150], [-64, -138]], C.mid);
  facet(ctx, [[36, -218], [88, -176], [66, -128], [52, -156]], C.dark);
  facet(ctx, [[-64, -138], [-16, -150], [52, -156], [40, -104], [-40, -102]], C.mid);
  facet(ctx, [[-104, -84], [102, -88], [96, -66], [-96, -64]], C.dark);
  // Head on a short neck, low and stubborn; it darts for the strike.
  const hx = 96 + P.ext * 44;
  const hy = -128 + P.ext * 10;
  facet(ctx, [[hx - 52, hy - 14], [hx - 20, hy - 26], [hx - 14, hy + 12], [hx - 48, hy + 16]], C.dark);
  facet(ctx, [[hx - 26, hy - 22], [hx + 12, hy - 26], [hx + 28, hy - 6], [hx + 14, hy + 16], [hx - 18, hy + 14]], C.base);
  facet(ctx, [[hx - 26, hy - 22], [hx + 12, hy - 26], [hx + 6, hy - 6], [hx - 18, hy - 4]], C.light);
  facet(ctx, [[hx + 12, hy - 8], [hx + 22, hy - 7], [hx + 21, hy + 1], [hx + 11, hy + 0]], '#14101d');
  if (P.guard) facet(ctx, [[108, -196], [138, -156], [136, -76], [106, -54]], 'rgba(139,201,255,0.4)');
}

function beastDragon(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 14 : 0;
  paperLeg(ctx, -56, -108, -64 - stride * 0.4, 0, 24, 11, C.deep);
  paperLeg(ctx, 54, -108, 64 + stride * 0.4, 0, 24, 11, C.deep);
  // Long tail with a spade tip, sweeping behind.
  facet(ctx, [[-92, -160], [-168, -128], [-186, -70], [-140, -84], [-92, -116]], C.dark);
  facet(ctx, [[-186, -70], [-206, -96], [-188, -116], [-168, -100]], C.accent);
  // Serpentine body with a folded wing and back spikes.
  facet(ctx, [[-96, -168], [-44, -210], [48, -204], [88, -160], [60, -106], [-40, -100], [-92, -128]], C.base);
  facet(ctx, [[-44, -210], [48, -204], [58, -152], [-24, -148]], C.mid);
  facet(ctx, [[-64, -196], [-8, -238], [22, -192]], C.dark);
  facet(ctx, [[-8, -238], [34, -240], [48, -204], [20, -196]], C.dark);
  facet(ctx, [[-30, -188], [8, -190], [26, -238], [44, -186], [30, -146], [-14, -148]], 'rgba(245,239,224,0.16)');
  facet(ctx, [[-40, -100], [60, -106], [46, -126], [-28, -128]], C.light);
  paperLeg(ctx, -48, -102, -40 + stride, 0, 27, 12, C.dark);
  paperLeg(ctx, 48, -102, 40 - stride, 0, 27, 12, C.dark);
  // Head: a long crested wedge; the whole neck lunges for the strike.
  const hx = 88 + P.ext * 54;
  const hy = -196 + P.ext * 20;
  facet(ctx, [[hx - 66, hy - 20], [hx - 30, hy - 34], [hx - 22, hy + 6], [hx - 58, hy + 14]], C.dark);
  facet(ctx, [[hx - 34, hy - 28], [hx + 16, hy - 30], [hx + 58, hy - 8], [hx + 38, hy + 18], [hx - 14, hy + 22], [hx - 36, hy + 2]], C.base);
  facet(ctx, [[hx - 34, hy - 28], [hx + 16, hy - 30], [hx + 10, hy - 6], [hx - 22, hy - 4]], C.light);
  facet(ctx, [[hx - 20, hy - 30], [hx - 26, hy - 58], [hx - 6, hy - 36]], C.accent);
  facet(ctx, [[hx + 6, hy - 30], [hx + 8, hy - 60], [hx + 20, hy - 32]], C.accent);
  facet(ctx, [[hx + 34, hy - 4], [hx + 45, hy - 3], [hx + 44, hy + 5], [hx + 33, hy + 4]], '#14101d');
  facet(ctx, [[hx + 38, hy + 14], [hx + 50, hy + 26], [hx + 34, hy + 24]], C.cream);
  if (P.guard) facet(ctx, [[112, -224], [142, -182], [140, -100], [110, -78]], 'rgba(139,201,255,0.4)');
}

function beastRam(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 13 : 0;
  paperLeg(ctx, -52, -112, -60 - stride * 0.4, 0, 29, 13, C.deep);
  paperLeg(ctx, 56, -112, 66 + stride * 0.4, 0, 29, 13, C.deep);
  facet(ctx, [[-104, -186], [-44, -226], [58, -220], [98, -182], [88, -118], [24, -100], [-70, -106], [-102, -144]], C.base);
  facet(ctx, [[-44, -226], [58, -220], [72, -158], [-16, -148]], C.mid);
  facet(ctx, [[-70, -106], [24, -100], [12, -128], [-56, -130]], C.light);
  facet(ctx, [[-104, -186], [-84, -192], [-78, -146], [-100, -140]], C.dark);
  paperLeg(ctx, -46, -106, -38 + stride, 0, 32, 14, C.dark);
  paperLeg(ctx, 50, -106, 42 - stride, 0, 32, 14, C.dark);
  // Head with the great curled horns; the bell facet hangs at the neck.
  const hx = 90 + P.ext * 42;
  const hy = -188 + P.ext * 16 + (P.guard ? 8 : 0);
  facet(ctx, [[hx - 56, hy - 34], [hx + 10, hy - 44], [hx + 38, hy - 16], [hx + 26, hy + 30], [hx - 30, hy + 38], [hx - 58, hy + 6]], C.base);
  facet(ctx, [[hx - 56, hy - 34], [hx + 10, hy - 44], [hx + 2, hy - 2], [hx - 38, hy + 4]], C.light);
  // The curls: two spirals of facets, cream-tipped.
  facet(ctx, [[hx - 40, hy - 30], [hx - 72, hy - 52], [hx - 62, hy - 16], [hx - 40, hy - 6]], C.dark);
  facet(ctx, [[hx - 62, hy - 16], [hx - 72, hy - 52], [hx - 44, hy - 58], [hx - 38, hy - 30]], C.mid);
  facet(ctx, [[hx + 16, hy - 36], [hx + 44, hy - 62], [hx + 52, hy - 28], [hx + 30, hy - 12]], C.dark);
  facet(ctx, [[hx + 44, hy - 62], [hx + 52, hy - 28], [hx + 34, hy - 34]], C.cream);
  facet(ctx, [[hx + 22, hy + 6], [hx + 34, hy + 8], [hx + 32, hy + 17], [hx + 21, hy + 15]], '#14101d');
  facet(ctx, [[hx - 48, hy + 30], [hx - 28, hy + 26], [hx - 24, hy + 44], [hx - 44, hy + 48]], C.accent);
  if (P.guard) facet(ctx, [[114, -228], [144, -186], [142, -90], [112, -66]], 'rgba(139,201,255,0.4)');
}

function beastMoth(ctx, C, P, t) {
  const flutter = Math.sin(t / 130) * 5;
  // The two great wings behind everything, breathing with the timer.
  facet(ctx, [[-24, -190], [-128, -268 - flutter], [-164, -176], [-104, -110], [-30, -128]], C.dark);
  facet(ctx, [[-128, -268 - flutter], [-164, -176], [-118, -196], [-84, -238]], C.mid);
  facet(ctx, [[-18, -196], [66, -262 + flutter], [118, -186], [70, -116], [-6, -130]], C.mid);
  facet(ctx, [[66, -262 + flutter], [118, -186], [76, -192], [36, -226]], C.light);
  // Small legs, upright soft body.
  paperLeg(ctx, -16, -84, -26, 0, 17, 8, C.deep);
  paperLeg(ctx, 14, -84, 24, 0, 17, 8, C.deep);
  paperLeg(ctx, -8, -80, -14, 0, 19, 9, C.dark);
  paperLeg(ctx, 20, -80, 14, 0, 19, 9, C.dark);
  facet(ctx, [[-40, -96], [-38, -196], [-6, -224], [30, -206], [42, -120], [20, -84], [-22, -84]], C.base);
  facet(ctx, [[-6, -224], [30, -206], [34, -146], [-10, -146]], C.light);
  facet(ctx, [[-22, -84], [20, -84], [14, -116], [-16, -116]], C.cream);
  // Head: big-eyed, antennae sweeping back, the needle forward.
  const hx = 26 + P.ext * 40;
  const hy = -238 + P.ext * 12;
  facet(ctx, [[hx - 26, hy - 14], [hx + 12, hy - 20], [hx + 26, hy - 2], [hx + 12, hy + 20], [hx - 18, hy + 18], [hx - 28, hy + 2]], C.base);
  facet(ctx, [[hx - 4, hy - 6], [hx + 12, hy - 5], [hx + 11, hy + 7], [hx - 5, hy + 6]], '#14101d');
  facet(ctx, [[hx - 14, hy - 16], [hx - 44, hy - 52], [hx - 30, hy - 14]], C.dark);
  facet(ctx, [[hx + 10, hy - 19], [hx + 28, hy - 56], [hx + 24, hy - 16]], C.dark);
  facet(ctx, [[hx + 16, hy + 6], [hx + 62 + P.ext * 26, hy + 12], [hx + 15, hy + 13]], '#d8d8e0');
  if (P.guard) facet(ctx, [[52, -240], [80, -198], [78, -118], [50, -96]], 'rgba(139,201,255,0.4)');
}

function beastBoar(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 13 : 0;
  paperLeg(ctx, -50, -104, -58 - stride * 0.4, 0, 27, 12, C.deep);
  paperLeg(ctx, 50, -104, 60 + stride * 0.4, 0, 27, 12, C.deep);
  facet(ctx, [[-100, -176], [-40, -214], [56, -208], [94, -168], [84, -108], [20, -92], [-68, -98], [-98, -134]], C.base);
  facet(ctx, [[-40, -214], [56, -208], [68, -148], [-14, -140]], C.mid);
  facet(ctx, [[-68, -98], [20, -92], [10, -118], [-54, -120]], C.light);
  // The bristle ridge along the back.
  facet(ctx, [[-58, -208], [-30, -238], [-16, -206]], C.dark);
  facet(ctx, [[-16, -212], [8, -244], [20, -204]], C.dark);
  facet(ctx, [[22, -206], [44, -232], [52, -198]], C.dark);
  paperLeg(ctx, -44, -98, -36 + stride, 0, 30, 13, C.dark);
  paperLeg(ctx, 44, -98, 36 - stride, 0, 30, 13, C.dark);
  // Head: low wedge, snout plate, two tusks up.
  const hx = 88 + P.ext * 42;
  const hy = -168 + P.ext * 14 + (P.guard ? 6 : 0);
  facet(ctx, [[hx - 54, hy - 36], [hx + 12, hy - 40], [hx + 42, hy - 14], [hx + 40, hy + 24], [hx - 26, hy + 34], [hx - 56, hy + 2]], C.mid);
  facet(ctx, [[hx - 54, hy - 36], [hx + 12, hy - 40], [hx + 2, hy - 2], [hx - 38, hy + 2]], C.light);
  facet(ctx, [[hx + 26, hy + 2], [hx + 46, hy + 4], [hx + 44, hy + 24], [hx + 24, hy + 22]], C.dark);
  facet(ctx, [[hx + 24, hy + 20], [hx + 18, hy - 6], [hx + 30, hy - 2], [hx + 34, hy + 18]], C.cream);
  facet(ctx, [[hx + 18, hy - 2], [hx + 29, hy - 1], [hx + 28, hy + 7], [hx + 17, hy + 6]], '#14101d');
  facet(ctx, [[hx - 20, hy - 38], [hx - 6, hy - 62], [hx + 2, hy - 36]], C.dark);
  if (P.guard) facet(ctx, [[110, -208], [140, -166], [138, -82], [108, -58]], 'rgba(139,201,255,0.4)');
}

function beastOwl(ctx, C, P, t) {
  const sway = Math.sin(t / 340) * 3;
  // Feet and the round upright body — the night fisher stands tall.
  paperLeg(ctx, -18, -70, -28, 0, 18, 9, C.deep);
  paperLeg(ctx, 16, -70, 26, 0, 18, 9, C.deep);
  paperLeg(ctx, -10, -66, -16, 0, 20, 10, C.dark);
  paperLeg(ctx, 22, -66, 16, 0, 20, 10, C.dark);
  facet(ctx, [[-58, -80], [-62, -176], [-30, -224], [28, -228], [58, -180], [54, -84], [16, -58], [-32, -60]], C.base);
  facet(ctx, [[-30, -224], [28, -228], [40, -150], [-24, -148]], C.mid);
  facet(ctx, [[-24, -148], [40, -150], [30, -92], [-20, -94]], C.cream);
  facet(ctx, [[-16, -132], [8, -134], [12, -104], [-12, -102]], C.light);
  // Wing facets at the sides; the near wing sweeps for the strike.
  facet(ctx, [[-58, -176], [-88, -140], [-76, -66], [-46, -84]], C.dark);
  const wx = 52 + P.ext * 58;
  facet(ctx, [[50, -180], [wx + 26, -138 - P.ext * 22], [wx + 6, -64], [42, -88]], C.dark);
  facet(ctx, [[50, -180], [wx + 26, -138 - P.ext * 22], [56, -120], [44, -140]], C.mid);
  // Head: one disc with the two great eyes and ear tufts; a lantern dot.
  const hx = sway + P.ext * 20;
  const hy = -252 + P.ext * 8;
  facet(ctx, [[hx - 40, hy - 26], [hx - 30, hy - 52], [hx + 28, hy - 54], [hx + 40, hy - 28], [hx + 30, hy + 16], [hx - 28, hy + 18]], C.base);
  facet(ctx, [[hx - 38, hy - 30], [hx - 52, hy - 66], [hx - 24, hy - 48]], C.dark);
  facet(ctx, [[hx + 36, hy - 32], [hx + 50, hy - 68], [hx + 24, hy - 48]], C.dark);
  facet(ctx, [[hx - 24, hy - 20], [hx - 2, hy - 24], [hx + 2, hy + 2], [hx - 20, hy + 4]], C.cream);
  facet(ctx, [[hx + 6, hy - 24], [hx + 26, hy - 22], [hx + 24, hy + 2], [hx + 4, hy + 2]], C.cream);
  facet(ctx, [[hx - 16, hy - 14], [hx - 7, hy - 13], [hx - 8, hy - 4], [hx - 15, hy - 5]], '#14101d');
  facet(ctx, [[hx + 12, hy - 14], [hx + 21, hy - 13], [hx + 20, hy - 4], [hx + 11, hy - 5]], '#14101d');
  facet(ctx, [[hx - 4, hy + 2], [hx + 5, hy + 2], [hx + 1, hy + 12]], C.accent);
  ctx.fillStyle = C.accent;
  ctx.beginPath(); ctx.arc(hx - 30, hy - 44, 4.5, 0, Math.PI * 2); ctx.fill();
  if (P.guard) facet(ctx, [[64, -238], [92, -196], [90, -116], [62, -94]], 'rgba(139,201,255,0.4)');
}

const BEASTS = {
  bull: beastBull, crane: beastCrane, rhino: beastRhino, fox: beastFox,
  heron: beastHeron, hare: beastHare, tortoise: beastTortoise, dragon: beastDragon,
  ram: beastRam, moth: beastMoth, boar: beastBoar, owl: beastOwl,
};

/** The folded-flat pose of a KO'd beast: a crumpled sheet on the deck. */
function drawFoldedFlat(ctx, C) {
  facet(ctx, [[-120, -6], [-70, -26], [30, -30], [118, -10], [104, 0], [-104, 0]], C.dark);
  facet(ctx, [[-70, -26], [30, -30], [62, -12], [-40, -8]], C.base);
  facet(ctx, [[62, -26], [92, -22], [104, -4], [70, -2]], C.mid);
  facet(ctx, [[-104, -14], [-84, -12], [-88, -2], [-102, -2]], C.accent);
}

/**
 * Draw one fighter as its origami beast. `f` is a fighter state (or a
 * stand-in with def/body/state/facing), `t` the draw clock, `scale`
 * the paper scale (1.3 in a fight, larger on the result card).
 */
export function drawOrigamiFighter(ctx, f, t, scale = 1.3) {
  const def = f.def;
  const b = f.body;
  const C = paperShades(def);
  const P = poseOf(f);
  const draw = BEASTS[def.beast] ?? BEASTS.bull;

  ctx.save();
  ctx.translate(b.x, b.y);
  if (P.ko) {
    drawFoldedFlat(ctx, C);
    ctx.restore();
    return;
  }
  // Ground shadow, sized by height above the deck.
  const groundY = b.groundY ?? FIELD.groundY;
  const heightFrac = clamp(1 - (groundY - b.y) / 500, 0.35, 1);
  ctx.fillStyle = 'rgba(10,6,10,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, groundY - b.y + 6, 120 * heightFrac + 20, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = f.state === 'idle' ? Math.sin(t / 300 + b.x) * 3 : 0;
  ctx.translate(0, bob);
  ctx.scale(f.facing * scale, scale);
  // Paper pitch: launched beasts tumble, divers pitch, the rest lean by state.
  if (P.hit && !b.onGround) {
    ctx.rotate(clamp((groundY - b.y) * 0.004, 0.15, 1.9));
  } else if (P.move && P.move.dive) {
    ctx.rotate(0.5);
  } else {
    ctx.rotate(P.hit ? -0.16 : P.move ? 0.09 : P.guard ? -0.04 : 0);
  }
  ctx.translate(0, -2);
  draw(ctx, C, P, t);
  // The counter ward: a teal paper arc held in front of the body.
  if (P.ward) {
    ctx.strokeStyle = 'rgba(63,193,201,0.9)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(96, -160, 74, -1.25, 1.25); ctx.stroke();
  }
  // Super aura: a charged glow behind the beast while the super runs.
  if (P.move && P.move.super) {
    const glow = ctx.createRadialGradient(0, -150, 10, 0, -150, 210);
    glow.addColorStop(0, 'rgba(255,223,107,0.45)');
    glow.addColorStop(1, 'rgba(255,223,107,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -150, 210, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/**
 * A big starburst hit spark at (x, y): cream and red spikes around a
 * white core — the graphic-novel crack of a landed blow, sized by the
 * force that made it.
 */
export function drawHitSpark(ctx, x, y, forceN) {
  const s = clamp(0.7 + forceN / 380, 0.8, 2.1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const spikes = 9;
  for (let layer = 0; layer < 2; layer += 1) {
    ctx.fillStyle = layer === 0 ? '#e5534b' : '#f5efe0';
    const R = layer === 0 ? 64 : 44;
    const r = layer === 0 ? 20 : 15;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i += 1) {
      const rad = i % 2 === 0 ? R : r;
      const a = (i * Math.PI) / spikes + layer * 0.2;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/**
 * The portrait for HUD chips and grid cells: the beast's head end,
 * drawn by clipping the full figure to its front-top quarter — the
 * same art, small. (Draws the whole beast scaled into a head box.)
 */
export function drawOrigamiPortrait(ctx, def, cx, cy, s) {
  const fake = {
    def,
    body: { x: cx, y: cy + 118 * s, onGround: true, groundY: cy + 118 * s },
    state: 'idle', facing: 1, attack: null,
  };
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - 60 * s, cy - 60 * s, 120 * s, 120 * s);
  ctx.clip();
  drawOrigamiFighter(ctx, fake, 0, s * 0.62);
  ctx.restore();
}
