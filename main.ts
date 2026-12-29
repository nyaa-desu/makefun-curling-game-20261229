// Kestrel Rink Curling entry packager (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) file by file, overwriting only its
// own named files and leaving anything else in the output untouched, then
// writes dossier.json with the vendored make.fun library. Runs twice with
// identical bytes; no network.
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTreeByName(from: string, to: string): void {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from).sort()) {
    const src = join(from, name);
    const dst = join(to, name);
    if (statSync(src).isDirectory()) copyTreeByName(src, dst);
    else copyFileSync(src, dst);
  }
}

mkdirSync(out, { recursive: true });
copyTreeByName(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) copyTreeByName(join(here, 'screenshots'), join(out, 'screenshots'));

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  process.exitCode = 1;
}
