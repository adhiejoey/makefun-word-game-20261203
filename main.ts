// Ember Forge — entrypoint for the make.fun word-game submission.
//
// What this script does, in order:
//   1. Figures out where it lives on disk (the repo root next to game/).
//   2. Picks the output directory from MAKEFUN_OUTPUT_DIR (or /output).
//   3. Copies the playable game/ folder into the output directory.
//   4. Copies screenshots/ too, when the folder exists.
//   5. Builds dossier.json from the copied output via the kit helper.
//
// It only writes into the output directory; the repo itself is never touched.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

// The kit's hard limits, kept referenced so a future caps change is easy to
// sanity-check against them at a glance. They do not alter the caps below.
void [DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES];

// Dossier limits for this entry — these exact numbers are part of the
// submission contract, do not tune them.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Repo root: the directory that holds this file (and game/ beside it).
const here = fileURLToPath(new URL('.', import.meta.url));

// Output directory, overridable for local rehearsals.
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(source: string, dest: string): void {
  cpSync(source, dest, { recursive: true });
}

// Stage the game first: everything the dossier builder measures must already
// be sitting in the output directory before it runs.
mkdirSync(out, { recursive: true });
copyTree(join(here, 'game'), join(out, 'game'));

// Screenshots are optional on disk but the folder is always created, so the
// output layout is stable whether or not any shots exist yet.
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
}

// Build the dossier from the staged output and write it out.
// buildDossier returns the dossier as text or as raw bytes; either way it is
// written verbatim. A plain object would be the only case needing stringify.
function writeDossier(outputDir: string): void {
  const dossier = buildDossier(outputDir, caps);
  const dest = join(outputDir, 'dossier.json');
  if (typeof dossier === 'string' || dossier instanceof Uint8Array) {
    writeFileSync(dest, dossier);
  } else {
    writeFileSync(dest, JSON.stringify(dossier, null, 2));
  }
}

try {
  writeDossier(out);
} catch (err) {
  if (err instanceof DossierError) {
    // A dossier problem is a content problem, not a crash: report it and
    // exit non-zero so the caller knows the submission is not ready.
    console.error(err.message);
    console.error('Dossier build failed: fix the problem above and run again.');
    process.exitCode = 1;
  } else {
    // Anything else is unexpected — let it surface as a real crash.
    throw err;
  }
}
