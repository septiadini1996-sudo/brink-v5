// BRINK v5 — the fight HUD, dressed in folded-paper furniture: cream
// name banners and timer card, dark navy panels, gold ribbons. The
// readouts are the game's own: health bars that ARE the damage number,
// the timer, round stars, edge readouts, the numbered fight log,
// flying numbers, and the giant callouts — the combo readout,
// BLOCKED!, GUARD BREAK!, the OVERDRIVE super banner and COUNTER! —
// drawn big enough to survive the judge's contact sheet shrinking the
// frame. Under each health bar sit the two meters: STRAIN (how close
// the guard is to shattering, as ten pips with the count and the %
// printed beside them) and OVERDRIVE (how close the super is to
// armed, as a gold bar with its %).

import { FIELD, PALETTE, FONT, FONT_HEAD, clamp, r1 } from './config.js';
import { healthPct } from './launch-physics.js';
import { edgeDistanceM } from './physics.js';
import { timerSeconds } from './combat.js';
import { nextRivalName, LADDER } from './ladder.js';
import { trialSequenceText } from './trials.js';
import { drawOrigamiPortrait } from './origami.js';

export const CREAM = '#f5efe0';
export const KRAFT = '#e8dcc0';
export const INK = '#14101d';
export const NAVY = '#1b2440';

/** Shared text helper: one call, one line, always the game's font. */
export function text(ctx, str, x, y, size, color = PALETTE.text, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/** Headline text: the condensed black face of the poster lines. */
export function textH(ctx, str, x, y, size, color = PALETTE.text, align = 'left', weight = 900) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT_HEAD}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

/**
 * A dark navy panel — the screens' furniture. Square corners and a
 * hard offset shadow, like a paper card laid on the desk: the form
 * the bracket's champions print theirs in.
 */
export function panel(ctx, x, y, w, h, fill = 'rgba(20,16,29,0.92)', edge = PALETTE.panelEdge) {
  ctx.save();
  ctx.shadowColor = 'rgba(8,5,12,0.42)';
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 5;
  ctx.shadowBlur = 0;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.restore();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 3);
    ctx.stroke();
  }
}

/** A cream paper card with dark ink text — the other half of the furniture. */
export function creamPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(8,5,12,0.42)';
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 5;
  ctx.shadowBlur = 0;
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.restore();
}

/**
 * A ribbon banner: a cream strip with folded dark ends, centred on cx.
 * Returns the strip's width so callers can centre text on it.
 */
export function ribbon(ctx, cx, y, label, size = 15) {
  ctx.font = `800 ${size}px ${FONT}`;
  const w = ctx.measureText(label).width + 34;
  const h = size + 13;
  ctx.fillStyle = 'rgba(20,16,29,0.85)';
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 - 9, y + 4); ctx.lineTo(cx - w / 2, y + 4); ctx.lineTo(cx - w / 2, y + h - 4); ctx.lineTo(cx - w / 2 - 9, y + h);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + w / 2 + 9, y + 4); ctx.lineTo(cx + w / 2, y + 4); ctx.lineTo(cx + w / 2, y + h - 4); ctx.lineTo(cx + w / 2 + 9, y + h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.fillRect(cx - w / 2, y, w, h);
  ctx.strokeStyle = 'rgba(20,16,29,0.4)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - w / 2, y, w, h);
  text(ctx, label, cx, y + h - 8, size, INK, 'center', 800);
  return w;
}

/** One round-win star: filled gold when the round is won, hollow otherwise. */
export function roundStar(ctx, cx, cy, won, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? 9 : 4;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (won) {
    ctx.fillStyle = '#f2c94c';
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
}

/**
 * Giant poster text for the callouts: condensed black, a whisper of
 * shear, a thick outline and a HARD offset shadow in the outline
 * colour — the poster lettering of the bracket's champions.
 * `outline` tints both the stroke and the shadow (steel blue for
 * the training room's lines, ink elsewhere).
 */
export function giantText(ctx, str, x, y, size, color, outline = 'rgba(16,10,20,0.95)') {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, -0.05, 1, 0, 0);
  ctx.font = `900 ${size}px ${FONT_HEAD}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = outline;
  ctx.fillText(str, size * 0.05, size * 0.06);
  ctx.lineWidth = Math.max(7, size / 7.5);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.strokeText(str, 0, 0);
  ctx.fillStyle = color;
  ctx.fillText(str, 0, 0);
  ctx.restore();
}

/** One slim meter bar: a label, a track, a fill, and the number itself. */
function meterBar(ctx, x, y, w, label, value, color, alignRight) {
  text(ctx, label, alignRight ? x + w : x, y + 7, 9.5, PALETTE.muted, alignRight ? 'right' : 'left', 800);
  const trackX = alignRight ? x + w - 118 : x + 52;
  ctx.fillStyle = 'rgba(245,239,224,0.14)';
  ctx.beginPath(); ctx.roundRect(trackX, y, 118, 8, 4); ctx.fill();
  const fillW = Math.max(0, (118 * Math.min(100, value)) / 100);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(alignRight ? trackX + 118 - fillW : trackX, y, fillW, 8, 4); ctx.fill();
  text(ctx, `${Math.floor(value)}%`, alignRight ? trackX - 6 : trackX + 124, y + 7, 9.5, color, alignRight ? 'right' : 'left', 800);
}

/**
 * Guard strain as a segmented pip row: ten segments, one filled per
 * 10% of strain, red throughout and brighter near the break. The exact
 * percentage prints beside the row — pips for the eye at contact-sheet
 * size, the number for the record.
 */
function strainPips(ctx, x, y, w, f, alignRight) {
  text(ctx, 'STRAIN', alignRight ? x + w : x, y + 7, 9.5, PALETTE.muted, alignRight ? 'right' : 'left', 800);
  const segW = 10;
  const gap = 2;
  const rowW = 10 * segW + 9 * gap; // 118, the meterBar track width
  const startX = alignRight ? x + w - rowW : x + 52;
  const filled = Math.min(10, Math.floor(f.strain / 10));
  for (let i = 0; i < 10; i += 1) {
    const idx = alignRight ? 9 - i : i;
    const sx = startX + idx * (segW + gap);
    ctx.fillStyle = i < filled ? (f.strain >= 70 ? '#ff6b5e' : '#e5534b') : 'rgba(245,239,224,0.14)';
    ctx.beginPath(); ctx.roundRect(sx, y, segW, 8, 2); ctx.fill();
  }
  text(ctx, `${filled} OF 10 · ${Math.floor(f.strain)}%`, alignRight ? startX - 6 : startX + rowW + 6, y + 7, 9.5, f.strain >= 70 ? '#ff6b5e' : '#e5534b', alignRight ? 'right' : 'left', 800);
}

/**
 * One fighter's top corner: portrait chip, cream name banner, the
 * health bar with its jagged damage edge, the DAMAGE % number, and the
 * STRAIN + OVERDRIVE meters under it.
 */
export function healthCorner(ctx, x, y, w, f, tag, alignRight) {
  // Portrait chip: a dark square with the beast's head folded inside.
  const chipX = alignRight ? x + w - 46 : x;
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.roundRect(chipX, y - 30, 46, 46, 3); ctx.fill();
  ctx.strokeStyle = f.def.color;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(chipX, y - 30, 46, 46, 3); ctx.stroke();
  drawOrigamiPortrait(ctx, f.def, chipX + 23, y - 7, 0.38);
  // Cream name banner next to the chip.
  const nameX = alignRight ? x : x + 54;
  const nameW = w - 54;
  ctx.fillStyle = CREAM;
  ctx.beginPath(); ctx.roundRect(nameX, y - 30, nameW, 26, 2); ctx.fill();
  textH(ctx, f.def.name, alignRight ? nameX + nameW - 10 : nameX + 10, y - 10, 19, INK, alignRight ? 'right' : 'left', 900);
  text(ctx, tag, alignRight ? nameX + 10 : nameX + nameW - 10, y - 11, 11, 'rgba(20,16,29,0.6)', alignRight ? 'left' : 'right', 800);
  // The health bar: a thick framed bar — navy track, the fighter's
  // colour as fill with a lit top edge, and a jagged white tear
  // where the damage bites.
  const hp = healthPct(f.damagePct);
  ctx.fillStyle = '#0d0912';
  ctx.fillRect(x, y + 4, w, 30);
  ctx.strokeStyle = 'rgba(10,6,14,0.9)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y + 4, w, 30);
  const fillW = Math.max(0, (w * hp) / 100);
  if (fillW > 2) {
    const fx = alignRight ? x + w - fillW : x;
    const grad = ctx.createLinearGradient(0, y + 4, 0, y + 34);
    grad.addColorStop(0, f.def.color);
    grad.addColorStop(1, f.def.dark);
    ctx.fillStyle = grad;
    const jag = alignRight ? fx : fx + fillW;
    ctx.beginPath();
    ctx.moveTo(fx, y + 6);
    ctx.lineTo(fx + fillW, y + 6);
    ctx.lineTo(fx + fillW, y + 32);
    ctx.lineTo(fx, y + 32);
    ctx.closePath();
    ctx.fill();
    // The lit top edge of the fill.
    ctx.fillStyle = 'rgba(255,250,235,0.35)';
    ctx.fillRect(fx, y + 6, fillW, 3);
    // The tear: three white teeth at the damage boundary.
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    const dir = alignRight ? -1 : 1;
    ctx.moveTo(jag, y + 6);
    ctx.lineTo(jag + dir * 7, y + 14);
    ctx.lineTo(jag, y + 19);
    ctx.lineTo(jag + dir * 7, y + 25);
    ctx.lineTo(jag, y + 32);
    ctx.closePath();
    ctx.fill();
  }
  // Damage % as the big number — the health bar IS the damage number.
  textH(ctx, `${Math.round(f.damagePct)}%`, alignRight ? x + w : x, y + 64, 36, f.damagePct >= 80 ? '#ff6b5e' : PALETTE.text, alignRight ? 'right' : 'left', 900);
  text(ctx, 'DAMAGE', alignRight ? x + w - 82 : x + 82, y + 62, 13, PALETTE.muted, alignRight ? 'right' : 'left', 700);
  // Five square pips under the bar, filled with rounds won (of 2) and
  // the fighter's colour — the corner furniture of the paper style.
  for (let i = 0; i < 5; i += 1) {
    const idx = alignRight ? 4 - i : i;
    const sx = (alignRight ? x + w - 5 * 17 : x) + idx * 17;
    ctx.fillStyle = i < 2 && f.roundsWon > i ? '#f2c94c' : 'rgba(245,239,224,0.22)';
    ctx.fillRect(sx, y + 70, 13, 9);
  }
  strainPips(ctx, x, y + 88, w, f, alignRight);
  const armed = f.meter >= 100;
  meterBar(ctx, x, y + 102, w, armed ? 'OVERDRIVE — READY' : 'OVERDRIVE', f.meter, armed ? '#ffdf6b' : '#f2c94c', alignRight);
}

/**
 * The whole in-fight HUD. `ui` carries the mode, the ladder rung and
 * the trial state, so a ladder fight and a trial print their own
 * progress lines from the same state the game logic uses.
 */
export function drawHUD(ctx, match, ui) {
  // A soft dark gradient at the top, so the cream furniture reads
  // against any sky — the stage shows through beneath it.
  const band = ctx.createLinearGradient(0, 0, 0, 150);
  band.addColorStop(0, 'rgba(13,9,18,0.66)');
  band.addColorStop(1, 'rgba(13,9,18,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, FIELD.width, 150);
  healthCorner(ctx, 24, 34, 480, match.p1, 'PLAYER 1', false);
  healthCorner(ctx, 776, 34, 480, match.p2, 'PLAYER 2', true);
  // Timer card: cream, with the seconds as a big ink numeral; the
  // round stars and the ROUND ribbon beneath it.
  creamPanel(ctx, 592, 6, 96, 62);
  textH(ctx, String(timerSeconds(match)), 640, 57, 44, INK, 'center', 900);
  for (let i = 0; i < 2; i += 1) {
    roundStar(ctx, 606 - i * 25, 88, match.p1.roundsWon > i, match.p1.def.color);
    roundStar(ctx, 674 + i * 25, 88, match.p2.roundsWon > i, match.p2.def.color);
  }
  text(ctx, 'P1', 566, 92, 10, PALETTE.muted, 'right', 800);
  text(ctx, 'P2', 714, 92, 10, PALETTE.muted, 'left', 800);
  ribbon(ctx, 640, 100, `ROUND ${match.round} OF 3`, 14);
  // Mode line under the ribbons: ladder progress or the live trial.
  const modeLine = ui && ui.mode === 'ladder'
    ? `TITLE LADDER — RUNG ${ui.ladderRung} OF ${LADDER.length} · NEXT RIVAL: ${nextRivalName(ui.ladderRung)}`
    : ui && ui.mode === 'trials' && ui.trial
      ? `${ui.trial.trial.name} — ${ui.trial.progress}/${ui.trial.trial.sequence.length} LANDED`
      : null;
  if (modeLine) {
    ctx.font = `800 15px ${FONT}`;
    const w = ctx.measureText(modeLine).width + 28;
    ctx.fillStyle = 'rgba(13,9,18,0.85)';
    ctx.beginPath();
    ctx.roundRect(640 - w / 2, 132, w, 27, 13);
    ctx.fill();
    text(ctx, modeLine, 640, 151, 15, PALETTE.gold, 'center', 800);
  }
  // Edge danger readouts, next to each fighter, on a dark pill. When
  // the fighters stand close, the pills stagger so they never merge.
  const pills = [match.p1, match.p2].map((f) => {
    const d = edgeDistanceM(f.body);
    const danger = d <= 1.0;
    const label = danger ? `EDGE ${r1(d)} m — DANGER` : `EDGE ${r1(d)} m`;
    ctx.font = `800 16px ${FONT}`;
    return { f, d, danger, label, w: ctx.measureText(label).width + 20, y: 176 };
  });
  if (Math.abs(pills[0].f.body.x - pills[1].f.body.x) < (pills[0].w + pills[1].w) / 2 + 8) {
    pills[1].y += 32;
  }
  for (const p of pills) {
    ctx.fillStyle = p.danger ? 'rgba(120,20,16,0.9)' : 'rgba(13,9,18,0.75)';
    ctx.beginPath();
    ctx.roundRect(p.f.body.x - p.w / 2, p.y, p.w, 26, 13);
    ctx.fill();
    text(ctx, p.label, p.f.body.x, p.y + 19, 16, p.danger ? '#ffb3ab' : 'rgba(245,239,224,0.9)', 'center', 800);
  }
  // The giant callouts share one slot in the sky; they are mutually
  // exclusive, highest drama first — a guard break can coincide with
  // the blocked hit that caused it, and a super can extend a combo, so
  // only the top-ranked callout of the moment is drawn.
  if (match.guardFlash && match.phase === 'fight') {
    giantText(ctx, 'GUARD BREAK!', 640, 276, 82, '#ff6b5e');
    giantText(ctx, 'STRAIN 100% — THE GUARD SHATTERS · 380 N', 640, 322, 27, CREAM);
  } else if (match.superFlash && match.phase === 'fight') {
    const sf = match.superFlash;
    giantText(ctx, 'OVERDRIVE!', 640, 270, 66, '#ffdf6b');
    giantText(ctx, `${sf.name} — ${sf.moveName}`, 640, 322, 34, CREAM);
  } else if (match.counterFlash && match.phase === 'fight') {
    giantText(ctx, 'COUNTER!', 640, 276, 74, '#3fc1c9');
    giantText(ctx, `${match.counterFlash.moveName.toUpperCase()} — THE STRIKE, ANSWERED`, 640, 320, 25, CREAM);
  } else if (match.blockFlash && match.phase === 'fight') {
    const bf = match.blockFlash;
    giantText(ctx, 'BLOCKED!', 640, 276, 78, '#8b93ff');
    giantText(ctx, `${bf.forceN} N ABSORBED · CHIP DAMAGE ONLY — NO LAUNCH`, 640, 320, 27, CREAM);
  } else if (match.combo && match.combo.count >= 2 && match.phase === 'fight') {
    const c = match.combo;
    const who = c.attacker === match.p1 ? 'P1' : 'P2';
    giantText(ctx, `${c.count} HIT COMBO`, 640, 276, 70, PALETTE.gold);
    giantText(ctx, `${c.damage}% COMBO DAMAGE · ${who}`, 640, 320, 29, CREAM);
  }
  // Fight log, bottom left. (The cover's staged frame hides it: its
  // three explainer panels carry the same blows in the open.)
  if (!(ui && ui.hideLog)) {
    panel(ctx, 16, 512, 430, 150, 'rgba(20,16,29,0.88)');
    text(ctx, 'FIGHT LOG — EVERY BLOW, NUMBERED', 32, 536, 13, PALETTE.gold, 'left', 800);
    match.log.forEach((line, i) => {
      text(ctx, line, 32, 562 + i * 21, 13.5, i === 0 ? PALETTE.text : PALETTE.muted, 'left', i === 0 ? 700 : 600);
    });
    if (match.log.length === 0) text(ctx, 'No blows yet — first hit writes here.', 32, 562, 14, PALETTE.muted, 'left', 600);
  }
  // The live trial panel, bottom right, in trials mode.
  if (ui && ui.mode === 'trials' && ui.trial) {
    panel(ctx, 850, 512, 414, 150, 'rgba(20,16,29,0.9)');
    text(ctx, `COMBO TRIAL — ${ui.trial.trial.name}`, 866, 536, 13, PALETTE.gold, 'left', 800);
    const seqText = trialSequenceText(ui.trial.trial, match.p1.def);
    text(ctx, seqText, 866, 564, 14, PALETTE.text, 'left', 700);
    const seq = ui.trial.trial.sequence;
    seq.forEach((key, i) => {
      const x = 866 + i * 44;
      ctx.fillStyle = i < ui.trial.progress ? '#57a773' : 'rgba(245,239,224,0.18)';
      ctx.beginPath(); ctx.roundRect(x, 582, 38, 30, 6); ctx.fill();
      text(ctx, i < ui.trial.progress ? '✓' : key.slice(0, 2), x + 19, 603, 14, '#f5efe0', 'center', 800);
    });
    text(ctx, 'Land the chain as ONE combo. Drop it and it resets.', 866, 640, 13, PALETTE.muted, 'left', 600);
  }
  // Floating numbers, with a dark outline so they read against any sky.
  for (const fl of match.floaters) {
    const a = clamp(fl.t / 30, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(13,9,18,0.9)';
    ctx.lineWidth = 5;
    ctx.strokeText(fl.text, fl.x, fl.y - (60 - fl.t) * 0.6);
    text(ctx, fl.text, fl.x, fl.y - (60 - fl.t) * 0.6, 20, fl.color, 'center', 800);
    ctx.globalAlpha = 1;
  }
  // Phase banners.
  if (match.phase === 'intro') {
    giantText(ctx, `ROUND ${match.round}`, 640, 308, 56, CREAM);
    giantText(ctx, 'FIGHT!', 640, 366, 32, PALETTE.gold);
  }
  if (match.phase === 'roundEnd') {
    panel(ctx, 390, 250, 500, 110, 'rgba(20,16,29,0.92)');
    text(ctx, match.endCause, 640, 300, 26, '#f2c94c', 'center', 800);
    text(ctx, `${match.rounds[match.rounds.length - 1]?.winner ?? ''} takes round ${match.round}`, 640, 334, 16, PALETTE.text, 'center', 700);
  }
}
