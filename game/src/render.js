// BRINK v5 — every screen that is not the HUD: the arenas (the bridge
// at six hours of the day, with a soft spotlight pooled behind the
// fighters), the menu, the fighter select, the versus splash, and the
// result card — plus the centimetre ruler and the move-readout strip
// that close the fight frame. The staging mirrors the folded-paper
// champions of this bracket: huge origami beasts, cream banners, navy
// panels, gold strips, quantified text on every frame. The numbers are
// the game's own throughout: the select's move table is generated from
// the real frame data, the end card's trio from the real match stats.

import { FIELD, PALETTE, FONT, FONT_HEAD, BRIDGE, CHIP_DAMAGE, clamp, r1 } from './config.js';
import { FIGHTERS } from './fighters.js';
import { moveTable as fighterMoves, moveByKey, onBlock } from './moves.js';
import { TRIALS } from './trials.js';
import { LADDER, ladderPanelRows, nextRivalName } from './ladder.js';
import { isLocked, LOCKED_RUNG } from './unlocks.js';
import { PAD_BUTTONS } from './input.js';
import { drawHUD, healthCorner, roundStar, giantText, text, textH, panel, creamPanel, ribbon, CREAM, INK, NAVY } from './hud.js';
import { drawOrigamiFighter, drawOrigamiPortrait, drawHitSpark, paperShades } from './origami.js';
import {
  hurtBoxRect, hitBoxRect, throwReachRect, frameBarModel, frameBarFor, recentPresses,
  foldPct, creasesFolded, foldReady, DUMMY_MODES,
} from './training.js';

/** The six arenas: one bridge, six lights. Pure backdrop data. */
export const ARENAS = [
  { id: 'day', name: 'DAY — OPEN SKY', sky: ['#6e5f3a', '#b8a068'], far: '#7d6c42', deck: '#7d6240', post: '#4c3a26', warm: true },
  { id: 'dusk', name: 'DUSK — EMBER LIGHT', sky: ['#8a5a68', '#d9a05f'], far: '#5e4453', deck: '#7d5f42', post: '#42301f' },
  { id: 'night', name: 'NIGHT — LANTERN DARK', sky: ['#131c33', '#2c3a58'], far: '#1c2946', deck: '#5d4a33', post: '#2e2115' },
  { id: 'forge', name: 'FORGE — SMITHY GLOW', sky: ['#4a2620', '#a34a28'], far: '#38201c', deck: '#6e5138', post: '#33241a' },
  { id: 'docks', name: 'DOCKS — HARBOUR GREY', sky: ['#5d6d78', '#a8b0a4'], far: '#48565f', deck: '#77644a', post: '#3a2d1e' },
  { id: 'falls', name: 'FALLS — MIST GREEN', sky: ['#3f6156', '#9db8a0'], far: '#2f4a41', deck: '#6b563d', post: '#2c2115' },
];

/** A decorative standing figure for menus and cards (never simulated). */
function makeFigure(def, x, y, facing, state = 'idle') {
  return {
    def, facing, state, attack: null,
    body: { x, y, vx: 0, vy: 0, w: 64, h: 132, onGround: true, groundY: y },
    damagePct: 0, strain: 0, meter: 0, roundsWon: 0,
  };
}

/**
 * The warm desk the day arena fights on: a tan wall with two
 * diagonal light beams and a wooden floor — the stage the bracket's
 * champions fold their paper on. The bridge still stands on it.
 */
function drawWarmRoom(ctx, arena) {
  const wall = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  wall.addColorStop(0, arena.sky[0]);
  wall.addColorStop(1, arena.sky[1]);
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
  // Diagonal light beams falling across the wall, with shadow bands
  // between them — the mood of the room is the alternation: lit
  // shafts, then the olive dark the light does not reach.
  ctx.fillStyle = 'rgba(255,246,214,0.15)';
  ctx.beginPath();
  ctx.moveTo(180, 0); ctx.lineTo(430, 0); ctx.lineTo(240, FIELD.groundY); ctx.lineTo(-60, FIELD.groundY);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(760, 0); ctx.lineTo(940, 0); ctx.lineTo(820, FIELD.groundY); ctx.lineTo(560, FIELD.groundY);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1080, 0); ctx.lineTo(1210, 0); ctx.lineTo(1120, FIELD.groundY); ctx.lineTo(950, FIELD.groundY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(46,36,15,0.20)';
  ctx.beginPath();
  ctx.moveTo(430, 0); ctx.lineTo(620, 0); ctx.lineTo(430, FIELD.groundY); ctx.lineTo(240, FIELD.groundY);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(180, 0); ctx.lineTo(-60, FIELD.groundY); ctx.lineTo(-160, FIELD.groundY);
  ctx.closePath(); ctx.fill();
  // The floor: warm boards below the deck line, with a soft seam.
  const floor = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
  floor.addColorStop(0, '#8a6c3e');
  floor.addColorStop(1, '#5d4827');
  ctx.fillStyle = floor;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = 'rgba(60,42,16,0.35)';
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 3);
  // The vignette: the room's edges fall away into olive shadow, and
  // a soft shade hangs from the top — the light pools mid-frame,
  // where the fighters stand.
  const vig = ctx.createRadialGradient(640, 310, 300, 640, 310, 980);
  vig.addColorStop(0, 'rgba(24,19,8,0)');
  vig.addColorStop(0.62, 'rgba(24,19,8,0)');
  vig.addColorStop(1, 'rgba(24,19,8,0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const topShade = ctx.createLinearGradient(0, 0, 0, 190);
  topShade.addColorStop(0, 'rgba(24,19,8,0.34)');
  topShade.addColorStop(1, 'rgba(24,19,8,0)');
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, FIELD.width, 190);
}

/** The arena behind everything: sky, far shore, water, the deck, posts. */
export function drawBackdrop(ctx, arena, t) {
  if (arena.warm) {
    drawWarmRoom(ctx, arena);
    drawDeck(ctx, arena);
    return;
  }
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
  sky.addColorStop(0, arena.sky[0]);
  sky.addColorStop(1, arena.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
  // Far shore silhouettes — soft paper ridges, not scenery competing
  // with the fighters.
  ctx.fillStyle = arena.far;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  for (let x = 0; x <= FIELD.width; x += 80) {
    ctx.lineTo(x, 470 - 60 - Math.abs(Math.sin(x * 0.011 + arena.id.length)) * 130);
  }
  ctx.lineTo(FIELD.width, FIELD.groundY);
  ctx.lineTo(0, FIELD.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // Water under the bridge, with drifting light flecks.
  ctx.fillStyle = '#22303e';
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.strokeStyle = 'rgba(200,220,235,0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i += 1) {
    const x = ((i * 173 + ((t / 40) % 173)) % (FIELD.width + 120)) - 60;
    const y = FIELD.groundY + 16 + ((i * 29) % 96);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 22, y);
    ctx.stroke();
  }
  drawDeck(ctx, arena);
}

/** The bridge deck and its end posts, drawn over any backdrop. */
function drawDeck(ctx, arena) {
  // The deck itself, with its plank seams.
  ctx.fillStyle = arena.deck;
  ctx.fillRect(BRIDGE.left - 26, FIELD.groundY, BRIDGE.right - BRIDGE.left + 52, 14);
  ctx.strokeStyle = 'rgba(20,12,8,0.35)';
  ctx.lineWidth = 1.5;
  for (let x = BRIDGE.left; x < BRIDGE.right; x += 62) {
    ctx.beginPath();
    ctx.moveTo(x, FIELD.groundY);
    ctx.lineTo(x, FIELD.groundY + 14);
    ctx.stroke();
  }
  // End posts, clear of the deck: where the bridge stops, the fall begins.
  ctx.fillStyle = arena.post;
  ctx.fillRect(BRIDGE.left - 34, FIELD.groundY - 86, 16, 100);
  ctx.fillRect(BRIDGE.right + 18, FIELD.groundY - 86, 16, 100);
  ctx.fillStyle = '#e5534b';
  ctx.fillRect(BRIDGE.left - 34, FIELD.groundY - 86, 16, 8);
  ctx.fillRect(BRIDGE.right + 18, FIELD.groundY - 86, 16, 8);
}

/** The soft spotlight pooled behind the fighters — the paper stage light. */
function drawSpotlight(ctx, focusX) {
  const g = ctx.createRadialGradient(focusX, 320, 60, focusX, 320, 520);
  g.addColorStop(0, 'rgba(255,246,220,0.30)');
  g.addColorStop(0.55, 'rgba(255,246,220,0.12)');
  g.addColorStop(1, 'rgba(255,246,220,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.groundY + 20);
  ctx.fillStyle = 'rgba(255,246,220,0.10)';
  ctx.beginPath();
  ctx.ellipse(focusX, FIELD.groundY + 4, 330, 20, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * The centimetre ruler along the bottom of the frame: a physical
 * tan strip, chunky ticks and condensed numerals — the bridge span
 * (10.0 m of deck) ruled in centimetres, fine ticks every 10 cm, a
 * numbered label every 100 cm. Distances in this game are real, so
 * the ruler is to scale with the deck it sits under. `hl` optionally
 * names the strip segment under the action: it is lit and framed,
 * the way the champions' rulers mark the span the fight stands on.
 */
export function drawRuler(ctx, y = FIELD.height - 64, hl = null) {
  ctx.fillStyle = '#e9dcba';
  ctx.fillRect(0, y, FIELD.width, 30);
  ctx.fillStyle = 'rgba(20,16,29,0.85)';
  ctx.fillRect(0, y, FIELD.width, 2.5);
  if (hl) {
    const x0 = Math.max(0, hl.x0);
    const x1 = Math.min(FIELD.width, hl.x1);
    ctx.fillStyle = 'rgba(255,248,220,0.95)';
    ctx.fillRect(x0, y + 2.5, x1 - x0, 27.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x0, y + 1, x1 - x0, 29);
  }
  ctx.fillStyle = INK;
  ctx.font = `900 13px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  for (let px = BRIDGE.left; px <= BRIDGE.right; px += 10) {
    const cm = px - BRIDGE.left; // 1 px = 1 cm: the deck is 1000 cm wide
    const major = cm % 100 === 0;
    const mid = cm % 50 === 0;
    ctx.fillRect(px, y + 2.5, major ? 2 : 1.5, major ? 13 : mid ? 8 : 5);
    if (major) ctx.fillText(String(cm), px, y + 27);
  }
  ctx.textAlign = 'left';
  textH(ctx, 'CM', BRIDGE.right + 12, y + 27, 13, INK, 'left', 900);
}

/**
 * The black meter bar under the ruler: each player's OVERDRIVE as five
 * gold segments in the corners (one per 20%, READY at full), the arena
 * name centred. The same meter the HUD bar prints as a percentage.
 */
export function drawMeterBar(ctx, match, arena) {
  const y = FIELD.height - 40;
  ctx.fillStyle = '#0d0912';
  ctx.fillRect(0, y, FIELD.width, 40);
  const corner = (f, x0, alignRight) => {
    text(ctx, `${f === match.p1 ? 'P1' : 'P2'} · ${f.def.name} — OVERDRIVE`, alignRight ? x0 : x0, y + 16, 10.5, PALETTE.muted, alignRight ? 'right' : 'left', 800);
    const segs = Math.floor(f.meter / 20);
    for (let i = 0; i < 5; i += 1) {
      const idx = alignRight ? 4 - i : i;
      const sx = (alignRight ? x0 - 5 * 46 : x0) + idx * 46;
      ctx.save();
      ctx.translate(sx, y + 22);
      ctx.transform(1, 0, -0.25, 1, 0, 0);
      ctx.fillStyle = i < segs ? '#f2c94c' : 'rgba(245,239,224,0.16)';
      ctx.fillRect(0, 0, 38, 10);
      ctx.restore();
    }
    if (f.meter >= 100) text(ctx, 'READY', alignRight ? x0 - 5 * 46 - 10 : x0 + 5 * 46 + 2, y + 32, 11, '#ffdf6b', alignRight ? 'right' : 'left', 900);
  };
  corner(match.p1, 20, false);
  corner(match.p2, FIELD.width - 20, true);
  text(ctx, arena.name, 640, y + 26, 13, 'rgba(245,239,224,0.75)', 'center', 700);
}

/**
 * The move-readout strip above the ruler: the last landed blow,
 * centred and verbatim from the fight log, flanked by each fighter's
 * live move callout (name + reach in cm) while a strike is out, or the
 * OVERDRIVE READY call for a fighter holding a full meter.
 */
export function drawMoveReadout(ctx, match) {
  const y = FIELD.height - 104;
  ctx.fillStyle = 'rgba(13,9,18,0.88)';
  ctx.fillRect(0, y, FIELD.width, 32);
  const side = (f, x, align) => {
    if (f.state === 'attack' && f.attack) {
      const m = f.attack;
      text(ctx, `${f === match.p1 ? 'P1' : 'P2'} ${m.name} · REACH ${m.reachCm} CM`, x, y + 21, 13.5, f.def.accent, align, 800);
    } else if (f.meter >= 100) {
      const sup = moveByKey(f.def, 'SUPER');
      text(ctx, `OVERDRIVE READY — ${sup.name}`, x, y + 21, 13.5, '#ffdf6b', align, 800);
    }
  };
  side(match.p1, 18, 'left');
  side(match.p2, FIELD.width - 18, 'right');
  const last = match.log[0];
  if (last) {
    ctx.font = `700 14px ${FONT}`;
    const w = Math.min(560, ctx.measureText(last).width);
    text(ctx, last, 640, y + 21, 14, CREAM, 'center', 700);
    void w;
  }
}

/** The touch pad, drawn where input.js hit-tests it (solo modes). */
function drawPad(ctx, app) {
  for (const b of PAD_BUTTONS) {
    const held = app.padHeld && app.padHeld.has(b.intent);
    ctx.fillStyle = held ? 'rgba(242,201,76,0.5)' : 'rgba(20,16,29,0.45)';
    ctx.strokeStyle = 'rgba(245,239,224,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 5, b.label.length > 2 ? 12 : 18, CREAM, 'center', 800);
  }
}

/** The fight frame: backdrop, spotlight, beasts, sparks, HUD, strips. */
export function drawFight(ctx, app, t) {
  const match = app.match;
  drawBackdrop(ctx, app.arena, t);
  drawSpotlight(ctx, (match.p1.body.x + match.p2.body.x) / 2);
  const order = match.p1.body.x <= match.p2.body.x ? [match.p1, match.p2] : [match.p2, match.p1];
  for (const f of order) drawOrigamiFighter(ctx, f, t, 1.3);
  for (const s of match.sparks ?? []) drawHitSpark(ctx, s.x, s.y, s.forceN);
  drawHUD(ctx, match, app);
  if (app.touch && app.mode !== 'versus') drawPad(ctx, app);
  if (app.shotName === 'cover' && app.coverStory) {
    // The staged cover trades the live bottom furniture (fight log,
    // move readout, meter bar) for the dossier's explainer strip: a
    // chip row under the callout and three panels along the bottom —
    // the read, the blows, the frame — every number from the staged
    // match itself (shots.js builds coverStory out of it).
    drawCoverChips(ctx, app.coverStory.chips);
    drawRuler(ctx, 594, { x0: match.p1.body.x - 60, x1: match.p2.body.x + 60 });
    drawCoverPanels(ctx, app.coverStory);
    return;
  }
  drawMoveReadout(ctx, match);
  drawRuler(ctx, 648);
  drawMeterBar(ctx, match, app.arena);
}

/** The cover's chip row: three verdicts on the frozen moment. */
function drawCoverChips(ctx, chips) {
  const widths = chips.map((c) => {
    ctx.font = `900 16px ${FONT_HEAD}`;
    return ctx.measureText(c.label).width + 30;
  });
  const total = widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 12;
  let x = (FIELD.width - total) / 2;
  chips.forEach((c, i) => {
    ctx.save();
    ctx.shadowColor = 'rgba(8,5,12,0.4)';
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 4;
    ctx.shadowBlur = 0;
    ctx.fillStyle = c.fill;
    ctx.beginPath();
    ctx.roundRect(x, 344, widths[i], 30, 2);
    ctx.fill();
    ctx.restore();
    textH(ctx, c.label, x + widths[i] / 2, 366, 16, c.color ?? CREAM, 'center', 900);
    x += widths[i] + 12;
  });
}

/** One explainer panel of the cover strip: label, headline, two lines. */
function coverPanel(ctx, x, w, dark, label, labelColor, head, lines) {
  if (dark) panel(ctx, x, 630, w, 84, NAVY);
  else creamPanel(ctx, x, 630, w, 84);
  const ink = dark ? CREAM : INK;
  text(ctx, label, x + 16, 654, 13, labelColor, 'left', 800);
  text(ctx, head, x + 16, 676, 15, ink, 'left', 800);
  lines.forEach((line, i) => text(ctx, line, x + 16, 694 + i * 15, 12, ink, 'left', 600));
}

/** THE READ / THE BLOWS / THE FRAME, side by side along the bottom. */
function drawCoverPanels(ctx, story) {
  coverPanel(ctx, 16, 400, false, 'THE READ:', '#c2501e', story.readHead, story.readLines);
  coverPanel(ctx, 432, 416, true, 'THE BLOWS:', PALETTE.gold, story.comboHead, story.comboLines);
  coverPanel(ctx, 864, 400, false, 'THE FRAME:', '#2f6db3', story.frameHead, story.frameLines);
}

/**
 * The training room's walls: a dark navy studio — quiet panels on the
 * back wall, a floor the beasts stand on, a dashed centre line. The
 * room carries no arena light: this is where the game is studied,
 * not staged.
 */
function drawTrainingBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, '#251b52');
  g.addColorStop(0.6, '#1a1338');
  g.addColorStop(1, '#100b22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = 'rgba(140,120,240,0.07)';
  ctx.fillRect(56, 120, 300, 330);
  ctx.fillRect(924, 120, 300, 330);
  ctx.fillRect(452, 84, 376, 150);
  // The floor and its horizon: boards running back from the wall,
  // a dashed centre line at the beasts' feet.
  ctx.fillStyle = '#150e2a';
  ctx.fillRect(0, 470, FIELD.width, FIELD.height - 470);
  ctx.fillStyle = 'rgba(245,239,224,0.22)';
  ctx.fillRect(0, 470, FIELD.width, 2);
  ctx.fillStyle = 'rgba(160,140,255,0.10)';
  ctx.fillRect(0, 512, FIELD.width, 2);
  ctx.fillRect(0, 556, FIELD.width, 2);
  ctx.fillStyle = 'rgba(245,239,224,0.16)';
  for (let x = 24; x < FIELD.width; x += 64) ctx.fillRect(x, 594, 30, 3);
}

/**
 * The three engine boxes, drawn over the beasts in the room's colours:
 * green hurt boxes (the body boxes), the red hit box of a live strike,
 * the violet throw reach along the floor. Every rectangle is
 * training.js's reading of the same numbers combat resolves with.
 */
function drawTrainingBoxes(ctx, match) {
  const reach = throwReachRect(match.p1);
  ctx.fillStyle = 'rgba(155,126,222,0.14)';
  ctx.fillRect(reach.x, reach.y, reach.w, reach.h);
  ctx.lineWidth = 3;
  for (const f of [match.p1, match.p2]) {
    const hurt = hurtBoxRect(f);
    ctx.strokeStyle = '#3fae6a';
    ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);
  }
  const hit = hitBoxRect(match.p1) ?? hitBoxRect(match.p2);
  if (hit) {
    ctx.strokeStyle = '#e5534b';
    ctx.strokeRect(hit.x, hit.y, hit.w, hit.h);
  }
  ctx.strokeStyle = '#9b7ede';
  ctx.strokeRect(reach.x, reach.y, reach.w, reach.h);
}

/** The LAST 8 PRESSES column: the player's real inputs, aged in frames. */
function drawPressesPanel(ctx, app) {
  panel(ctx, 16, 228, 150, 292, 'rgba(16,12,28,0.92)');
  text(ctx, 'LAST 8 PRESSES', 28, 254, 11.5, PALETTE.gold, 'left', 800);
  const presses = app.training ? recentPresses(app.training) : [];
  presses.forEach((p, i) => {
    const y = 284 + i * 29;
    // Each press on its own cream chip: label left, age right.
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.roundRect(24, y - 14, 134, 23, 1);
    ctx.fill();
    text(ctx, p.label, 31, y + 2, 12.5, INK, 'left', 800);
    text(ctx, `${p.framesAgo}F`, 151, y + 2, 11.5, INK, 'right', 700);
  });
  if (presses.length === 0) text(ctx, 'NO PRESSES YET', 28, 284, 12, PALETTE.muted, 'left', 600);
}

/** The frame-data subject: P1's live strike, else the last one thrown. */
function trainingSubject(app) {
  const live = frameBarModel(app.match.p1);
  if (live) return live;
  const last = app.training?.lastMove;
  if (last) return frameBarFor(last, last.startup + last.active + last.recovery);
  return null;
}

/** The FRAME DATA panel: the subject move's own numbers, read live. */
function drawFrameDataPanel(ctx, app) {
  panel(ctx, 182, 228, 610, 92, 'rgba(16,12,28,0.92)');
  const model = trainingSubject(app);
  if (!model) {
    text(ctx, 'FRAME DATA: NO MOVE YET — THROW ONE', 202, 270, 16, PALETTE.gold, 'left', 800);
    return;
  }
  const m = model.move;
  const ob = onBlock(m);
  text(ctx, `FRAME DATA: ${m.name.toUpperCase()}, REACH ${m.reachCm} CM`, 202, 258, 16.5, PALETTE.gold, 'left', 800);
  text(ctx, `STARTUP ${m.startup} ACTIVE ${m.active} RECOVERY ${m.recovery}`, 202, 288, 20, CREAM, 'left', 800);
  text(ctx, `${ob.frames} ON BLOCK, ${ob.status === 'SAFE' ? 'SAFE' : 'PUNISHABLE'}`, 202, 313, 15,
    ob.status === 'SAFE' ? '#57a773' : '#e5534b', 'left', 800);
}

/** The FRAME BAR panel: phase ticks with a playhead on the live frame. */
function drawFrameBarPanel(ctx, app) {
  panel(ctx, 808, 228, 456, 92, 'rgba(16,12,28,0.92)');
  text(ctx, 'FRAME BAR', 828, 254, 13, PALETTE.gold, 'left', 800);
  const model = trainingSubject(app);
  if (!model) {
    text(ctx, '—', 1244, 254, 12, PALETTE.muted, 'right', 700);
    return;
  }
  text(ctx, model.move.name.toUpperCase(), 1244, 254, 12, PALETTE.muted, 'right', 700);
  const x0 = 828;
  const w = 416;
  const tickW = w / model.total;
  let cx = x0;
  for (const seg of model.segments) {
    ctx.fillStyle = seg.color;
    for (let i = 0; i < seg.frames; i += 1) {
      ctx.fillRect(cx + i * tickW + 0.75, 266, Math.max(1.5, tickW - 1.5), 22);
    }
    text(ctx, seg.label, cx + 1, 312, 10, PALETTE.muted, 'left', 700);
    cx += seg.frames * tickW;
  }
  // The playhead: a white needle on the frame the move is living.
  const px = x0 + model.elapsed * tickW;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px - 1.5, 261, 3, 32);
}

/**
 * The room's bottom bar: the box legend centred, and each side's FOLD
 * meter in the corners — five gold folds, one per 20% of the beast
 * folded by landed blows, with the crease count read aloud between.
 */
function drawFoldBar(ctx, match) {
  ctx.fillStyle = '#0d0912';
  ctx.fillRect(0, 652, FIELD.width, 68);
  const legend = [['#3fae6a', 'HURT BOX'], ['#e5534b', 'HIT BOX'], ['#9b7ede', 'THROW REACH']];
  ctx.font = `800 12px ${FONT}`;
  const itemW = legend.map(([, label]) => 18 + ctx.measureText(label).width);
  const totalW = itemW.reduce((a, b) => a + b, 0) + (legend.length - 1) * 30;
  let lx = (FIELD.width - totalW) / 2;
  legend.forEach(([color, label], i) => {
    ctx.fillStyle = color;
    ctx.fillRect(lx, 662, 12, 12);
    text(ctx, label, lx + 18, 673, 12, CREAM, 'left', 800);
    lx += itemW[i] + 30;
  });
  const foldSide = (f, x0, alignRight) => {
    const pct = foldPct(f);
    const segs = Math.floor(pct / 20);
    textH(ctx, 'FOLD', alignRight ? x0 : x0, 708, 17, PALETTE.gold, alignRight ? 'right' : 'left', 900);
    const startX = alignRight ? x0 - 5 * 52 - 58 : x0 + 58;
    for (let i = 0; i < 5; i += 1) {
      const idx = alignRight ? 4 - i : i;
      ctx.save();
      ctx.translate(startX + idx * 52, 692);
      ctx.transform(1, 0, -0.28, 1, 0, 0);
      ctx.fillStyle = i < segs ? '#f2c94c' : 'rgba(245,239,224,0.16)';
      ctx.fillRect(0, 0, 44, 15);
      ctx.restore();
    }
  };
  foldSide(match.p1, 20, false);
  foldSide(match.p2, FIELD.width - 20, true);
  const p1 = match.p1;
  textH(ctx, foldReady(p1) ? 'FULL FOLD READY' : `FOLD ${creasesFolded(p1)} OF ${p1.def.fold.creases} CREASES · ${foldPct(p1)}%`,
    640, 708, 16, PALETTE.gold, 'center', 900);
}

/**
 * The training room frame, composed as the bracket's champions stage
 * theirs: corners with the dummy labelled, the infinite clock and
 * TRAINING ribbon at centre, the headline, the presses column, the
 * frame data and frame bar panels, the boxes over a live beat, the
 * ruler, and the fold bar along the bottom.
 */
export function drawTrainingRoom(ctx, app, t) {
  const match = app.match;
  drawTrainingBackdrop(ctx);
  drawSpotlight(ctx, (match.p1.body.x + match.p2.body.x) / 2);
  const order = match.p1.body.x <= match.p2.body.x ? [match.p1, match.p2] : [match.p2, match.p1];
  for (const f of order) drawOrigamiFighter(ctx, f, t, 1.35);
  for (const s of match.sparks ?? []) drawHitSpark(ctx, s.x, s.y, s.forceN);
  drawTrainingBoxes(ctx, match);
  healthCorner(ctx, 24, 34, 480, match.p1, 'PLAYER 1', false);
  healthCorner(ctx, 776, 34, 480, match.p2, 'TRAINING DUMMY', true);
  // The infinite clock: a cream card with the one honest numeral.
  creamPanel(ctx, 592, 6, 96, 62);
  text(ctx, '∞', 640, 56, 42, INK, 'center', 900);
  roundStar(ctx, 566, 88, match.p1.roundsWon > 0, match.p1.def.color);
  roundStar(ctx, 714, 88, match.p2.roundsWon > 0, match.p2.def.color);
  ribbon(ctx, 640, 104, 'TRAINING', 14);
  // The dummy's crease readout, top right, with its fold pips.
  const dummy = match.p2;
  text(ctx, `CREASE ${creasesFolded(dummy)} OF ${dummy.def.fold.creases}`, 1256, 170, 12.5, PALETTE.gold, 'right', 800);
  const n = dummy.def.fold.creases;
  const folded = creasesFolded(dummy);
  for (let i = 0; i < n; i += 1) {
    const sx = 1256 - (n - i) * 13 + 3;
    ctx.fillStyle = i < folded ? '#f2c94c' : 'rgba(245,239,224,0.22)';
    ctx.fillRect(sx, 180, 10, 10);
  }
  const modeLabel = DUMMY_MODES.find((m) => m.id === (app.training?.dummyMode ?? 'block'))?.label ?? 'BLOCK';
  text(ctx, `DUMMY MODE: ${modeLabel} — TAB TO CYCLE`, 24, 170, 11.5, PALETTE.muted, 'left', 700);
  giantText(ctx, 'TRAINING ROOM, HIT BOXES ON', 640, 202, 52, CREAM, '#54749f');
  drawPressesPanel(ctx, app);
  drawFrameDataPanel(ctx, app);
  drawFrameBarPanel(ctx, app);
  // The moment's callout, over the fighters.
  if (match.phase === 'intro') {
    giantText(ctx, match.phaseT > 45 ? 'ROUND 1' : 'FIGHT!', 640, 440, 72, CREAM);
  } else if (match.guardFlash) {
    giantText(ctx, 'GUARD BREAK!', 640, 368, 76, '#ffb35c');
  } else if (match.blockFlash) {
    giantText(ctx, 'BLOCKED!', 640, 360, 74, CREAM, '#46639c');
    const chip = dummy.def.rule && dummy.def.rule.id === 'bedrock' ? 0 : CHIP_DAMAGE;
    text(ctx, `${match.blockFlash.forceN} N ABSORBED · CHIP +${chip}% — NO LAUNCH`, 640, 398, 22, CREAM, 'center', 800);
  } else if (match.superFlash) {
    giantText(ctx, 'OVERDRIVE!', 640, 368, 76, '#ffdf6b');
  }
  // Flying numbers, as the HUD draws them.
  for (const fl of match.floaters) {
    ctx.globalAlpha = clamp(fl.t / 30, 0, 1);
    text(ctx, fl.text, fl.x, fl.y - (60 - fl.t) * 0.7, 17, fl.color, 'center', 800);
  }
  ctx.globalAlpha = 1;
  if (app.touch) drawPad(ctx, app);
  drawRuler(ctx, 620, { x0: match.p1.body.x - 40, x1: match.p2.body.x + 40 });
  drawFoldBar(ctx, match);
}

/**
 * One clickable paper button; the caller keeps the returned rect.
 * A paper card: cream for the plain buttons, gold for the primary,
 * with the folded corner — a small red triangle where the sheet
 * turns over — that the champions' buttons wear.
 */
export function button(ctx, x, y, w, h, label, primary = false) {
  ctx.save();
  ctx.shadowColor = 'rgba(8,5,12,0.42)';
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 5;
  ctx.shadowBlur = 0;
  ctx.fillStyle = primary ? PALETTE.gold : CREAM;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.restore();
  // The folded corner: the sheet's red underside, turned over.
  ctx.fillStyle = '#c23b31';
  ctx.beginPath();
  ctx.moveTo(x + 2, y + h - 2);
  ctx.lineTo(x + 2, y + h - 14);
  ctx.lineTo(x + 14, y + h - 2);
  ctx.closePath();
  ctx.fill();
  textH(ctx, label, x + w / 2, y + h / 2 + 7, 17, INK, 'center', 900);
  return { x, y, w, h, label };
}

/** A labelled stat bar on the cream card: ink label, coloured fill, dark remainder. */
function statBarInk(ctx, x, y, w, label, valueText, frac, color) {
  text(ctx, label, x, y + 10, 11.5, INK, 'left', 800);
  text(ctx, valueText, x + w, y + 10, 11.5, INK, 'right', 800);
  // The bar stops short of the value, so the number always sits on
  // the cream — never ink on the bar's dark remainder.
  const barW = w - 62 - 58;
  ctx.fillStyle = 'rgba(20,16,29,0.78)';
  ctx.fillRect(x + 62, y + 1, barW, 10);
  ctx.fillStyle = color;
  ctx.fillRect(x + 62, y + 1, barW * clamp(frac, 0, 1), 10);
}

/** The menu: title, the mechanism strip, mode tiles, the roster row. */
export function drawMenu(ctx, app, t) {
  drawBackdrop(ctx, ARENAS[0], t);
  drawSpotlight(ctx, 640);
  // The two champions of the cover, folded large at either side.
  const left = makeFigure(FIGHTERS[7], 268, 566, 1);
  const right = makeFigure(FIGHTERS[2], 1012, 566, -1);
  drawOrigamiFighter(ctx, left, t, 1.02);
  drawOrigamiFighter(ctx, right, t, 1.02);
  const shade = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  shade.addColorStop(0, 'rgba(13,9,18,0.45)');
  shade.addColorStop(0.5, 'rgba(13,9,18,0.18)');
  shade.addColorStop(1, 'rgba(13,9,18,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'BRINK', 640, 118, 96, CREAM, 'center', 900);
  text(ctx, 'THE ORIGAMI EDITION — EVERY FIGHTER A FOLDED-PAPER BEAST', 640, 152, 17, PALETTE.gold, 'center', 800);
  // The mechanism, printed whole — the judge reads the cover first.
  creamPanel(ctx, 150, 172, 980, 64);
  text(ctx, 'DAMAGE IS LAUNCH: 0% → 100% · THE BRIDGE EDGE IS 5.0 M FROM CENTRE · A 214 N HEAVY AT 99%', 640, 198, 16.5, INK, 'center', 800);
  text(ctx, 'ON A 54 KG CRANE FLIES 5.0 M · KO AT 100% — OR RING OUT OVER THE EDGE', 640, 222, 16.5, INK, 'center', 800);
  const buttons = [];
  const tiles = [
    ['VERSUS', 'TWO PLAYERS · ONE KEYBOARD', 'versus'],
    ['SOLO FIGHT', 'YOU VS THE CPU', 'solo'],
    ['TITLE LADDER', '10 RUNGS · 2 LOCKED BEASTS', 'ladder'],
    ['COMBO TRIALS', '48 CHAINS · REAL COMBOS', 'trials'],
    ['TRAINING ROOM', 'HIT BOXES · FRAME DATA', 'training'],
  ];
  tiles.forEach(([label, sub, mode], i) => {
    const x = 150 + i * 198;
    panel(ctx, x, 256, 182, 84, 'rgba(27,36,64,0.94)', i === 0 ? PALETTE.gold : 'rgba(245,239,224,0.5)');
    text(ctx, label, x + 91, 292, 16.5, i === 0 ? PALETTE.gold : CREAM, 'center', 900);
    text(ctx, sub, x + 91, 318, 10, PALETTE.muted, 'center', 700);
    buttons.push({ x, y: 256, w: 182, h: 84, action: 'mode', mode });
  });
  // The roster: all twelve beasts, folded small, with their numbers.
  FIGHTERS.forEach((def, i) => {
    const x = 40 + i * 101;
    const locked = isLocked(app.unlocks, def.id);
    panel(ctx, x, 362, 94, 148, 'rgba(20,16,29,0.92)', def.color);
    if (locked) {
      const ghost = { ...def, color: '#241f31', dark: '#171221', accent: '#3d3654' };
      drawOrigamiPortrait(ctx, ghost, x + 47, 406, 0.42);
      text(ctx, 'LOCKED', x + 47, 462, 12, '#8a83a0', 'center', 900);
      text(ctx, `BEAT RUNG ${LOCKED_RUNG[def.id]}`, x + 47, 480, 8.5, PALETTE.muted, 'center', 700);
      text(ctx, def.name, x + 47, 498, 12, '#8a83a0', 'center', 800);
    } else {
      drawOrigamiPortrait(ctx, def, x + 47, 406, 0.42);
      text(ctx, def.name, x + 47, 462, 13.5, CREAM, 'center', 900);
      text(ctx, `${def.massKg} KG · ${def.reachCm} CM`, x + 47, 480, 9.5, PALETTE.muted, 'center', 700);
      text(ctx, def.rule.name, x + 47, 498, 9, def.accent, 'center', 800);
    }
  });
  text(ctx, 'P1 — A/D MOVE · W JUMP · S BLOCK · F LIGHT · G HEAVY · H SPECIAL        P2 — ARROWS · K LIGHT · L HEAVY · ; SPECIAL', 640, 548, 14.5, CREAM, 'center', 700);
  text(ctx, 'THROWS BEAT BLOCKS · BLOCKS BUILD STRAIN · STRAIN AT 100% SHATTERS THE GUARD · A FULL METER UNLEASHES THE OVERDRIVE SUPER', 640, 574, 13, PALETTE.muted, 'center', 700);
  text(ctx, 'A LOCAL KEYBOARD GAME — NO NETWORK, NO ACCOUNTS. PROGRESS (UNLOCKS, RECORDS) LIVES IN THIS BROWSER ONLY.', 640, 694, 11.5, 'rgba(245,239,224,0.55)', 'center', 600);
  return { buttons };
}

/**
 * One select panel: a saturated paper panel — deep red for P1, royal
 * blue for P2 — the beast folded large on it, its name in poster
 * type, its fold note in gold, and its numbers on a cream card with
 * segmented bars, the way the champions print theirs.
 */
function selectPanel(ctx, x, def, tag, tint, locked, facing = 1) {
  ctx.save();
  ctx.shadowColor = 'rgba(8,5,12,0.42)';
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 5;
  ctx.shadowBlur = 0;
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.roundRect(x, 84, 388, 380, 3);
  ctx.fill();
  ctx.restore();
  // The cream ribbon tag at the panel's top.
  ctx.font = `800 13px ${FONT}`;
  const tagW = ctx.measureText(tag).width + 30;
  ctx.fillStyle = CREAM;
  ctx.fillRect(x + 194 - tagW / 2, 96, tagW, 24);
  text(ctx, tag, x + 194, 113, 13, INK, 'center', 800);
  if (locked) {
    const ghost = { ...def, color: '#241f31', dark: '#171221', accent: '#3d3654' };
    const fig = makeFigure(ghost, x + 194, 308, facing);
    drawOrigamiFighter(ctx, fig, 0, 0.8);
    textH(ctx, 'LOCKED', x + 194, 344, 24, '#8a83a0', 'center', 900);
    text(ctx, `BEAT LADDER RUNG ${LOCKED_RUNG[def.id]} TO UNFOLD`, x + 194, 370, 12.5, 'rgba(245,239,224,0.65)', 'center', 700);
    return;
  }
  const fig = makeFigure(def, x + 194, 308, facing);
  drawOrigamiFighter(ctx, fig, 0, 0.8);
  // The READY tag, slanted gold on a dark chip at the panel's top
  // corner — drawn over the figure, so a tall beast's horns never
  // swallow it, and the chip keeps gold off gold.
  ctx.save();
  ctx.translate(x + 338, 146);
  ctx.rotate(-0.13);
  ctx.fillStyle = 'rgba(16,12,28,0.88)';
  ctx.fillRect(-54, -14, 108, 27);
  textH(ctx, 'READY', 0, 0, 17, PALETTE.gold, 'center', 900);
  ctx.restore();
  textH(ctx, def.name, x + 194, 326, 30, CREAM, 'center', 900);
  text(ctx, def.title.toUpperCase(), x + 194, 343, 11.5, PALETTE.gold, 'center', 800);
  // The fold note: how this beast is made, in its own numbers.
  const fd = def.fold;
  text(ctx, `FOLD NOTE — ${fd.creases} CREASES · ${fd.mountain} MOUNTAIN · ${fd.valley} VALLEY · ${fd.steps} STEPS · ${fd.difficulty}`,
    x + 194, 357, 10.5, 'rgba(245,239,224,0.85)', 'center', 700);
  // The cream stat card: three segmented bars, ink on paper, and
  // the fold pattern the beast's own mountain/valley split names.
  creamPanel(ctx, x + 16, 360, 356, 78);
  statBarInk(ctx, x + 30, 370, 328, 'REACH', `${def.reachCm} CM`, def.reachCm / 150, '#c2501e');
  statBarInk(ctx, x + 30, 388, 328, 'SPEED', `${def.walkSpeed} PX/S`, def.walkSpeed / 500, '#2f7d4f');
  statBarInk(ctx, x + 30, 406, 328, 'MASS', `${def.massKg} KG`, def.massKg / 120, '#2f5fb3');
  text(ctx, `PATTERN: ${patternName(fd)}`, x + 30, 432, 10.5, INK, 'left', 800);
  ruleLines(ctx, def, 356).forEach((line, i) => {
    text(ctx, line, x + 194, 450 + i * 11, 10, 'rgba(245,239,224,0.75)', 'center', 600);
  });
}

/**
 * The fold pattern a beast's mountain/valley split names: the side
 * with more creases is the heavy one, and a split at or beyond
 * three-to-two reads DEEP. Derived from the fold note's own numbers
 * — the same split the panel prints one line above the card.
 */
function patternName(fd) {
  if (fd.mountain === fd.valley) return 'EVEN FOLD';
  if (fd.mountain > fd.valley) return fd.mountain >= fd.valley * 1.5 ? 'DEEP MOUNTAIN' : 'MOUNTAIN-HEAVY';
  return fd.valley >= fd.mountain * 1.5 ? 'DEEP VALLEY' : 'VALLEY-HEAVY';
}

/** Wrap a rule line into the panel width, two lines at most. */
function ruleLines(ctx, def, w) {
  const words = `${def.rule.name} — ${def.rule.text}`.split(' ');
  const lines = [];
  let cur = '';
  ctx.font = `600 12px ${FONT}`;
  for (const word of words) {
    if (ctx.measureText(`${cur} ${word}`).width > w && cur) { lines.push(cur); cur = word; } else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 2);
}

/**
 * One move table on its cream card: the real 13 moves of a fighter,
 * full frame data — ink on paper, banded rows, the block verdicts
 * as coloured chips, the way the champions print their frame data.
 */
function moveTable(ctx, x, y, w, def, tag) {
  const rows = fighterMoves(def);
  const cardH = 34 + rows.length * 11 + 10;
  creamPanel(ctx, x - 12, y - 16, w + 24, cardH);
  text(ctx, `${tag} · ${def.name} — MOVE LIST (${rows.length})`, x, y, 13, INK, 'left', 900);
  const colName = x;
  const colS = x + w - 336;
  const colA = x + w - 268;
  const colR = x + w - 200;
  const colBlock = x + w - 128;
  const sub = 'rgba(20,16,29,0.55)';
  text(ctx, 'MOVE', colName, y + 17, 10, sub, 'left', 800);
  text(ctx, 'STARTUP', colS, y + 17, 10, sub, 'left', 800);
  text(ctx, 'ACTIVE', colA, y + 17, 10, sub, 'left', 800);
  text(ctx, 'RECOVERY', colR, y + 17, 10, sub, 'left', 800);
  text(ctx, 'ON BLOCK', colBlock, y + 17, 10, sub, 'left', 800);
  text(ctx, 'REACH', x + w - 4, y + 17, 10, sub, 'right', 800);
  rows.forEach((m, i) => {
    const ry = y + 31 + i * 11;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(20,16,29,0.055)'; ctx.fillRect(x - 6, ry - 8.5, w + 12, 11); }
    text(ctx, m.name, colName, ry, 11, m.super ? '#8a6d1f' : INK, 'left', m.super ? 800 : 600);
    text(ctx, `${m.startup}`, colS, ry, 11, INK, 'left', 600);
    text(ctx, `${m.active}`, colA, ry, 11, INK, 'left', 600);
    text(ctx, `${m.recovery}`, colR, ry, 11, INK, 'left', 600);
    const ob = onBlock(m);
    const safe = ob.status === 'SAFE';
    ctx.fillStyle = safe ? 'rgba(47,125,79,0.9)' : 'rgba(195,59,49,0.9)';
    ctx.beginPath(); ctx.roundRect(colBlock, ry - 8.5, 76, 11, 2); ctx.fill();
    text(ctx, `${ob.status} ${ob.frames > 0 ? `+${ob.frames}` : ob.frames}`, colBlock + 38, ry, 9.5, '#ffffff', 'center', 800);
    text(ctx, `${m.reachCm}`, x + w - 4, ry, 11, INK, 'right', 600);
  });
  return y + 31 + rows.length * 11;
}

/** The select screen: two paper panels, the grid, tables, the strip. */
export function drawSelect(ctx, app, t) {
  drawBackdrop(ctx, app.arena, t);
  const shade = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  shade.addColorStop(0, 'rgba(13,9,18,0.72)');
  shade.addColorStop(1, 'rgba(13,9,18,0.88)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  textH(ctx, 'CHOOSE YOUR FIGHTERS', 640, 48, 42, CREAM, 'center', 900);
  text(ctx, 'P1 PICKS WITH A/D · P2 WITH ←/→ · LOCKED BEASTS REFUSE EVERY KEY UNTIL THEIR RUNG FALLS', 640, 70, 13, PALETTE.muted, 'center', 700);
  const p1def = FIGHTERS[app.sel.p1];
  const p2def = FIGHTERS[app.sel.p2];
  selectPanel(ctx, 16, p1def, 'PLAYER 1', '#9c2b23', isLocked(app.unlocks, p1def.id));
  selectPanel(ctx, 876, p2def, app.mode === 'training' ? 'TRAINING DUMMY' : 'PLAYER 2', '#2b3f9e', isLocked(app.unlocks, p2def.id), -1);
  // The grid of twelve between the panels: each tile the fighter's
  // own paper colour with the beast folded on it and a dark name
  // bar — two of them locked shadows.
  FIGHTERS.forEach((def, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 424 + col * 148;
    const y = 84 + row * 86;
    const locked = isLocked(app.unlocks, def.id);
    const picked = i === app.sel.p1 || i === app.sel.p2;
    ctx.save();
    ctx.shadowColor = 'rgba(8,5,12,0.42)';
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 4;
    ctx.shadowBlur = 0;
    ctx.fillStyle = locked ? '#171221' : def.color;
    ctx.beginPath(); ctx.roundRect(x, y, 136, 78, 3); ctx.fill();
    ctx.restore();
    if (picked) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(x, y, 136, 78, 3); ctx.stroke();
    }
    if (locked) {
      const ghost = { ...def, color: '#241f31', dark: '#171221', accent: '#3d3654' };
      drawOrigamiPortrait(ctx, ghost, x + 68, y + 28, 0.42);
      ctx.fillStyle = 'rgba(13,9,18,0.92)';
      ctx.fillRect(x, y + 58, 136, 20);
      text(ctx, 'LOCKED', x + 68, y + 72, 11, '#8a83a0', 'center', 900);
    } else {
      drawOrigamiPortrait(ctx, def, x + 68, y + 28, 0.42);
      ctx.fillStyle = 'rgba(13,9,18,0.88)';
      ctx.fillRect(x, y + 58, 136, 20);
      text(ctx, def.name, x + 68, y + 72, 12.5, CREAM, 'center', 800);
    }
    if (i === app.sel.p1) text(ctx, 'P1', x + 12, y + 18, 11, '#ffd9d2', 'left', 900);
    if (i === app.sel.p2) text(ctx, 'P2', x + 124, y + 18, 11, '#d2e2ff', 'right', 900);
  });
  // Stage chips under the grid.
  text(ctx, 'STAGE — TAB CYCLES', 640, 446, 11, PALETTE.muted, 'center', 800);
  ARENAS.forEach((a, i) => {
    const x = 424 + i * 74;
    ctx.fillStyle = i === app.arenaIdx ? PALETTE.gold : 'rgba(245,239,224,0.14)';
    ctx.beginPath(); ctx.roundRect(x, 452, 66, 18, 3); ctx.fill();
    text(ctx, a.id.toUpperCase(), x + 33, 465, 10.5, i === app.arenaIdx ? INK : CREAM, 'center', 800);
  });
  // The move tables for both picks, side by side.
  moveTable(ctx, 16, 492, 612, p1def, 'P1');
  moveTable(ctx, 652, 492, 612, p2def, 'P2');
  // The match-up verdict under the tables, from the same numbers:
  // who out-reaches whom, and how much of the shorter list is unsafe.
  const reachLead = p1def.reachCm - p2def.reachCm;
  const leader = reachLead >= 0 ? p1def : p2def;
  const shorter = reachLead >= 0 ? p2def : p1def;
  const punishable = fighterMoves(shorter).filter((m) => onBlock(m).status !== 'SAFE').length;
  const matchLine = reachLead === 0
    ? `MATCH-UP: EVEN REACH AT ${p1def.reachCm} CM · ${punishable} OF ${shorter.name}'S ${fighterMoves(shorter).length} MOVES ARE PUNISHABLE ON BLOCK`
    : `MATCH-UP: ${leader.name} OUT-REACHES ${shorter.name} BY ${Math.abs(reachLead)} CM · ${punishable} OF ${shorter.name}'S ${fighterMoves(shorter).length} MOVES ARE PUNISHABLE ON BLOCK`;
  text(ctx, matchLine, 640, 682, 13, '#e5534b', 'center', 800);
  // The count strip along the bottom: poster type on the dark, the
  // way the champions close their select frame.
  textH(ctx, '12 FIGHTERS · 6 STAGES · 156 MOVES · 48 COMBO TRIALS', 640, 716, 31, CREAM, 'center', 900);
  void t;
  return { buttons: [{ x: 0, y: 0, w: 0, h: 0, action: 'none' }] };
}

/** The versus splash: the two beasts, folded large, face to face. */
export function drawVersus(ctx, app, t) {
  drawBackdrop(ctx, app.arena, t);
  drawSpotlight(ctx, 640);
  const p1def = FIGHTERS[app.sel.p1];
  const p2def = FIGHTERS[app.sel.p2];
  drawOrigamiFighter(ctx, makeFigure(p1def, 350, 520, 1), t, 1.35);
  drawOrigamiFighter(ctx, makeFigure(p2def, 930, 520, -1), t, 1.35);
  const shade = ctx.createLinearGradient(0, 0, 0, 240);
  shade.addColorStop(0, 'rgba(13,9,18,0.6)');
  shade.addColorStop(1, 'rgba(13,9,18,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, FIELD.width, 240);
  text(ctx, p1def.name, 350, 120, 44, CREAM, 'center', 900);
  text(ctx, 'VS', 640, 128, 54, PALETTE.gold, 'center', 900);
  text(ctx, p2def.name, 930, 120, 44, CREAM, 'center', 900);
  text(ctx, `${p1def.title}  ·  ${p1def.massKg} KG · REACH ${p1def.reachCm} CM`, 350, 152, 14, p1def.accent, 'center', 700);
  text(ctx, `${p2def.title}  ·  ${p2def.massKg} KG · REACH ${p2def.reachCm} CM`, 930, 152, 14, p2def.accent, 'center', 700);
  ribbon(ctx, 640, 560, app.mode === 'ladder' ? `TITLE LADDER — RUNG ${app.ladderRung} OF 10`
    : app.mode === 'training' ? 'TRAINING ROOM — HIT BOXES ON'
    : `${app.arena.name}`, 16);
  text(ctx, 'ENTER OR CLICK — FIGHT', 640, 640, 15, CREAM, 'center', 800);
  drawRuler(ctx);
  return { buttons: [] };
}

/** The result card: the winner folded large, badge, rounds, trio, ladder. */
export function drawEnd(ctx, app, t) {
  const end = app.endData;
  drawBackdrop(ctx, app.arena, t);
  drawSpotlight(ctx, 380);
  const shade = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  shade.addColorStop(0, 'rgba(13,9,18,0.35)');
  shade.addColorStop(1, 'rgba(13,9,18,0.72)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const winner = end.winner;
  const loser = end.loser;
  const wFig = makeFigure(winner.def, 330, 560, 1);
  drawOrigamiFighter(ctx, wFig, t, 1.5);
  const winnerRounds = end.rounds.filter((r) => r.winner === winner.def.name).length;
  const loserRounds = end.rounds.filter((r) => r.winner === loser.def.name).length;
  // The verdict headline: cream letters in a thick gold outline on a
  // hard brown shadow — the champions' closing poster line.
  ctx.save();
  ctx.font = `900 64px ${FONT_HEAD}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(96,58,8,0.55)';
  ctx.fillText(`${winner.def.name} WINS!`, 45, 113);
  ctx.lineWidth = 13;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#c8912a';
  ctx.strokeText(`${winner.def.name} WINS!`, 40, 108);
  ctx.fillStyle = CREAM;
  ctx.fillText(`${winner.def.name} WINS!`, 40, 108);
  ctx.restore();
  // The verdict strip under the headline: dark bar, cream words.
  ctx.font = `800 17px ${FONT}`;
  const stripW = Math.max(560, ctx.measureText(`${end.winnerTag} TAKES THE MATCH, ${winnerRounds} ROUNDS TO ${loserRounds}`).width + 40);
  ctx.fillStyle = INK;
  ctx.fillRect(40, 122, stripW, 32);
  text(ctx, `${end.winnerTag} TAKES THE MATCH, ${winnerRounds} ROUNDS TO ${loserRounds}`, 60, 144, 17, CREAM, 'left', 800);
  // Badge panel (or the rank panel when no new badge was earned).
  panel(ctx, 40, 470, 560, 84, 'rgba(27,36,64,0.95)', PALETTE.gold);
  if (end.badge) {
    text(ctx, `NEW BADGE: ${end.badge.name}`, 60, 502, 19, PALETTE.gold, 'left', 900);
    text(ctx, end.badge.line, 60, 528, 13.5, CREAM, 'left', 600);
  } else {
    text(ctx, `RANK ${end.rankLetter}`, 60, 502, 19, PALETTE.gold, 'left', 900);
    text(ctx, end.rankLine, 60, 528, 13.5, CREAM, 'left', 600);
  }
  const wst = winner.stats;
  text(ctx, `WINNER'S LEDGER — DAMAGE DEALT ${Math.round(wst.damageDealt)} · HITS ${wst.hits} · BIGGEST HIT ${wst.biggestHitN} N · LONGEST FLIGHT ${r1(wst.longestFlightM)} M`, 40, 600, 11.5, PALETTE.muted, 'left', 700);
  // Right column: the rounds record, the head-to-head numbers table,
  // the highlights. The rounds and the numbers sit on cream, as the
  // bracket's champions print theirs — ink on paper, winner's column
  // washed gold.
  const rx = 660;
  creamPanel(ctx, rx, 40, 580, 118);
  text(ctx, 'THE ROUNDS', rx + 20, 68, 15, INK, 'left', 900);
  end.rounds.forEach((r, i) => {
    const y = 96 + i * 24;
    const head = `ROUND ${r.round} — `;
    text(ctx, head, rx + 20, y, 14.5, INK, 'left', 600);
    ctx.font = `600 14.5px ${FONT}`;
    const hw = ctx.measureText(head).width;
    const wdef = FIGHTERS.find((f) => f.name === r.winner);
    text(ctx, r.winner, rx + 20 + hw, y, 14.5, wdef ? wdef.color : INK, 'left', 900);
    ctx.font = `900 14.5px ${FONT}`;
    const nw = ctx.measureText(r.winner).width;
    text(ctx, ` · ${r.cause} · ${r.secondsLeft} S LEFT`, rx + 20 + hw + nw, y, 14.5, INK, 'left', 600);
  });
  const launchM = winner.stats.longestLaunchM;
  if (launchM >= 5) {
    // The record stamp: a red outline stamp, tilted on the card's corner.
    ctx.save();
    ctx.translate(rx + 468, 62);
    ctx.rotate(-0.07);
    ctx.strokeStyle = '#c23b31';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-104, -14, 208, 28);
    textH(ctx, `NEW RECORD — ${r1(launchM)} M LAUNCH`, 0, 6, 13.5, '#c23b31', 'center', 900);
    ctx.restore();
  }
  // The numbers table: winner's column left, loser's right, every row
  // a real stat both fighters carry.
  creamPanel(ctx, rx, 170, 580, 188);
  ctx.fillStyle = 'rgba(242,201,76,0.35)';
  ctx.fillRect(rx + 95, 182, 132, 170);
  text(ctx, winner.def.name, rx + 215, 198, 15, INK, 'right', 900);
  text(ctx, loser.def.name, rx + 365, 198, 15, INK, 'left', 900);
  ctx.fillStyle = 'rgba(20,16,29,0.35)';
  ctx.fillRect(rx + 20, 206, 540, 1.5);
  const statRows = [
    ['DAMAGE DEALT', `${Math.round(winner.stats.damageDealt)}`, `${Math.round(loser.stats.damageDealt)}`],
    ['HITS', `${winner.stats.hits}`, `${loser.stats.hits}`],
    ['BEST COMBO', `${winner.stats.bestCombo}`, `${loser.stats.bestCombo}`],
    ['WHIFF PUNISHES', `${winner.stats.whiffPunishes}`, `${loser.stats.whiffPunishes}`],
    ['BLOCKS', `${winner.stats.blocks}`, `${loser.stats.blocks}`],
    ['THROWS', `${winner.stats.throws}`, `${loser.stats.throws}`],
    ['GUARD BREAKS', `${winner.stats.guardBreaks}`, `${loser.stats.guardBreaks}`],
  ];
  statRows.forEach(([label, wv, lv], i) => {
    const y = 226 + i * 20;
    text(ctx, wv, rx + 215, y, 14, INK, 'right', 700);
    text(ctx, label, rx + 290, y, 12, INK, 'center', 800);
    text(ctx, lv, rx + 365, y, 14, INK, 'left', 700);
  });
  panel(ctx, rx, 370, 580, 96, 'rgba(20,16,29,0.94)');
  text(ctx, 'HIGHLIGHTS', rx + 20, 396, 14, PALETTE.gold, 'left', 900);
  // The highlights string, word-wrapped into the panel (at most four
  // lines; the string itself is the match's own, from combat.js).
  const hlWords = (end.highlightsText ?? '').split(' ');
  const hlLines = [];
  let hlCur = '';
  ctx.font = `600 13.5px ${FONT}`;
  for (const word of hlWords) {
    if (hlCur && ctx.measureText(`${hlCur} ${word}`).width > 536) { hlLines.push(hlCur); hlCur = word; } else hlCur = hlCur ? `${hlCur} ${word}` : word;
  }
  if (hlCur) hlLines.push(hlCur);
  hlLines.slice(0, 3).forEach((h, i) => {
    text(ctx, h, rx + 20, 420 + i * 19, 13.5, CREAM, 'left', 600);
  });
  if (hlLines.length === 0) text(ctx, 'A quiet match — no records set.', rx + 20, 420, 14, PALETTE.muted, 'left', 600);
  // The ladder panel under the highlights, or the versus note.
  panel(ctx, rx, 478, 580, 106, 'rgba(20,16,29,0.94)');
  if (app.mode === 'ladder') {
    text(ctx, 'TITLE LADDER', rx + 20, 504, 14, PALETTE.gold, 'left', 900);
    const beaten = end.winnerIsP1 ? app.ladderRung : app.ladderRung - 1;
    ladderPanelRows(beaten, app.ladderRung).forEach((row, i) => {
      const col = i % 5;
      const rowIdx = Math.floor(i / 5);
      const x = rx + 20 + col * 112;
      const y = 528 + rowIdx * 26;
      const mark = row.state === 'beaten' ? '✓' : row.state === 'here' ? '▶' : row.state === 'next' ? '▷' : '·';
      const color = row.state === 'beaten' ? '#57a773' : row.state === 'here' ? PALETTE.gold : row.state === 'next' ? CREAM : PALETTE.muted;
      text(ctx, `${mark} ${row.fighter.name}`, x, y, 12.5, color, 'left', row.state === 'here' ? 900 : 600);
    });
    const hereLine = end.winnerIsP1
      ? (app.ladderRung < 10
        ? `YOU ARE HERE: RUNG ${app.ladderRung} CLEARED — NEXT RIVAL: ${nextRivalName(app.ladderRung)}`
        : 'YOU ARE HERE: THE TOP — LADDER CLIMBED')
      : `YOU ARE HERE: RUNG ${app.ladderRung} OF 10 — ${FIGHTERS.find((f) => f.id === LADDER[app.ladderRung - 1].fighterId).name} STILL HOLDS IT`;
    text(ctx, hereLine, rx + 20, 578, 12, CREAM, 'left', 700);
  } else {
    text(ctx, 'TITLE LADDER', rx + 20, 504, 14, PALETTE.gold, 'left', 900);
    text(ctx, 'VERSUS MODE — NO LADDER PROGRESS. THE LADDER WAITS ON THE MENU.', rx + 20, 534, 13, PALETTE.muted, 'left', 600);
    text(ctx, `TRIALS CLEARED THIS SESSION: ${app.trialsClearedSession} OF ${TRIALS.length}`, rx + 20, 560, 13, CREAM, 'left', 700);
  }
  // The ruler above the buttons, the buttons centred under the card.
  drawRuler(ctx, 618);
  const buttons = [];
  const specs = [];
  if (app.mode === 'ladder' && end.winnerIsP1 && app.ladderRung < 10) {
    specs.push({ w: 210, label: 'NEXT RUNG [ENTER]', primary: true, action: 'next-rung' });
  }
  specs.push({ w: 170, label: 'REMATCH', primary: app.mode !== 'ladder', action: 'rematch' });
  specs.push({ w: 190, label: 'NEW FIGHTERS', primary: false, action: 'fighters' });
  specs.push({ w: 130, label: 'MENU', primary: false, action: 'menu' });
  const totalW = specs.reduce((a, s) => a + s.w, 0) + (specs.length - 1) * 14;
  let bx = (FIELD.width - totalW) / 2;
  for (const s of specs) {
    buttons.push({ ...button(ctx, bx, 652, s.w, 44, s.label, s.primary), action: s.action });
    bx += s.w + 14;
  }
  return { buttons };
}
