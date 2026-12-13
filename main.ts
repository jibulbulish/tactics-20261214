// SPDX-License-Identifier: MIT
// Emberfall Banner delivery script. Running this file with Node 22 stages
// the playable tactics game plus its four screenshots into the grader's
// output folder, then asks the vendored dossier builder to describe them.
import { cpSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { mkdirSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
import { join as joinPath } from 'node:path';
import { fileURLToPath as pathFromUrl } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = pathFromUrl(new URL('.', import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const stagedGame = joinPath(destination, 'game');
const stagedShots = joinPath(destination, 'screenshots');
const sourceShots = joinPath(repoRoot, 'screenshots');

mkdirSync(destination, { recursive: true });
cpSync(joinPath(repoRoot, 'game'), stagedGame, { recursive: true });
mkdirSync(stagedShots, { recursive: true });
if (existsSync(sourceShots)) {
  cpSync(sourceShots, stagedShots, { recursive: true });
}

const limits: DossierCaps = {
  game_max_bytes: 50331648,
  game_max_files: 993,
  game_path_max_bytes: 1000,
  screenshots: { max_bytes: 262144, max: 4 },
  text_max_bytes: 163840,
};
const dossierText = buildDossier(destination, limits);
writeFileSync(joinPath(destination, 'dossier.json'), dossierText);
console.log('Emberfall Banner staged for grading at ' + destination);
