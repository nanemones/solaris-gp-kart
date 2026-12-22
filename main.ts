// Solaris GP: Sunset Circuit — make.fun Deterministic Hand-In Program (Node 22+)

import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function byCodeUnit(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function copyTree(srcDir: string, dstDir: string): number {
  if (!existsSync(srcDir)) {
    throw new Error(`Missing required source directory: ${srcDir}`);
  }
  mkdirSync(dstDir, { recursive: true });
  let filesCopied = 0;
  const entries = readdirSync(srcDir).sort(byCodeUnit);
  for (const name of entries) {
    if (name === '.DS_Store' || name.startsWith('._')) continue;
    const srcPath = join(srcDir, name);
    const dstPath = join(dstDir, name);
    const st = lstatSync(srcPath);
    if (st.isDirectory()) {
      filesCopied += copyTree(srcPath, dstPath);
    } else if (st.isFile()) {
      copyFileSync(srcPath, dstPath);
      filesCopied += 1;
    }
  }
  return filesCopied;
}

function main(): void {
  mkdirSync(OUT_DIR, { recursive: true });

  const outGame = join(OUT_DIR, 'game');
  const outShots = join(OUT_DIR, 'screenshots');
  rmSync(outGame, { recursive: true, force: true });
  rmSync(outShots, { recursive: true, force: true });

  const gameCount = copyTree(join(ROOT, 'game'), outGame);
  const shotCount = copyTree(join(ROOT, 'screenshots'), outShots);

  const dossierBytes = buildDossier(OUT_DIR, CAPS);
  writeFileSync(join(OUT_DIR, 'dossier.json'), dossierBytes);

  if (process.env.MAKEFUN_VERBOSE === '1') {
    console.log(
      `Solaris GP hand-in complete: ${gameCount} game files, ${shotCount} screenshots, dossier ${dossierBytes.length} bytes`,
    );
  }
}

main();
