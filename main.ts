// main.ts — Neon Colosseum entrypoint (Node 22, standard library only).
// The app itself is the static site under game/ (open game/index.html through
// any static server; it makes no network requests). This program hands the
// entry in: it copies game/ and screenshots/ beside this file into /output
// and writes /output/dossier.json with make.fun's vendored game library,
// unchanged, so the gate can rebuild the same dossier byte for byte.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The dossier caps this competition grades under: at most 4 screenshots of
// 256 KiB each, a bounded game tree, and a capped source outline.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryFiles(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const screenshotsDir = join(repoRoot, 'screenshots');
  if (existsSync(screenshotsDir)) {
    cpSync(screenshotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
}

try {
  copyEntryFiles();
  writeDossier();
  console.log(`Neon Colosseum dossier written to ${join(outputDir, 'dossier.json')}`);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`main.ts: dossier refused: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
