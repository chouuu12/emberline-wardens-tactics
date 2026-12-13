// Emberline Wardens — hand-in program (Node 22, standard library only).
// The playable game is the static site under game/; this program copies
// game/ and screenshots/ next to the output directory the grader provides
// (MAKEFUN_OUTPUT_DIR locally, /output in the grader) and writes the
// dossier the judge reads, using the vendored make.fun library unchanged.
// Output is deterministic: two runs over the same tree write the same bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) {
    throw new Error(`main.ts: ${name}/ is missing beside main.ts — nothing to hand in`);
  }
  cpSync(from, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

// The scorer's caps: dossier text 160 KiB, at most 4 screenshots of at most
// 256 KiB each, and the game tree well inside the platform entry budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`Emberline Wardens handed in: game/, screenshots/, dossier.json (${dossier.length} bytes) -> ${outputDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written — buildDossier refused this entry: ${err.message}`);
    console.error('Fix the named file (screenshot count/size, game tree size, or index.html) and run again locally with MAKEFUN_OUTPUT_DIR set.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
