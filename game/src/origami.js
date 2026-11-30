// BRINK v5 — the origami menagerie: every fighter drawn as a big
// folded-paper beast. The models are built the way folded paper
// reads: every body part is a small fan of flat-shaded facets — a
// lit top plane, a front plane, a shadow side, a cream belly or jaw
// — split along crease lines, with two-tone gold on the horns and
// spikes. One light, from the upper left, shades every beast: top
// planes mix toward cream, undersides toward the deep fold. No image
// assets, all geometry. Each beast is posed from the same state
// machine the engine runs: a strike lunges the head and the striking
// limb, a block raises a paper fan, a counter holds a ward, a
// launched beast tumbles, a KO'd beast lies folded flat. Drawn in
// facing-right figure space (feet at y=0, forward = +x) and mirrored
// by the canvas transform, so one art set serves both sides.

import { FIELD, clamp } from './config.js';

/** Parse a #rrggbb or rgb(r,g,b) colour into [r, g, b]. */
function rgbOf(col) {
  if (col.startsWith('#')) return [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16));
  const m = col.match(/\d+(\.\d+)?/g);
  return [Number(m[0]), Number(m[1]), Number(m[2])];
}

/** Mix one colour toward another by t (0..1). */
function mix(col, other, t) {
  const a = rgbOf(col);
  const b = rgbOf(other);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const GOLD = '#eec25a';
const GOLD_DK = '#bd7f1c';

/**
 * The paper shades of one fighter, lit from the upper left: `hi` is
 * the top plane (the hue pulled most of the way to cream), then
 * light, base, mid, dark and the deep fold, plus the constant paper
 * colours — cream sheet, and gold in two tones for horns and spikes.
 */
export function paperShades(def) {
  return {
    hi: mix(def.color, '#f7ead0', 0.64),
    base: def.color,
    dark: def.dark,
    deep: mix(def.dark, '#0a0612', 0.35),
    light: mix(def.color, '#f5efe0', 0.40),
    mid: mix(def.color, def.dark, 0.45),
    accent: def.accent,
    cream: '#f7ead0',
    gold: GOLD,
    goldDk: GOLD_DK,
    ink: '#14101d',
  };
}

/** Fill one facet flat and stroke its crease — a seam a shade darker than the sheet. */
function facetFlat(ctx, pts, fill, alpha) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(30,18,8,${alpha})`;
  ctx.lineWidth = 1.1;
  ctx.stroke();
}

/** A deterministic hash of a point — the same sheet crumples the same way every frame. */
function hashPt(x, y) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** Polygon area by the shoelace formula, in figure units squared. */
function polyArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}

/** The one light, from the upper left, as a direction in figure space. */
const LIGHT_DIR = [-0.5, -0.866];

/**
 * Fill one facet. A small facet stays one flat plane; a LARGE sheet
 * is fanned around its centroid into sub-planes, each taking the
 * light by where it sits — upper-left planes lift toward cream,
 * lower-right planes sink toward the deep fold — with a hashed
 * crease jitter on top. That fan is what makes a big sheet read as
 * folded paper rather than a flat polygon: the champions' beasts
 * are built of many small planes, never a few big ones.
 */
function facet(ctx, pts, fill) {
  if (pts.length < 3 || typeof fill !== 'string' || fill.startsWith('rgba') || polyArea(pts) < 1400) {
    facetFlat(ctx, pts, fill, 0.20);
    return;
  }
  let cx = 0;
  let cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  cx /= pts.length;
  cy /= pts.length;
  let maxD = 1;
  for (const [x, y] of pts) {
    maxD = Math.max(maxD, Math.abs((x - cx) * LIGHT_DIR[0] + (y - cy) * LIGHT_DIR[1]));
  }
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const tx = (a[0] + b[0] + cx) / 3;
    const ty = (a[1] + b[1] + cy) / 3;
    const d = ((tx - cx) * LIGHT_DIR[0] + (ty - cy) * LIGHT_DIR[1]) / maxD;
    const jitter = (hashPt(Math.round(tx * 3), Math.round(ty * 3)) - 0.5) * 0.09;
    const t = d * 0.18 + jitter;
    const sub = t >= 0
      ? mix(fill, '#f7ead0', Math.min(0.38, t))
      : mix(fill, '#0a0612', Math.min(0.38, -t));
    facetFlat(ctx, [a, b, [cx, cy]], sub, 0.13);
  }
  // The sheet's own outline, restated over the fan's rim.
  ctx.strokeStyle = 'rgba(30,18,8,0.24)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.stroke();
}

/**
 * A folded leg: thigh, shin and foot, each split into a lit front
 * face and a shadow side, the toe capped in cream — five facets
 * where a flat leg had one. `front` shades the faces that catch the
 * light, `side` the silhouette behind them.
 */
function foldLeg(ctx, hipX, hipY, footX, footY, w, front, side, C) {
  const kx = (hipX + footX) / 2 + 9;
  const ky = (hipY + footY) / 2;
  const ax = footX - 3;
  const ay = footY - 26;
  // The shadow silhouette of the whole leg.
  facet(ctx, [
    [hipX - w / 2, hipY], [hipX + w / 2, hipY], [kx + w * 0.34, ky],
    [ax + w * 0.30, ay], [footX + w * 0.62, footY], [footX - w * 0.52, footY],
    [ax - w * 0.30, ay], [kx - w * 0.34, ky],
  ], side);
  // The lit faces: thigh, then the shin in two planes with a crease
  // between them, stepping down the light toward the ankle.
  facet(ctx, [[hipX - w / 2, hipY], [hipX + w * 0.14, hipY], [kx + w * 0.02, ky], [kx - w * 0.34, ky]], front);
  const mx1 = kx - w * 0.34 + (ax - w * 0.30 - (kx - w * 0.34)) * 0.52;
  const mx2 = kx + w * 0.02 + (ax - (kx + w * 0.02)) * 0.52;
  const my = ky + (ay - ky) * 0.52;
  facet(ctx, [[kx - w * 0.34, ky], [kx + w * 0.02, ky], [mx2, my], [mx1, my]], mix(front, side, 0.30));
  facet(ctx, [[mx1, my], [mx2, my], [ax, ay], [ax - w * 0.30, ay]], mix(front, side, 0.50));
  // The cuff: a pale folded band above the foot, the sheet's edge
  // turned outward — the champions' legs all wear one.
  facet(ctx, [[ax - w * 0.30, ay], [ax + w * 0.30, ay], [footX + w * 0.58, footY - 9], [footX + w * 0.02, footY - 9]], mix(front, '#f5efe0', 0.42));
  facet(ctx, [[footX + w * 0.02, footY - 9], [footX + w * 0.58, footY - 9], [footX + w * 0.62, footY], [footX + w * 0.10, footY]], front);
  // The cream toe cap.
  facet(ctx, [[footX + w * 0.10, footY], [footX + w * 0.62, footY], [footX + w * 0.44, footY - 8]], C.cream);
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

/** A two-tone gold horn: lit face in gold, the underside in ochre. */
function goldHorn(ctx, bx, by, tx, ty, w, C) {
  facet(ctx, [[bx - w, by], [tx, ty], [bx + w * 0.35, by + w * 0.45]], C.gold);
  facet(ctx, [[bx - w, by], [bx + w * 0.35, by + w * 0.45], [bx - w * 0.25, by + w * 0.85]], C.goldDk);
}

/** The block fan: three paper facets held up before the body. */
function guardFan(ctx, x, yTop, yBot) {
  facet(ctx, [[x, yTop], [x + 36, yTop + 30], [x + 32, yBot - 26], [x, yBot]], 'rgba(168,205,255,0.40)');
  facet(ctx, [[x + 2, yTop + 44], [x + 33, yTop + 72], [x + 30, yBot - 62], [x + 2, yBot - 44]], 'rgba(233,242,255,0.30)');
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
  foldLeg(ctx, -52, -118, -58 - stride * 0.4, 0, 30, C.deep, C.deep, C);
  foldLeg(ctx, 62, -118, 74 + stride * 0.4, 0, 30, C.deep, C.deep, C);
  facet(ctx, [[-108, -196], [-140, -148], [-130, -94], [-104, -140]], C.dark);
  facet(ctx, [[-130, -94], [-138, -68], [-120, -76]], C.gold);
  // The barrel, faceted around a spine ridge: rump, lit top, front,
  // belly — the cream sheet underneath, as a folded bull carries it.
  facet(ctx, [[-112, -196], [-40, -240], [-30, -182], [-44, -126], [-72, -108], [-110, -148]], C.mid);
  facet(ctx, [[-40, -240], [66, -234], [104, -196], [20, -178], [-30, -182]], C.hi);
  facet(ctx, [[-30, -182], [20, -178], [104, -196], [98, -128], [30, -140]], C.light);
  facet(ctx, [[-44, -126], [-30, -182], [30, -140], [30, -104], [-8, -120]], C.base);
  facet(ctx, [[-72, -108], [30, -104], [8, -122], [-44, -126]], C.cream);
  facet(ctx, [[20, -178], [54, -158], [30, -140]], C.dark);
  // Near legs.
  foldLeg(ctx, -46, -112, -40 + stride, 0, 34, C.base, C.dark, C);
  foldLeg(ctx, 56, -112, 48 - stride, 0, 34, C.base, C.dark, C);
  // The neck wedge into the head.
  facet(ctx, [[84, -190], [112, -162], [98, -126], [68, -148]], C.mid);
  // Head: skull, face, muzzle, cream jaw; the horns are the read.
  const hx = 96 + P.ext * 46;
  const hy = -196 + P.ext * 18 + (P.guard ? 8 : 0);
  facet(ctx, [[hx - 64, hy - 40], [hx + 6, hy - 54], [hx + 30, hy - 30], [hx - 16, hy - 14], [hx - 52, hy - 12]], C.hi);
  facet(ctx, [[hx - 52, hy - 12], [hx - 16, hy - 14], [hx + 30, hy - 30], [hx + 42, hy - 14], [hx + 28, hy + 18], [hx - 22, hy + 22]], C.base);
  facet(ctx, [[hx + 14, hy - 4], [hx + 42, hy - 14], [hx + 36, hy + 28], [hx + 2, hy + 30]], C.mid);
  facet(ctx, [[hx - 22, hy + 22], [hx + 28, hy + 18], [hx + 36, hy + 28], [hx - 28, hy + 46], [hx - 58, hy + 14]], C.light);
  facet(ctx, [[hx + 36, hy + 28], [hx + 46, hy + 6], [hx + 42, hy - 14]], C.dark);
  goldHorn(ctx, hx - 46, hy - 34, hx - 90, hy - 72, 15, C);
  goldHorn(ctx, hx + 24, hy - 40, hx + 58, hy - 80, 14, C);
  facet(ctx, [[hx - 64, hy - 28], [hx - 86, hy - 40], [hx - 70, hy - 8]], C.goldDk);
  facet(ctx, [[hx + 22, hy + 6], [hx + 34, hy + 8], [hx + 32, hy + 17], [hx + 21, hy + 15]], C.ink);
  if (P.guard) guardFan(ctx, 122, -240, -66);
}

function beastCrane(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 13 : 0;
  // Long stilt legs.
  foldLeg(ctx, -16, -128, -30 - stride * 0.4, 0, 15, C.deep, C.deep, C);
  foldLeg(ctx, 8, -128, 22 + stride * 0.4, 0, 15, C.deep, C.deep, C);
  foldLeg(ctx, -8, -124, -14 + stride, 0, 17, C.base, C.dark, C);
  foldLeg(ctx, 16, -124, 8 - stride, 0, 17, C.base, C.dark, C);
  // Body: a slim teardrop with a great folded wing of three sheets.
  facet(ctx, [[-78, -196], [-30, -238], [44, -230], [76, -186], [44, -140], [-40, -142]], C.base);
  facet(ctx, [[-30, -238], [44, -230], [30, -178], [-38, -184]], C.hi);
  facet(ctx, [[-40, -142], [44, -140], [30, -160], [-24, -162]], C.cream);
  facet(ctx, [[-64, -206], [6, -226], [42, -190], [8, -152], [-50, -166]], C.dark);
  facet(ctx, [[-58, -200], [0, -216], [30, -188], [2, -164], [-44, -176]], C.mid);
  facet(ctx, [[-78, -196], [-110, -240], [-86, -158], [-52, -168]], C.mid);
  facet(ctx, [[-110, -240], [-86, -158], [-96, -196]], C.deep);
  // Neck: a long folded S up to the head; the beak is the strike.
  const hx = 74 + P.ext * 52;
  const hy = -262 + P.ext * 26;
  facet(ctx, [[34, -226], [58, -218], [hx - 18, hy + 22], [hx - 34, hy + 30], [44, -186]], C.base);
  facet(ctx, [[40, -222], [56, -212], [hx - 22, hy + 24], [hx - 32, hy + 28]], C.light);
  facet(ctx, [[hx - 36, hy + 4], [hx + 6, hy - 12], [hx + 26, hy + 2], [hx + 14, hy + 26], [hx - 22, hy + 28]], C.hi);
  facet(ctx, [[hx - 22, hy + 28], [hx + 14, hy + 26], [hx + 8, hy + 12], [hx - 14, hy + 12]], C.light);
  facet(ctx, [[hx + 14, hy + 6], [hx + 74 + P.ext * 30, hy + 16], [hx + 12, hy + 20]], C.accent);
  facet(ctx, [[hx + 14, hy + 6], [hx + 74 + P.ext * 30, hy + 16], [hx + 30, hy + 4]], C.goldDk);
  // Crest ribbons streaming back.
  facet(ctx, [[hx - 28, hy - 2], [hx - 66, hy - 20], [hx - 58, hy + 8], [hx - 30, hy + 10]], C.accent);
  facet(ctx, [[hx - 30, hy + 10], [hx - 58, hy + 8], [hx - 50, hy + 22], [hx - 28, hy + 18]], C.goldDk);
  facet(ctx, [[hx + 2, hy - 8], [hx + 8, hy - 8], [hx + 7, hy + 1], [hx + 1, hy + 1]], C.ink);
  if (P.guard) guardFan(ctx, 70, -252, -94);
}

function beastRhino(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 12 : 0;
  foldLeg(ctx, -58, -110, -66 - stride * 0.4, 0, 34, C.deep, C.deep, C);
  foldLeg(ctx, 58, -110, 70 + stride * 0.4, 0, 34, C.deep, C.deep, C);
  // Armoured barrel: overlapping plate facets around a lit top plate.
  facet(ctx, [[-116, -190], [-52, -232], [58, -228], [102, -186], [92, -116], [16, -96], [-84, -104], [-114, -146]], C.base);
  // The top plate in two sheets along a spine crease.
  facet(ctx, [[-52, -232], [-20, -234], [-16, -174], [-28, -176]], C.hi);
  facet(ctx, [[-20, -234], [12, -240], [58, -228], [30, -172], [-16, -174]], mix(C.hi, '#f7ead0', 0.08));
  facet(ctx, [[-52, -232], [-28, -176], [-66, -168], [-104, -186]], C.mid);
  // A gilt plate folded over the rear slope — armour dressing.
  facet(ctx, [[-88, -196], [-58, -206], [-48, -176], [-76, -168]], mix(C.gold, C.base, 0.25));
  facet(ctx, [[30, -172], [58, -228], [88, -180], [58, -140]], C.light);
  // The flank in two panels along a vertical crease, and over the
  // shoulder a plate tinted toward gold.
  facet(ctx, [[-28, -176], [-2, -174], [0, -122], [-40, -126]], C.base);
  facet(ctx, [[-2, -174], [30, -172], [58, -140], [16, -118], [0, -122]], mix(C.base, C.light, 0.35));
  facet(ctx, [[28, -176], [62, -186], [88, -180], [58, -140], [36, -150]], mix(C.light, C.gold, 0.18));
  facet(ctx, [[-70, -150], [-48, -146], [-62, -128]], C.dark);
  facet(ctx, [[20, -150], [42, -142], [28, -126]], C.dark);
  // The belly in two cream plates.
  facet(ctx, [[-84, -104], [-30, -100], [-28, -120], [-40, -126]], C.cream);
  facet(ctx, [[-30, -100], [16, -96], [16, -118], [-28, -120]], mix(C.cream, C.base, 0.12));
  facet(ctx, [[-116, -190], [-92, -196], [-84, -148], [-108, -138]], C.dark);
  facet(ctx, [[58, -140], [88, -180], [102, -186], [92, -116], [64, -118]], C.dark);
  foldLeg(ctx, -50, -104, -42 + stride, 0, 38, C.base, C.dark, C);
  foldLeg(ctx, 52, -104, 44 - stride, 0, 38, C.base, C.dark, C);
  // Head: a wedge with one great horn; it drops as the strike lands,
  // and drops further behind a held guard — the wall ducks its crown.
  const hx = 92 + P.ext * 40;
  const hy = -182 + P.ext * 24 + (P.guard ? 14 : 0);
  facet(ctx, [[hx - 58, hy - 44], [hx + 16, hy - 40], [hx + 4, hy - 4], [hx - 42, hy + 2]], C.hi);
  facet(ctx, [[hx - 58, hy - 44], [hx - 42, hy + 2], [hx - 60, hy + 2]], C.mid);
  facet(ctx, [[hx - 42, hy + 2], [hx + 4, hy - 4], [hx + 44, hy - 8], [hx + 28, hy + 34], [hx - 34, hy + 40]], C.base);
  facet(ctx, [[hx + 4, hy - 4], [hx + 44, hy - 8], [hx + 36, hy + 10], [hx + 8, hy + 8]], mix(C.base, C.mid, 0.5));
  facet(ctx, [[hx + 28, hy + 34], [hx + 44, hy - 8], [hx + 46, hy + 18], [hx + 38, hy + 36]], C.dark);
  facet(ctx, [[hx - 34, hy + 40], [hx + 28, hy + 34], [hx + 20, hy + 46], [hx - 30, hy + 48]], C.light);
  goldHorn(ctx, hx + 20, hy - 32, hx + 54, hy - 88, 13, C);
  goldHorn(ctx, hx - 6, hy - 28, hx + 12, hy - 64, 9, C);
  facet(ctx, [[hx - 52, hy - 36], [hx - 68, hy - 52], [hx - 44, hy - 46]], C.goldDk);
  facet(ctx, [[hx + 26, hy + 2], [hx + 38, hy + 4], [hx + 36, hy + 13], [hx + 25, hy + 11]], C.ink);
  if (P.guard) guardFan(ctx, 120, -228, -62);
}

function beastFox(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 17 : 0;
  foldLeg(ctx, -48, -104, -56 - stride * 0.4, 0, 20, C.deep, C.deep, C);
  foldLeg(ctx, 52, -104, 62 + stride * 0.4, 0, 20, C.deep, C.deep, C);
  // The great tail first — it is half the silhouette.
  facet(ctx, [[-84, -168], [-150, -196], [-168, -138], [-128, -92], [-84, -118]], C.dark);
  facet(ctx, [[-84, -168], [-150, -196], [-138, -150], [-96, -140]], C.mid);
  facet(ctx, [[-150, -196], [-168, -138], [-146, -150], [-128, -176]], C.cream);
  facet(ctx, [[-128, -92], [-146, -108], [-128, -122], [-104, -112]], C.cream);
  // Sleek body, faceted along the spine.
  facet(ctx, [[-88, -172], [-34, -200], [52, -194], [86, -158], [58, -112], [-44, -106], [-86, -134]], C.base);
  facet(ctx, [[-34, -200], [52, -194], [66, -158], [-4, -148]], C.hi);
  facet(ctx, [[-88, -172], [-34, -200], [-4, -148], [-52, -146]], C.light);
  facet(ctx, [[-44, -106], [58, -112], [44, -134], [-30, -132]], C.mid);
  facet(ctx, [[-30, -132], [44, -134], [20, -120], [-16, -118]], C.cream);
  foldLeg(ctx, -42, -100, -34 + stride, 0, 22, C.base, C.dark, C);
  foldLeg(ctx, 46, -100, 38 - stride, 0, 22, C.base, C.dark, C);
  // Head: a sharp wedge with two tall ears; the muzzle is the strike.
  const hx = 82 + P.ext * 48;
  const hy = -186 + P.ext * 14;
  facet(ctx, [[hx - 44, hy - 26], [hx + 10, hy - 34], [hx + 52, hy - 6], [hx + 30, hy + 22], [hx - 26, hy + 26], [hx - 46, hy + 4]], C.base);
  facet(ctx, [[hx - 44, hy - 26], [hx + 10, hy - 34], [hx + 6, hy - 8], [hx - 28, hy - 6]], C.hi);
  facet(ctx, [[hx - 30, hy - 30], [hx - 40, hy - 74], [hx - 12, hy - 44]], C.dark);
  facet(ctx, [[hx - 24, hy - 34], [hx - 30, hy - 62], [hx - 16, hy - 42]], C.light);
  facet(ctx, [[hx + 2, hy - 34], [hx + 12, hy - 76], [hx + 24, hy - 36]], C.dark);
  facet(ctx, [[hx + 8, hy - 36], [hx + 13, hy - 62], [hx + 19, hy - 38]], C.light);
  facet(ctx, [[hx + 30, hy + 22], [hx - 26, hy + 26], [hx - 10, hy + 2], [hx + 20, hy - 2]], C.cream);
  facet(ctx, [[hx + 42, hy + 2], [hx + 52, hy - 6], [hx + 44, hy + 12]], C.dark);
  facet(ctx, [[hx + 22, hy - 4], [hx + 33, hy - 3], [hx + 32, hy + 5], [hx + 21, hy + 4]], C.ink);
  if (P.guard) guardFan(ctx, 108, -218, -68);
}

function beastHeron(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 12 : 0;
  foldLeg(ctx, -14, -136, -26 - stride * 0.4, 0, 16, C.deep, C.deep, C);
  foldLeg(ctx, 12, -136, 24 + stride * 0.4, 0, 16, C.deep, C.deep, C);
  foldLeg(ctx, -6, -132, -10 + stride, 0, 18, C.base, C.dark, C);
  foldLeg(ctx, 20, -132, 12 - stride, 0, 18, C.base, C.dark, C);
  // Body held high, the wing folded in three sheets along the back.
  facet(ctx, [[-80, -208], [-28, -248], [48, -240], [80, -196], [46, -148], [-44, -150]], C.base);
  facet(ctx, [[-28, -248], [48, -240], [34, -186], [-40, -192]], C.hi);
  facet(ctx, [[-44, -150], [46, -148], [30, -168], [-30, -170]], C.cream);
  facet(ctx, [[-64, -214], [4, -232], [42, -196], [4, -158], [-50, -172]], C.dark);
  facet(ctx, [[-56, -208], [0, -220], [32, -194], [2, -168], [-42, -180]], C.mid);
  facet(ctx, [[-42, -180], [2, -168], [-6, -156], [-36, -160]], C.light);
  // The S-neck and the ferryman's beak — the longest reach on the bridge.
  const hx = 82 + P.ext * 56;
  const hy = -282 + P.ext * 30;
  facet(ctx, [[36, -238], [60, -228], [hx - 26, hy + 30], [hx - 44, hy + 34], [40, -196]], C.base);
  facet(ctx, [[54, -232], [72, -240], [hx - 30, hy + 28], [hx - 40, hy + 32]], C.light);
  facet(ctx, [[hx - 38, hy + 6], [hx + 4, hy - 10], [hx + 24, hy + 4], [hx + 10, hy + 28], [hx - 26, hy + 28]], C.hi);
  facet(ctx, [[hx - 26, hy + 28], [hx + 10, hy + 28], [hx + 2, hy + 12], [hx - 16, hy + 12]], C.mid);
  facet(ctx, [[hx + 12, hy + 8], [hx + 96 + P.ext * 34, hy + 20], [hx + 10, hy + 22]], C.accent);
  facet(ctx, [[hx - 2, hy - 4], [hx + 8, hy - 3], [hx + 7, hy + 5], [hx - 3, hy + 4]], C.ink);
  if (P.guard) guardFan(ctx, 76, -264, -106);
}

function beastHare(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 15 : 0;
  // Long hind legs, folded small front legs.
  foldLeg(ctx, -34, -96, -66 - stride * 0.4, 0, 26, C.mid, C.deep, C);
  foldLeg(ctx, -26, -92, -52 + stride, 0, 30, C.base, C.dark, C);
  paperLimb(ctx, 34, -150, 52, -96, 15, C.dark);
  paperLimb(ctx, 38, -146, 56, -100, 9, C.mid);
  // Upright body, leaning into the run.
  facet(ctx, [[-56, -120], [-52, -196], [-6, -228], [44, -206], [58, -140], [24, -96], [-30, -94]], C.base);
  facet(ctx, [[-6, -228], [44, -206], [48, -156], [-8, -152]], C.hi);
  facet(ctx, [[-52, -196], [-6, -228], [-8, -152], [-38, -158]], C.light);
  facet(ctx, [[-30, -94], [24, -96], [16, -128], [-26, -126]], C.cream);
  facet(ctx, [[-52, -196], [-72, -160], [-56, -120], [-38, -150]], C.mid);
  facet(ctx, [[-56, -120], [-64, -100], [-46, -92], [-38, -108]], C.cream);
  // Head with the two great ears — the tallest silhouette here.
  const hx = 40 + P.ext * 42;
  const hy = -238 + P.ext * 16;
  facet(ctx, [[hx - 30, hy - 16], [hx + 14, hy - 22], [hx + 34, hy - 2], [hx + 18, hy + 24], [hx - 22, hy + 22], [hx - 34, hy + 2]], C.base);
  facet(ctx, [[hx - 30, hy - 16], [hx + 14, hy - 22], [hx + 10, hy - 2], [hx - 18, hy - 2]], C.hi);
  facet(ctx, [[hx - 20, hy - 20], [hx - 30, hy - 96], [hx - 8, hy - 88], [hx - 2, hy - 28]], C.dark);
  facet(ctx, [[hx - 16, hy - 84], [hx - 12, hy - 40], [hx - 4, hy - 42], [hx - 8, hy - 80]], C.light);
  facet(ctx, [[hx + 6, hy - 24], [hx + 16, hy - 100], [hx + 32, hy - 84], [hx + 20, hy - 26]], C.dark);
  facet(ctx, [[hx + 14, hy - 86], [hx + 20, hy - 44], [hx + 24, hy - 46], [hx + 19, hy - 82]], C.light);
  facet(ctx, [[hx + 20, hy - 2], [hx + 30, hy - 1], [hx + 29, hy + 7], [hx + 19, hy + 6]], C.ink);
  facet(ctx, [[hx + 28, hy + 12], [hx + 42, hy + 14], [hx + 40, hy + 21], [hx + 27, hy + 19]], C.cream);
  if (P.guard) guardFan(ctx, 70, -228, -84);
}

function beastTortoise(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 8 : 0;
  foldLeg(ctx, -56, -78, -64 - stride * 0.4, 0, 30, C.deep, C.deep, C);
  foldLeg(ctx, 52, -78, 62 + stride * 0.4, 0, 30, C.deep, C.deep, C);
  foldLeg(ctx, -48, -74, -42 + stride, 0, 33, C.base, C.dark, C);
  foldLeg(ctx, 46, -74, 40 - stride, 0, 33, C.base, C.dark, C);
  // The shell is the body: a dome of plates, lit across the top.
  facet(ctx, [[-104, -84], [-96, -168], [-40, -216], [36, -218], [88, -176], [102, -88], [40, -66], [-50, -66]], C.base);
  // The dome's crown in two plates along the centre crease.
  facet(ctx, [[-40, -216], [-2, -218], [0, -152], [-14, -150]], C.hi);
  facet(ctx, [[-2, -218], [36, -218], [52, -158], [0, -152]], mix(C.hi, C.light, 0.35));
  facet(ctx, [[-96, -168], [-40, -216], [-14, -150], [-62, -136]], C.light);
  facet(ctx, [[36, -218], [88, -176], [64, -126], [52, -158]], C.mid);
  facet(ctx, [[-62, -136], [-14, -150], [52, -158], [64, -126], [38, -102], [-42, -100]], C.base);
  // A row of rim plates where the dome meets the skirt.
  facet(ctx, [[-60, -120], [-30, -126], [-34, -106], [-58, -104]], mix(C.base, C.cream, 0.2));
  facet(ctx, [[0, -124], [30, -120], [26, -102], [-2, -104]], mix(C.base, C.cream, 0.2));
  facet(ctx, [[44, -116], [70, -106], [62, -92], [40, -96]], mix(C.base, C.cream, 0.2));
  facet(ctx, [[-42, -100], [38, -102], [30, -82], [-34, -80]], C.light);
  facet(ctx, [[-104, -84], [102, -88], [96, -64], [-96, -62]], C.dark);
  facet(ctx, [[-96, -62], [96, -64], [88, -52], [-88, -50]], C.deep);
  // Head on a short neck, low and stubborn; it darts for the strike.
  const hx = 96 + P.ext * 44;
  const hy = -128 + P.ext * 10;
  facet(ctx, [[hx - 52, hy - 14], [hx - 20, hy - 26], [hx - 14, hy + 12], [hx - 48, hy + 16]], C.dark);
  facet(ctx, [[hx - 26, hy - 22], [hx + 12, hy - 26], [hx + 28, hy - 6], [hx + 14, hy + 16], [hx - 18, hy + 14]], C.base);
  facet(ctx, [[hx + 6, hy - 6], [hx + 28, hy - 6], [hx + 20, hy + 6], [hx + 4, hy + 4]], mix(C.base, C.mid, 0.5));
  facet(ctx, [[hx - 26, hy - 22], [hx + 12, hy - 26], [hx + 6, hy - 6], [hx - 18, hy - 4]], C.hi);
  facet(ctx, [[hx - 18, hy + 14], [hx + 14, hy + 16], [hx + 8, hy + 22], [hx - 14, hy + 20]], C.cream);
  facet(ctx, [[hx + 12, hy - 8], [hx + 22, hy - 7], [hx + 21, hy + 1], [hx + 11, hy + 0]], C.ink);
  if (P.guard) guardFan(ctx, 112, -198, -52);
}

function beastDragon(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 14 : 0;
  foldLeg(ctx, -56, -108, -64 - stride * 0.4, 0, 24, C.deep, C.deep, C);
  foldLeg(ctx, 54, -108, 64 + stride * 0.4, 0, 24, C.deep, C.deep, C);
  // Long tail in three segments with a gold spade tip.
  facet(ctx, [[-92, -160], [-140, -140], [-150, -100], [-92, -116]], C.dark);
  facet(ctx, [[-138, -138], [-112, -120], [-140, -112]], C.mid);
  facet(ctx, [[-140, -140], [-172, -118], [-178, -82], [-150, -100]], C.mid);
  facet(ctx, [[-170, -116], [-156, -104], [-168, -96]], C.goldDk);
  facet(ctx, [[-172, -118], [-196, -104], [-206, -72], [-178, -82]], C.dark);
  facet(ctx, [[-206, -72], [-224, -100], [-204, -124], [-186, -98]], C.gold);
  facet(ctx, [[-206, -72], [-186, -98], [-192, -80]], C.goldDk);
  // Serpentine body: back, chest and belly in separate sheets, a
  // folded wing over the shoulders, gold spikes along the spine.
  facet(ctx, [[-96, -168], [-44, -210], [48, -204], [88, -160], [60, -106], [-40, -100], [-92, -128]], C.base);
  // The back in two planes along a spine crease, the rear sheet
  // catching more of the light than the front.
  facet(ctx, [[-44, -210], [2, -207], [-4, -150], [-22, -148]], C.hi);
  facet(ctx, [[2, -207], [48, -204], [58, -154], [-4, -150]], mix(C.hi, C.light, 0.45));
  facet(ctx, [[-4, -208], [4, -206], [0, -152]], C.dark);
  facet(ctx, [[-96, -168], [-44, -210], [-22, -148], [-64, -142]], C.light);
  // The belly in three plates, creased across.
  facet(ctx, [[-40, -100], [-8, -102], [-12, -128], [-26, -130]], C.cream);
  facet(ctx, [[-8, -102], [26, -104], [22, -129], [-12, -128]], mix(C.cream, C.base, 0.10));
  facet(ctx, [[26, -104], [60, -106], [46, -128], [22, -129]], C.cream);
  // Scale plates down the flank: small folded triangles, one of
  // them gilt — the sheet's decoration, as the champions wear it.
  facet(ctx, [[-58, -138], [-38, -142], [-50, -122]], C.dark);
  facet(ctx, [[-6, -136], [14, -138], [-2, -120]], mix(C.base, C.gold, 0.35));
  facet(ctx, [[38, -134], [56, -130], [44, -116]], C.dark);
  facet(ctx, [[-30, -186], [6, -188], [24, -234], [42, -184], [28, -144], [-14, -146]], 'rgba(245,239,224,0.16)');
  facet(ctx, [[-24, -196], [-62, -228], [-40, -168], [-8, -172]], C.dark);
  facet(ctx, [[-62, -228], [-40, -168], [-16, -186]], C.mid);
  facet(ctx, [[-30, -190], [-52, -214], [-38, -172], [-14, -176]], C.light);
  facet(ctx, [[-66, -204], [-84, -232], [-58, -208]], C.gold);
  facet(ctx, [[-16, -210], [-22, -242], [2, -212]], C.gold);
  facet(ctx, [[34, -206], [38, -238], [56, -202]], C.gold);
  foldLeg(ctx, -48, -102, -40 + stride, 0, 27, C.base, C.dark, C);
  foldLeg(ctx, 48, -102, 40 - stride, 0, 27, C.base, C.dark, C);
  // Head: a long crested wedge; the whole neck lunges for the strike,
  // dropping low as it extends — a striking dragon leads with its
  // chin, not its crown.
  const hx = 88 + P.ext * 54;
  const hy = -196 + P.ext * 34;
  facet(ctx, [[hx - 66, hy - 20], [hx - 30, hy - 34], [hx - 22, hy + 6], [hx - 58, hy + 14]], C.dark);
  facet(ctx, [[hx - 34, hy - 28], [hx + 16, hy - 30], [hx + 10, hy - 6], [hx - 22, hy - 4]], C.hi);
  facet(ctx, [[hx - 22, hy - 4], [hx + 10, hy - 6], [hx + 58, hy - 8], [hx + 38, hy + 18], [hx - 14, hy + 22], [hx - 36, hy + 2]], C.base);
  facet(ctx, [[hx + 10, hy - 6], [hx + 58, hy - 8], [hx + 44, hy + 6], [hx + 16, hy + 4]], mix(C.base, C.mid, 0.5));
  facet(ctx, [[hx - 30, hy - 30], [hx - 48, hy - 44], [hx - 24, hy - 16]], C.gold);
  facet(ctx, [[hx + 38, hy + 18], [hx + 58, hy - 8], [hx + 52, hy + 14], [hx + 44, hy + 24]], C.mid);
  facet(ctx, [[hx - 14, hy + 22], [hx + 38, hy + 18], [hx + 30, hy + 26], [hx - 10, hy + 28]], C.cream);
  facet(ctx, [[hx + 30, hy + 24], [hx + 36, hy + 34], [hx + 40, hy + 22]], C.cream);
  goldHorn(ctx, hx - 18, hy - 30, hx - 28, hy - 60, 9, C);
  goldHorn(ctx, hx + 8, hy - 30, hx + 10, hy - 62, 9, C);
  facet(ctx, [[hx + 34, hy - 4], [hx + 45, hy - 3], [hx + 44, hy + 5], [hx + 33, hy + 4]], C.ink);
  if (P.guard) guardFan(ctx, 116, -226, -76);
}

function beastRam(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 13 : 0;
  foldLeg(ctx, -52, -112, -60 - stride * 0.4, 0, 29, C.deep, C.deep, C);
  foldLeg(ctx, 56, -112, 66 + stride * 0.4, 0, 29, C.deep, C.deep, C);
  // The barrel, faceted around the spine.
  facet(ctx, [[-104, -186], [-44, -226], [58, -220], [98, -182], [88, -118], [24, -100], [-70, -106], [-102, -144]], C.base);
  // The back in two planes along the spine.
  facet(ctx, [[-44, -226], [4, -224], [2, -152], [-14, -150]], C.hi);
  facet(ctx, [[4, -224], [58, -220], [74, -164], [2, -152]], mix(C.hi, C.light, 0.4));
  facet(ctx, [[-104, -186], [-44, -226], [-14, -150], [-58, -144]], C.light);
  facet(ctx, [[-58, -144], [-14, -150], [24, -128], [-34, -124]], C.base);
  facet(ctx, [[-30, -140], [-6, -136], [-20, -118]], C.dark);
  // The belly in two cream plates.
  facet(ctx, [[-70, -106], [-24, -103], [-26, -124], [-52, -126]], C.cream);
  facet(ctx, [[-24, -103], [24, -100], [12, -124], [-26, -124]], mix(C.cream, C.base, 0.12));
  facet(ctx, [[-104, -186], [-84, -192], [-78, -146], [-100, -140]], C.dark);
  facet(ctx, [[74, -164], [98, -182], [88, -118], [60, -130]], C.mid);
  foldLeg(ctx, -46, -106, -38 + stride, 0, 32, C.base, C.dark, C);
  foldLeg(ctx, 50, -106, 42 - stride, 0, 32, C.base, C.dark, C);
  // Head with the great curled horns; the bell facet hangs at the neck.
  const hx = 90 + P.ext * 42;
  const hy = -188 + P.ext * 16 + (P.guard ? 8 : 0);
  facet(ctx, [[hx - 56, hy - 34], [hx + 10, hy - 44], [hx + 2, hy - 2], [hx - 38, hy + 4]], C.hi);
  facet(ctx, [[hx - 38, hy + 4], [hx + 2, hy - 2], [hx + 38, hy - 16], [hx + 26, hy + 30], [hx - 30, hy + 38], [hx - 58, hy + 6]], C.base);
  facet(ctx, [[hx + 2, hy - 2], [hx + 38, hy - 16], [hx + 30, hy + 10], [hx + 4, hy + 10]], mix(C.base, C.mid, 0.45));
  facet(ctx, [[hx + 26, hy + 30], [hx + 38, hy - 16], [hx + 40, hy + 16], [hx + 34, hy + 34]], C.mid);
  facet(ctx, [[hx - 30, hy + 38], [hx + 26, hy + 30], [hx + 18, hy + 42], [hx - 26, hy + 44]], C.light);
  // The curls: spirals of facets, gold-tipped.
  facet(ctx, [[hx - 40, hy - 30], [hx - 74, hy - 54], [hx - 64, hy - 14], [hx - 40, hy - 6]], C.dark);
  facet(ctx, [[hx - 64, hy - 14], [hx - 74, hy - 54], [hx - 44, hy - 60], [hx - 38, hy - 30]], C.mid);
  facet(ctx, [[hx - 56, hy - 22], [hx - 62, hy - 38], [hx - 50, hy - 40], [hx - 48, hy - 26]], C.gold);
  facet(ctx, [[hx + 16, hy - 36], [hx + 44, hy - 64], [hx + 54, hy - 28], [hx + 30, hy - 12]], C.dark);
  facet(ctx, [[hx + 44, hy - 64], [hx + 54, hy - 28], [hx + 34, hy - 34]], C.gold);
  facet(ctx, [[hx + 34, hy - 22], [hx + 44, hy - 30], [hx + 42, hy - 16]], C.goldDk);
  facet(ctx, [[hx + 22, hy + 6], [hx + 34, hy + 8], [hx + 32, hy + 17], [hx + 21, hy + 15]], C.ink);
  // The bell at the neck: two gold facets on a dark strap.
  facet(ctx, [[hx - 52, hy + 26], [hx - 30, hy + 22], [hx - 28, hy + 34], [hx - 48, hy + 38]], C.dark);
  facet(ctx, [[hx - 46, hy + 34], [hx - 26, hy + 30], [hx - 22, hy + 46], [hx - 42, hy + 50]], C.gold);
  facet(ctx, [[hx - 42, hy + 50], [hx - 22, hy + 46], [hx - 26, hy + 52], [hx - 38, hy + 54]], C.goldDk);
  if (P.guard) guardFan(ctx, 118, -230, -64);
}

function beastMoth(ctx, C, P, t) {
  const flutter = Math.sin(t / 130) * 5;
  // The two great wings behind everything, breathing with the timer —
  // each wing three sheets with an eyespot folded into the lower one.
  facet(ctx, [[-24, -190], [-128, -268 - flutter], [-164, -176], [-104, -110], [-30, -128]], C.dark);
  facet(ctx, [[-128, -268 - flutter], [-164, -176], [-118, -196], [-84, -238]], C.mid);
  facet(ctx, [[-118, -196], [-164, -176], [-104, -110], [-88, -158]], C.deep);
  facet(ctx, [[-108, -168], [-92, -150], [-100, -128], [-116, -146]], C.cream);
  facet(ctx, [[-18, -196], [66, -262 + flutter], [118, -186], [70, -116], [-6, -130]], C.mid);
  facet(ctx, [[66, -262 + flutter], [118, -186], [76, -192], [36, -226]], C.hi);
  facet(ctx, [[76, -192], [118, -186], [70, -116], [52, -158]], C.dark);
  facet(ctx, [[66, -160], [82, -142], [74, -120], [58, -138]], C.cream);
  // Small legs, upright soft body in three segments.
  foldLeg(ctx, -16, -84, -26, 0, 17, C.deep, C.deep, C);
  foldLeg(ctx, 14, -84, 24, 0, 17, C.deep, C.deep, C);
  foldLeg(ctx, -8, -80, -14, 0, 19, C.base, C.dark, C);
  foldLeg(ctx, 20, -80, 14, 0, 19, C.base, C.dark, C);
  facet(ctx, [[-40, -96], [-38, -196], [-6, -224], [30, -206], [42, -120], [20, -84], [-22, -84]], C.base);
  facet(ctx, [[-6, -224], [30, -206], [34, -146], [-10, -146]], C.hi);
  facet(ctx, [[-38, -196], [-6, -224], [-10, -146], [-30, -150]], C.light);
  facet(ctx, [[-22, -84], [20, -84], [14, -116], [-16, -116]], C.cream);
  facet(ctx, [[-16, -116], [14, -116], [10, -100], [-12, -100]], C.light);
  // Head: big-eyed, antennae sweeping back, the needle forward.
  const hx = 26 + P.ext * 40;
  const hy = -238 + P.ext * 12;
  facet(ctx, [[hx - 26, hy - 14], [hx + 12, hy - 20], [hx + 26, hy - 2], [hx + 12, hy + 20], [hx - 18, hy + 18], [hx - 28, hy + 2]], C.base);
  facet(ctx, [[hx - 26, hy - 14], [hx + 12, hy - 20], [hx + 8, hy - 4], [hx - 16, hy - 2]], C.hi);
  facet(ctx, [[hx - 4, hy - 6], [hx + 12, hy - 5], [hx + 11, hy + 7], [hx - 5, hy + 6]], C.ink);
  facet(ctx, [[hx - 14, hy - 16], [hx - 44, hy - 52], [hx - 30, hy - 14]], C.dark);
  facet(ctx, [[hx - 30, hy - 30], [hx - 40, hy - 48], [hx - 28, hy - 32]], C.gold);
  facet(ctx, [[hx + 10, hy - 19], [hx + 28, hy - 56], [hx + 24, hy - 16]], C.dark);
  facet(ctx, [[hx + 16, hy + 6], [hx + 62 + P.ext * 26, hy + 12], [hx + 15, hy + 13]], '#d8d8e0');
  if (P.guard) guardFan(ctx, 56, -242, -94);
}

function beastBoar(ctx, C, P, t) {
  const stride = P.walk ? Math.sin(t / 90) * 13 : 0;
  foldLeg(ctx, -50, -104, -58 - stride * 0.4, 0, 27, C.deep, C.deep, C);
  foldLeg(ctx, 50, -104, 60 + stride * 0.4, 0, 27, C.deep, C.deep, C);
  // The barrel, faceted; a bristle ridge of dark triangles on top.
  facet(ctx, [[-100, -176], [-40, -214], [56, -208], [94, -168], [84, -108], [20, -92], [-68, -98], [-98, -134]], C.base);
  facet(ctx, [[-40, -214], [56, -208], [68, -150], [-12, -142]], C.hi);
  facet(ctx, [[-100, -176], [-40, -214], [-12, -142], [-56, -138]], C.light);
  facet(ctx, [[-68, -98], [20, -92], [10, -118], [-54, -120]], C.cream);
  facet(ctx, [[-54, -120], [10, -118], [30, -104], [-30, -102]], C.mid);
  facet(ctx, [[-58, -208], [-32, -240], [-16, -206]], C.dark);
  facet(ctx, [[-14, -212], [10, -246], [22, -204]], C.dark);
  facet(ctx, [[24, -206], [46, -234], [54, -198]], C.dark);
  facet(ctx, [[-32, -240], [-14, -212], [-24, -218]], C.mid);
  foldLeg(ctx, -44, -98, -36 + stride, 0, 30, C.base, C.dark, C);
  foldLeg(ctx, 44, -98, 36 - stride, 0, 30, C.base, C.dark, C);
  // Head: low wedge, snout plate, two tusks up.
  const hx = 88 + P.ext * 42;
  const hy = -168 + P.ext * 14 + (P.guard ? 6 : 0);
  facet(ctx, [[hx - 54, hy - 36], [hx + 12, hy - 40], [hx + 2, hy - 2], [hx - 38, hy + 2]], C.hi);
  facet(ctx, [[hx - 38, hy + 2], [hx + 2, hy - 2], [hx + 42, hy - 14], [hx + 40, hy + 24], [hx - 26, hy + 34], [hx - 56, hy + 2]], C.base);
  facet(ctx, [[hx - 26, hy + 34], [hx + 40, hy + 24], [hx + 34, hy + 38], [hx - 20, hy + 40]], C.light);
  facet(ctx, [[hx + 26, hy + 2], [hx + 46, hy + 4], [hx + 44, hy + 24], [hx + 24, hy + 22]], C.dark);
  facet(ctx, [[hx + 24, hy + 20], [hx + 18, hy - 6], [hx + 30, hy - 2], [hx + 34, hy + 18]], C.cream);
  facet(ctx, [[hx + 10, hy + 16], [hx + 16, hy - 4], [hx + 24, hy + 0], [hx + 20, hy + 16]], C.cream);
  facet(ctx, [[hx + 18, hy - 2], [hx + 29, hy - 1], [hx + 28, hy + 7], [hx + 17, hy + 6]], C.ink);
  facet(ctx, [[hx - 20, hy - 38], [hx - 6, hy - 62], [hx + 2, hy - 36]], C.dark);
  facet(ctx, [[hx - 12, hy - 42], [hx - 7, hy - 56], [hx - 1, hy - 40]], C.light);
  if (P.guard) guardFan(ctx, 114, -210, -56);
}

function beastOwl(ctx, C, P, t) {
  const sway = Math.sin(t / 340) * 3;
  // Feet and the round upright body — the night fisher stands tall.
  foldLeg(ctx, -18, -70, -28, 0, 18, C.deep, C.deep, C);
  foldLeg(ctx, 16, -70, 26, 0, 18, C.deep, C.deep, C);
  foldLeg(ctx, -10, -66, -16, 0, 20, C.base, C.dark, C);
  foldLeg(ctx, 22, -66, 16, 0, 20, C.base, C.dark, C);
  facet(ctx, [[-58, -80], [-62, -176], [-30, -224], [28, -228], [58, -180], [54, -84], [16, -58], [-32, -60]], C.base);
  facet(ctx, [[-30, -224], [28, -228], [40, -150], [-24, -148]], C.hi);
  facet(ctx, [[-62, -176], [-30, -224], [-24, -148], [-44, -120]], C.light);
  facet(ctx, [[-24, -148], [40, -150], [30, -92], [-20, -94]], C.cream);
  facet(ctx, [[-20, -94], [30, -92], [22, -70], [-14, -70]], C.light);
  facet(ctx, [[-16, -132], [8, -134], [12, -104], [-12, -102]], C.mid);
  // Wing facets at the sides; the near wing sweeps for the strike.
  facet(ctx, [[-58, -176], [-88, -140], [-76, -66], [-46, -84]], C.dark);
  facet(ctx, [[-76, -120], [-84, -96], [-70, -78], [-56, -100]], C.deep);
  const wx = 52 + P.ext * 58;
  facet(ctx, [[50, -180], [wx + 26, -138 - P.ext * 22], [wx + 6, -64], [42, -88]], C.dark);
  facet(ctx, [[50, -180], [wx + 26, -138 - P.ext * 22], [56, -120], [44, -140]], C.hi);
  facet(ctx, [[56, -120], [wx + 20, -110], [wx + 6, -64]], C.mid);
  // Head: one disc with the two great eyes and ear tufts; a lantern dot.
  const hx = sway + P.ext * 20;
  const hy = -252 + P.ext * 8;
  facet(ctx, [[hx - 40, hy - 26], [hx - 30, hy - 52], [hx + 28, hy - 54], [hx + 40, hy - 28], [hx + 30, hy + 16], [hx - 28, hy + 18]], C.base);
  facet(ctx, [[hx - 40, hy - 26], [hx - 30, hy - 52], [hx + 28, hy - 54], [hx + 16, hy - 28], [hx - 24, hy - 26]], C.hi);
  facet(ctx, [[hx - 38, hy - 30], [hx - 52, hy - 66], [hx - 24, hy - 48]], C.dark);
  facet(ctx, [[hx - 44, hy - 56], [hx - 50, hy - 64], [hx - 30, hy - 50]], C.gold);
  facet(ctx, [[hx + 36, hy - 32], [hx + 50, hy - 68], [hx + 24, hy - 48]], C.dark);
  facet(ctx, [[hx + 42, hy - 58], [hx + 48, hy - 66], [hx + 28, hy - 50]], C.gold);
  facet(ctx, [[hx - 24, hy - 20], [hx - 2, hy - 24], [hx + 2, hy + 2], [hx - 20, hy + 4]], C.cream);
  facet(ctx, [[hx + 6, hy - 24], [hx + 26, hy - 22], [hx + 24, hy + 2], [hx + 4, hy + 2]], C.cream);
  facet(ctx, [[hx - 16, hy - 14], [hx - 7, hy - 13], [hx - 8, hy - 4], [hx - 15, hy - 5]], C.ink);
  facet(ctx, [[hx + 12, hy - 14], [hx + 21, hy - 13], [hx + 20, hy - 4], [hx + 11, hy - 5]], C.ink);
  facet(ctx, [[hx - 4, hy + 2], [hx + 5, hy + 2], [hx + 1, hy + 12]], C.accent);
  ctx.fillStyle = C.accent;
  ctx.beginPath(); ctx.arc(hx - 30, hy - 44, 4.5, 0, Math.PI * 2); ctx.fill();
  if (P.guard) guardFan(ctx, 68, -240, -92);
}

const BEASTS = {
  bull: beastBull, crane: beastCrane, rhino: beastRhino, fox: beastFox,
  heron: beastHeron, hare: beastHare, tortoise: beastTortoise, dragon: beastDragon,
  ram: beastRam, moth: beastMoth, boar: beastBoar, owl: beastOwl,
};

/**
 * Per-beast silhouette stretch [x, y]: the champions' models are
 * long and low — a dragon two and a half times as long as it is
 * tall — so each figure is drawn a touch wider than it is tall
 * before its own facets are laid. The ground-bound beasts stretch
 * most; the upright ones barely at all.
 */
const BEAST_STRETCH = {
  dragon: [1.22, 0.90], rhino: [1.16, 0.92], bull: [1.14, 0.94],
  ram: [1.12, 0.95], tortoise: [1.15, 0.95], boar: [1.12, 0.95],
  fox: [1.10, 0.96], crane: [1.06, 0.98], heron: [1.06, 0.98],
  hare: [1.05, 0.98], moth: [1.05, 0.98], owl: [1.04, 0.98],
};

/** The folded-flat pose of a KO'd beast: a crumpled sheet on the deck. */
function drawFoldedFlat(ctx, C) {
  facet(ctx, [[-120, -6], [-70, -26], [30, -30], [118, -10], [104, 0], [-104, 0]], C.dark);
  facet(ctx, [[-70, -26], [30, -30], [62, -12], [-40, -8]], C.base);
  facet(ctx, [[-40, -8], [62, -12], [30, -2], [-60, -2]], C.light);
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
  const [stretchX, stretchY] = BEAST_STRETCH[def.beast] ?? [1.08, 0.97];
  // Ground shadow, sized by height above the deck and the beast's span.
  const groundY = b.groundY ?? FIELD.groundY;
  const heightFrac = clamp(1 - (groundY - b.y) / 500, 0.35, 1);
  ctx.fillStyle = 'rgba(10,6,10,0.32)';
  ctx.beginPath();
  ctx.ellipse(0, groundY - b.y + 6, (120 * heightFrac + 20) * stretchX, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = f.state === 'idle' ? Math.sin(t / 300 + b.x) * 3 : 0;
  ctx.translate(0, bob);
  ctx.scale(f.facing * scale * stretchX, scale * stretchY);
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
 * A big starburst hit spark at (x, y): red, gold and cream spikes in
 * three rings around a white core, small paper triangles orbiting —
 * the graphic-novel crack of a landed blow, sized by the force that
 * made it.
 */
export function drawHitSpark(ctx, x, y, forceN) {
  const s = clamp(0.7 + forceN / 380, 0.8, 2.1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const spikes = 9;
  const layers = [
    { R: 66, r: 21, fill: '#e5534b', rot: 0 },
    { R: 52, r: 17, fill: '#eec25a', rot: 0.35 },
    { R: 40, r: 14, fill: '#f7ead0', rot: 0.12 },
  ];
  for (const L of layers) {
    ctx.fillStyle = L.fill;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i += 1) {
      const rad = i % 2 === 0 ? L.R : L.r;
      const a = (i * Math.PI) / spikes + L.rot;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  // Orbiting paper shards.
  for (let i = 0; i < 5; i += 1) {
    const a = i * 1.37 + 0.4;
    const ox = Math.cos(a) * 84;
    const oy = Math.sin(a) * 84;
    ctx.fillStyle = i % 2 ? '#e5534b' : '#eec25a';
    ctx.beginPath();
    ctx.moveTo(ox, oy - 7); ctx.lineTo(ox + 8, oy + 5); ctx.lineTo(ox - 8, oy + 5);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#eec25a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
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
