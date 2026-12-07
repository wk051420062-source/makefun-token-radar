// Starlight Radar entry: ranks tokenless DeFi protocols by what a token
// launch might be worth, and hands the judge a board, a dashboard and a
// dossier to go with it.
//
// How it runs: it opens the sealed DefiLlama snapshot (either /input or a
// path given with --input), hands every protocol to the radar-2 scorer in
// lib/model.ts, and writes out the results. The scorer prices each protocol
// from its own category: it takes the median market-cap-over-TVL of the
// already-launched protocols in that category, then adjusts for seven-day
// growth, how long the protocol has been live, and how many chains it runs
// on. The ranked board lands in board.json; the same numbers become data.js
// for the dashboard. The dashboard and the three screenshots are copied
// through untouched, and dossier.json is written last so the grader can
// rebuild it and compare.
//
// What is on the board: all forty watchlist names plus every other
// pre-token protocol the scorer can rank, 226 rows in total, each with a
// seven-step farming plan written for its category. The twenty-four
// already-launched protocols are kept aside as the comparables the multiples
// come from, not ranked.
//
// To try it locally without the grader:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

// Gate caps for the text and the screenshots, taken from the reference gate.
const MAX_TEXT_BYTES = 65_536;
const MAX_SCREENSHOTS = 4;
const MAX_SHOT_BYTES = 524_288;
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function die(message: string): never {
  process.stderr.write(`starlight radar: ${message}\n`);
  process.exit(2);
}

// Reads a --flag value from the command line, in either --flag value or
// --flag=value form, falling back when the flag is absent.
function flagValue(argv: string[], name: string, fallback: string): string {
  const marker = `--${name}`;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === marker && i + 1 < argv.length) return argv[i + 1]!;
    if (argv[i]!.startsWith(`${marker}=`)) return argv[i]!.slice(marker.length + 1);
  }
  return fallback;
}

const argv = process.argv.slice(2);
const inputPath = flagValue(argv, 'input', '/input');
const snapshotPath = inputPath.endsWith('.json') ? inputPath : join(inputPath, 'snapshot.json');
if (!existsSync(snapshotPath)) {
  die(`no snapshot at ${snapshotPath}: pass --input <snapshot.json|directory> or mount the sealed /input`);
}
const outDir = flagValue(argv, 'output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(snapshotPath, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const problem = boardIssue(board, snapshot);
if (problem !== null) die(`the model wrote a board the gate refuses: ${problem}`);

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(outDir, 'data.js'), dataScript(radar));

// Copies a directory's plain files into a fresh directory, skipping
// dotfiles, and returns the names it copied.
function mirrorDir(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const source = join(from, name);
    if (!statSync(source).isFile()) continue;
    copyFileSync(source, join(to, name));
    copied.push(name);
  }
  return copied;
}

mirrorDir(join(here, 'dashboard'), join(outDir, 'dashboard'));
const shots = mirrorDir(join(here, 'screenshots'), join(outDir, 'screenshots'));
if (shots.length < 3) {
  die(`screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view`);
}
for (const name of shots) {
  if (!SHOT_NAME.test(name)) {
    die(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
  }
}

// The dossier goes last: the scorer rebuilds it from this output and
// compares the bytes, so nothing may be written after it.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: MAX_TEXT_BYTES,
    screenshots: { max: MAX_SCREENSHOTS, max_bytes: MAX_SHOT_BYTES },
    dashboard: { max_files: 400, max_bytes: 4_194_304 },
  }),
);

process.stdout.write(
  `starlight radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ` +
    `${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `starlight radar: wrote ${join(outDir, 'board.json')}, ${join(outDir, 'data.js')}, ` +
    `${join(outDir, 'dashboard')} (3 files), ${join(outDir, 'screenshots')} (${shots.length} images) ` +
    `and ${join(outDir, 'dossier.json')}\n`,
);
