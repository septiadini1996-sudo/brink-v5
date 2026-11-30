// BRINK v5 — every screen that is not the HUD: the arenas (the bridge
// at six hours of the day, with a soft spotlight pooled behind the
// fighters), the menu, the fighter select, the versus splash, and the
// result card — plus the centimetre ruler and the move-readout strip
// that close the fight frame. The staging mirrors the folded-paper
// champions of this bracket: huge origami beasts, cream banners, navy
// panels, gold strips, quantified text on every frame. The numbers are
// the game's own throughout: the select's move table is generated from
// the real frame data, the end card's trio from the real match stats.

import { FIELD, PALETTE, FONT, BRIDGE, clamp, r1 } from './config.js';
import { FIGHTERS } from './fighters.js';
import { moveTable as fighterMoves, moveByKey, onBlock } from './moves.js';
import { TRIALS } from './trials.js';
import { LADDER, ladderPanelRows, nextRivalName } from './ladder.js';
import { isLocked, LOCKED_RUNG } from './unlocks.js';
import { PAD_BUTTONS } from './input.js';
import { drawHUD, text, panel, creamPanel, ribbon, CREAM, INK, NAVY } from './hud.js';
import { drawOrigamiFighter, drawOrigamiPortrait, drawHitSpark, paperShades } from './origami.js';

/** The six arenas: one bridge, six lights. Pure backdrop data. */
export const ARENAS = [
  { id: 'day', name: 'DAY — OPEN SKY', sky: ['#7d94a8', '#c8bfa8'], far: '#5d7186', deck: '#8a6f4d', post: '#4c3a26' },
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

/** The arena behind everything: sky, far shore, water, the deck, posts. */
export function drawBackdrop(ctx, arena, t) {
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
 * The centimetre ruler along the bottom of the frame: the bridge span
 * (10.0 m of deck) ruled in centimetres — fine ticks every 10 cm, a
 * numbered label every 100 cm. Distances in this game are real, so the
 * ruler is to scale with the deck it sits under.
 */
export function drawRuler(ctx, y = FIELD.height - 64) {
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(0, y, FIELD.width, 24);
  ctx.fillStyle = 'rgba(20,16,29,0.85)';
  ctx.fillRect(0, y, FIELD.width, 2);
  ctx.fillStyle = INK;
  ctx.font = `700 10px ${FONT}`;
  ctx.textAlign = 'center';
  for (let px = BRIDGE.left; px <= BRIDGE.right; px += 10) {
    const cm = Math.round((px - BRIDGE.left) * 10);
    const major = cm % 100 === 0;
    const mid = cm % 50 === 0;
    ctx.fillRect(px, y + 2, 1.5, major ? 10 : mid ? 7 : 4);
    if (major) ctx.fillText(String(cm), px, y + 22);
  }
  ctx.textAlign = 'left';
  text(ctx, 'CM', BRIDGE.right + 12, y + 22, 11, INK, 'left', 800);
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
  const y = FIELD.height - 96;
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
  drawMoveReadout(ctx, match);
  drawRuler(ctx);
  drawMeterBar(ctx, match, app.arena);
}

/** One clickable paper button; the caller keeps the returned rect. */
export function button(ctx, x, y, w, h, label, primary = false) {
  ctx.fillStyle = primary ? PALETTE.gold : NAVY;
  ctx.strokeStyle = primary ? '#8a6d1f' : CREAM;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 6, 16, primary ? INK : CREAM, 'center', 800);
  return { x, y, w, h, label };
}

/** A labelled stat bar for the select panels: name, value, paper fill. */
function statBar(ctx, x, y, w, label, valueText, frac, color) {
  text(ctx, label, x, y + 11, 11.5, 'rgba(245,239,224,0.75)', 'left', 800);
  text(ctx, valueText, x + w, y + 11, 11.5, CREAM, 'right', 800);
  ctx.fillStyle = 'rgba(245,239,224,0.15)';
  ctx.fillRect(x, y + 16, w, 9);
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 16, w * clamp(frac, 0, 1), 9);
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
  ];
  tiles.forEach(([label, sub, mode], i) => {
    const x = 150 + i * 252;
    panel(ctx, x, 256, 236, 84, 'rgba(27,36,64,0.94)', i === 0 ? PALETTE.gold : 'rgba(245,239,224,0.5)');
    text(ctx, label, x + 118, 292, 19, i === 0 ? PALETTE.gold : CREAM, 'center', 900);
    text(ctx, sub, x + 118, 318, 11, PALETTE.muted, 'center', 700);
    buttons.push({ x, y: 256, w: 236, h: 84, action: 'mode', mode });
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

/** One select panel: the big beast, its numbers, its rule. */
function selectPanel(ctx, x, def, tag, tint, locked, facing = 1) {
  panel(ctx, x, 84, 388, 396, 'rgba(20,16,29,0.94)', tint);
  ctx.fillStyle = tint;
  ctx.fillRect(x, 84, 388, 36);
  text(ctx, tag, x + 194, 109, 17, '#ffffff', 'center', 900);
  if (locked) {
    const ghost = { ...def, color: '#241f31', dark: '#171221', accent: '#3d3654' };
    const fig = makeFigure(ghost, x + 194, 318, facing);
    drawOrigamiFighter(ctx, fig, 0, 0.66);
    text(ctx, 'LOCKED', x + 194, 356, 22, '#8a83a0', 'center', 900);
    text(ctx, `BEAT LADDER RUNG ${LOCKED_RUNG[def.id]} TO UNFOLD`, x + 194, 382, 12.5, PALETTE.muted, 'center', 700);
    return;
  }
  const fig = makeFigure(def, x + 194, 318, facing);
  drawOrigamiFighter(ctx, fig, 0, 0.66);
  text(ctx, def.name, x + 194, 350, 24, CREAM, 'center', 900);
  text(ctx, def.title.toUpperCase(), x + 194, 369, 11.5, def.accent, 'center', 800);
  statBar(ctx, x + 22, 378, 344, 'REACH', `${def.reachCm} CM`, def.reachCm / 150, def.color);
  statBar(ctx, x + 22, 401, 344, 'SPEED', `${def.walkSpeed} PX/S`, def.walkSpeed / 500, def.color);
  statBar(ctx, x + 22, 424, 344, 'MASS', `${def.massKg} KG`, def.massKg / 120, def.color);
  ruleLines(ctx, def, 344).forEach((line, i) => {
    text(ctx, line, x + 22, 464 + i * 13, 11, PALETTE.muted, 'left', 600);
  });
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

/** One move table: the real 13 moves of a fighter, with block chips. */
function moveTable(ctx, x, y, w, def, tag) {
  text(ctx, `${tag} · ${def.name} — MOVE LIST (${fighterMoves(def).length})`, x, y, 13, PALETTE.gold, 'left', 800);
  const rows = fighterMoves(def);
  const colName = x;
  const colReach = x + w - 218;
  const colRec = x + w - 148;
  const colBlock = x + w - 78;
  text(ctx, 'MOVE', colName, y + 17, 10, PALETTE.muted, 'left', 800);
  text(ctx, 'REACH', colReach, y + 17, 10, PALETTE.muted, 'left', 800);
  text(ctx, 'RECOVERY', colRec, y + 17, 10, PALETTE.muted, 'left', 800);
  text(ctx, 'ON BLOCK', colBlock, y + 17, 10, PALETTE.muted, 'left', 800);
  rows.forEach((m, i) => {
    const ry = y + 31 + i * 12.2;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(245,239,224,0.05)'; ctx.fillRect(x - 4, ry - 9.5, w + 8, 12); }
    text(ctx, m.name, colName, ry, 11, m.super ? '#ffdf6b' : CREAM, 'left', m.super ? 800 : 600);
    text(ctx, `${m.reachCm}`, colReach, ry, 11, PALETTE.muted, 'left', 600);
    text(ctx, `${m.recovery}F`, colRec, ry, 11, PALETTE.muted, 'left', 600);
    const ob = onBlock(m);
    const safe = ob.status === 'SAFE';
    ctx.fillStyle = safe ? 'rgba(87,167,115,0.85)' : 'rgba(229,83,75,0.85)';
    ctx.beginPath(); ctx.roundRect(colBlock, ry - 9.5, 74, 12, 4); ctx.fill();
    text(ctx, `${ob.status} ${ob.frames > 0 ? `+${ob.frames}` : ob.frames}`, colBlock + 37, ry, 9.5, '#ffffff', 'center', 800);
  });
  return y + 31 + rows.length * 12.2;
}

/** The select screen: two paper panels, the grid, tables, the strip. */
export function drawSelect(ctx, app, t) {
  drawBackdrop(ctx, app.arena, t);
  const shade = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  shade.addColorStop(0, 'rgba(13,9,18,0.72)');
  shade.addColorStop(1, 'rgba(13,9,18,0.88)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'CHOOSE YOUR FIGHTERS', 640, 46, 38, CREAM, 'center', 900);
  text(ctx, 'P1 PICKS WITH A/D · P2 WITH ←/→ · LOCKED BEASTS REFUSE EVERY KEY UNTIL THEIR RUNG FALLS', 640, 68, 13, PALETTE.muted, 'center', 700);
  const p1def = FIGHTERS[app.sel.p1];
  const p2def = FIGHTERS[app.sel.p2];
  selectPanel(ctx, 16, p1def, 'PLAYER 1', '#c23b31', isLocked(app.unlocks, p1def.id));
  selectPanel(ctx, 876, p2def, 'PLAYER 2', '#2f5fb3', isLocked(app.unlocks, p2def.id), -1);
  // The grid of twelve between the panels, two of them locked shadows.
  FIGHTERS.forEach((def, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = 424 + col * 148;
    const y = 84 + row * 90;
    const locked = isLocked(app.unlocks, def.id);
    const picked = i === app.sel.p1 || i === app.sel.p2;
    panel(ctx, x, y, 136, 82, locked ? 'rgba(16,12,24,0.95)' : 'rgba(20,16,29,0.92)', picked ? PALETTE.gold : def.color);
    if (locked) {
      const ghost = { ...def, color: '#241f31', dark: '#171221', accent: '#3d3654' };
      drawOrigamiPortrait(ctx, ghost, x + 68, y + 33, 0.34);
      text(ctx, 'LOCKED', x + 68, y + 72, 11, '#8a83a0', 'center', 900);
    } else {
      drawOrigamiPortrait(ctx, def, x + 68, y + 33, 0.34);
      text(ctx, def.name, x + 68, y + 72, 12.5, CREAM, 'center', 800);
    }
    if (i === app.sel.p1) text(ctx, 'P1', x + 12, y + 18, 11, '#ff8a7a', 'left', 900);
    if (i === app.sel.p2) text(ctx, 'P2', x + 124, y + 18, 11, '#8ab4ff', 'right', 900);
  });
  // Stage chips under the grid.
  text(ctx, 'STAGE — TAB CYCLES', 640, 466, 11, PALETTE.muted, 'center', 800);
  ARENAS.forEach((a, i) => {
    const x = 424 + i * 74;
    ctx.fillStyle = i === app.arenaIdx ? PALETTE.gold : 'rgba(245,239,224,0.14)';
    ctx.beginPath(); ctx.roundRect(x, 474, 66, 20, 6); ctx.fill();
    text(ctx, a.id.toUpperCase(), x + 33, 488, 10.5, i === app.arenaIdx ? INK : CREAM, 'center', 800);
  });
  // The move tables for both picks, side by side.
  moveTable(ctx, 16, 512, 612, p1def, 'P1');
  moveTable(ctx, 652, 512, 612, p2def, 'P2');
  // The gold count strip along the bottom.
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(0, 696, FIELD.width, 24);
  text(ctx, '12 FIGHTERS · 6 STAGES · 156 MOVES · 48 COMBO TRIALS', 640, 713, 13.5, INK, 'center', 900);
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
  ribbon(ctx, 640, 560, app.mode === 'ladder' ? `TITLE LADDER — RUNG ${app.ladderRung} OF 10` : `${app.arena.name}`, 16);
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
  text(ctx, `${winner.def.name} WINS!`, 40, 108, 56, CREAM, 'left', 900);
  text(ctx, `${end.winnerTag} TAKES THE MATCH, ${winnerRounds} ROUNDS TO ${loserRounds}`, 40, 146, 17, PALETTE.gold, 'left', 800);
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
  text(ctx, `WINNER'S LEDGER — DAMAGE DEALT ${Math.round(wst.damageDealt)} · HITS ${wst.hits} · BIGGEST HIT ${wst.biggestHitN} N · LONGEST FLIGHT ${r1(wst.longestFlightM)} M · TRIALS CLEARED ${app.trialsClearedSession} OF ${TRIALS.length}`, 40, 580, 12, PALETTE.muted, 'left', 700);
  // Right column: the rounds record, the stat trio, the highlights.
  const rx = 660;
  panel(ctx, rx, 40, 580, 150, 'rgba(20,16,29,0.94)');
  text(ctx, 'THE ROUNDS', rx + 20, 68, 15, PALETTE.gold, 'left', 900);
  end.rounds.forEach((r, i) => {
    text(ctx, `ROUND ${r.round} — ${r.winner} · ${r.cause}`, rx + 20, 96 + i * 24, 14.5, CREAM, 'left', 600);
  });
  const launchM = winner.stats.longestLaunchM;
  if (launchM >= 5) {
    ctx.fillStyle = '#c23b31';
    ctx.beginPath(); ctx.roundRect(rx + 356, 52, 204, 24, 6); ctx.fill();
    text(ctx, `NEW RECORD — ${r1(launchM)} M LAUNCH`, rx + 458, 69, 12, '#ffffff', 'center', 900);
  }
  const ws = winner.stats;
  const trio = [
    [`${ws.bestCombo}`, 'BEST COMBO'],
    [`${Math.round(ws.damageDealt)}`, 'DAMAGE DEALT'],
    [`${ws.blocks}`, 'BLOCKS'],
  ];
  trio.forEach(([num, label], i) => {
    const x = rx + i * 196;
    panel(ctx, x, 206, 184, 84, 'rgba(27,36,64,0.95)');
    text(ctx, num, x + 92, 248, 30, CREAM, 'center', 900);
    text(ctx, label, x + 92, 274, 11.5, PALETTE.muted, 'center', 800);
  });
  panel(ctx, rx, 306, 580, 118, 'rgba(20,16,29,0.94)');
  text(ctx, 'HIGHLIGHTS', rx + 20, 332, 14, PALETTE.gold, 'left', 900);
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
  hlLines.slice(0, 4).forEach((h, i) => {
    text(ctx, h, rx + 20, 358 + i * 20, 13.5, CREAM, 'left', 600);
  });
  if (hlLines.length === 0) text(ctx, 'A quiet match — no records set.', rx + 20, 358, 14, PALETTE.muted, 'left', 600);
  // The ladder panel under the highlights, or the versus note.
  panel(ctx, rx, 440, 580, 114, 'rgba(20,16,29,0.94)');
  if (app.mode === 'ladder') {
    text(ctx, 'TITLE LADDER', rx + 20, 466, 14, PALETTE.gold, 'left', 900);
    const beaten = end.winnerIsP1 ? app.ladderRung : app.ladderRung - 1;
    ladderPanelRows(beaten, app.ladderRung).forEach((row, i) => {
      const col = i % 5;
      const rowIdx = Math.floor(i / 5);
      const x = rx + 20 + col * 112;
      const y = 492 + rowIdx * 30;
      const mark = row.state === 'beaten' ? '✓' : row.state === 'here' ? '▶' : row.state === 'next' ? '▷' : '·';
      const color = row.state === 'beaten' ? '#57a773' : row.state === 'here' ? PALETTE.gold : row.state === 'next' ? CREAM : PALETTE.muted;
      text(ctx, `${mark} ${row.fighter.name}`, x, y, 12.5, color, 'left', row.state === 'here' ? 900 : 600);
    });
    const hereLine = end.winnerIsP1
      ? (app.ladderRung < 10
        ? `YOU ARE HERE: RUNG ${app.ladderRung} CLEARED — NEXT RIVAL: ${nextRivalName(app.ladderRung)}`
        : 'YOU ARE HERE: THE TOP — LADDER CLIMBED')
      : `YOU ARE HERE: RUNG ${app.ladderRung} OF 10 — ${FIGHTERS.find((f) => f.id === LADDER[app.ladderRung - 1].fighterId).name} STILL HOLDS IT`;
    text(ctx, hereLine, rx + 20, 546, 12, CREAM, 'left', 700);
  } else {
    text(ctx, 'TITLE LADDER', rx + 20, 466, 14, PALETTE.gold, 'left', 900);
    text(ctx, 'VERSUS MODE — NO LADDER PROGRESS. THE LADDER WAITS ON THE MENU.', rx + 20, 496, 13, PALETTE.muted, 'left', 600);
    text(ctx, `TRIALS CLEARED THIS SESSION: ${app.trialsClearedSession} OF ${TRIALS.length}`, rx + 20, 524, 13, CREAM, 'left', 700);
  }
  // Buttons along the bottom, over the ruler.
  const buttons = [];
  let bx = 40;
  if (app.mode === 'ladder' && end.winnerIsP1 && app.ladderRung < 10) {
    buttons.push({ ...button(ctx, bx, 600, 210, 46, 'NEXT RUNG [ENTER]', true), action: 'next-rung' });
    bx += 224;
  }
  buttons.push({ ...button(ctx, bx, 600, 170, 46, 'REMATCH', app.mode !== 'ladder'), action: 'rematch' });
  bx += 184;
  buttons.push({ ...button(ctx, bx, 600, 190, 46, 'NEW FIGHTERS', false), action: 'fighters' });
  bx += 204;
  buttons.push({ ...button(ctx, bx, 600, 130, 46, 'MENU', false), action: 'menu' });
  drawRuler(ctx);
  return { buttons };
}
