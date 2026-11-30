// BRINK v5 — the hand-in program (Node 22, standard library only).
// The game itself is the game/ folder beside this file: plain static
// files a desktop browser plays offline, no build step, no network.
// This program copies game/ and screenshots/ to the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json there with buildDossier from the vendored make.fun
// library — the summary the judge reads.
//
// Run it locally before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game with `node serve.ts`, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, as the kit documents them: the dossier's text
// budget, at most 4 screenshots of at most 256 KiB, at most 993 files
// and 48 MiB under game/, no path under game/ over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: dossier.json written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier refuses with its reason in the message; a local run
  // is where that reason can be read and fixed before submitting.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
