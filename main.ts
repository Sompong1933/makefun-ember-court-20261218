// EMBER COURT — entry program for make.fun's "Make the best card game" bounty.
//
// The game itself is the static site under game/ (index.html plus its ES modules,
// no library, no network request, keyboard and mouse). This program hands it in:
// it copies game/ and screenshots/ from beside this file into the output folder
// (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes dossier.json
// with the vendored make.fun library, exactly as the kit's starter does.
//
// Run it:   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:  node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored from the kit starter so a local run refuses
// anything the grader would refuse: at most 4 screenshots of 256 KiB each,
// game/ within 993 entries and 48 MiB, no game path over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`EMBER COURT handed in: game/, screenshots/ and dossier.json written to ${out}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  }
}

// Fail loudly here, not in the grader, if a deliverable is missing.
for (const required of ['game/index.html', 'screenshots/1-cover.jpg']) {
  if (!existsSync(join(here, required))) {
    console.error(`missing deliverable: ${required}`);
    process.exit(1);
  }
}

copyEntry();
writeDossier();
