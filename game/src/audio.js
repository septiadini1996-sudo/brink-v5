// BRINK v5 — synthesized sound effects: WebAudio oscillators, no
// audio files. A hit's pitch and length scale with its newtons, a
// block clicks higher and shorter, and the round-end sting falls like
// the loser does.

let audioCtx = null;

/** Create the AudioContext on the first user gesture (browser policy). */
export function unlockAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return;
  }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    audioCtx = null;
  }
}

function tone(freqFrom, freqTo, seconds, type, gainPeak) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + seconds);
  gain.gain.setValueAtTime(gainPeak, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

/** A landed hit: the bigger the newtons, the deeper and longer the thud. */
export function sfxHit(forceN) {
  const depth = Math.min(1, forceN / 320);
  tone(220 - depth * 120, 60, 0.12 + depth * 0.12, 'triangle', 0.25);
  tone(900 - depth * 400, 200, 0.05, 'square', 0.08);
}

/** A blocked hit: a short, high click — the guard held. */
export function sfxBlock() {
  tone(1400, 900, 0.05, 'square', 0.12);
}

/** Menu movement: a soft tick. */
export function sfxMove() {
  tone(660, 660, 0.04, 'sine', 0.08);
}

/** Menu selection: a confirming blip. */
export function sfxSelect() {
  tone(520, 780, 0.08, 'sine', 0.12);
}

/** Round end: a falling sting. */
export function sfxRoundEnd() {
  tone(520, 130, 0.35, 'sawtooth', 0.12);
}

/** A combo trial completed: a rising pair. */
export function sfxTrialComplete() {
  tone(660, 660, 0.07, 'sine', 0.12);
  setTimeout(() => tone(990, 990, 0.1, 'sine', 0.12), 70);
}
