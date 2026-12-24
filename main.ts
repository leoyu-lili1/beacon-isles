// Beacon Isles · 灯塔群岛 — the entry program (Node 22, standard library
// only). It hands the game in: it copies this directory's game/ folder
// (plain static files a desktop browser loads offline: game/index.html and
// its ES modules, no library and no network request) and screenshots/ to
// /output, then writes /output/dossier.json, the summary the judge reads,
// with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: the dossier text is capped at 160 KiB,
// screenshots at 4 files of 256 KiB each, game/ at 993 files and 48 MiB,
// and no path under game/ longer than 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
mkdirSync(join(out, 'game'), { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written:');
    console.error(listRefusals(out, caps).join('\n'));
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Every refusal buildDossier would make, one line each. buildDossier stops
// at its first, so this walks the same trees itself to report them all.
function listRefusals(dir, caps) {
  const found = [];
  const fmt = (n) => n.toLocaleString('en-US');

  function walk(path, shown, count) {
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return count;
    }
    for (const entry of entries) {
      const child = join(path, entry.name);
      const childShown = `${shown}/${entry.name}`;
      count += 1;
      if (entry.isDirectory()) {
        count = walk(child, childShown, count);
      } else if (entry.isFile()) {
        let size = 0;
        try {
          size = statSync(child).size;
        } catch {
          found.push(`dossier: ${childShown} cannot be read`);
        }
        if (childShown.startsWith('game/') && Buffer.byteLength(childShown.slice(5), 'utf8') > caps.game_path_max_bytes) {
          found.push(`dossier cap: ${childShown} path is ${fmt(Buffer.byteLength(childShown.slice(5), 'utf8'))} bytes, over ${fmt(caps.game_path_max_bytes)}`);
        }
        if (childShown.startsWith('screenshots/') && size > caps.screenshots.max_bytes) {
          found.push(`dossier cap: ${childShown} is ${fmt(size)} bytes, over ${fmt(caps.screenshots.max_bytes)}`);
        }
      }
    }
    return count;
  }

  const gameCount = walk(join(dir, 'game'), 'game', 0);
  if (gameCount > caps.game_max_files) {
    found.push(`dossier cap: game/ holds ${fmt(gameCount)} files, over ${fmt(caps.game_max_files)}`);
  }
  let gameBytes = 0;
  (function sumBytes(path) {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const child = join(path, entry.name);
      if (entry.isDirectory()) sumBytes(child);
      else if (entry.isFile()) gameBytes += statSync(child).size;
    }
  })(join(dir, 'game'));
  if (gameBytes > caps.game_max_bytes) {
    found.push(`dossier cap: game/ is ${fmt(gameBytes)} bytes, over ${fmt(caps.game_max_bytes)}`);
  }
  let shotCount = 0;
  try {
    shotCount = readdirSync(join(dir, 'screenshots')).filter((name) => !name.startsWith('.')).length;
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  if (shotCount > caps.screenshots.max) {
    found.push(`dossier cap: screenshots/ holds ${fmt(shotCount)} images, over ${fmt(caps.screenshots.max)}`);
  }
  if (found.length === 0) found.push('dossier: buildDossier refused the entry (see its error above)');
  return found;
}
