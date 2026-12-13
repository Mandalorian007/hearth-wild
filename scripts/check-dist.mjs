#!/usr/bin/env node
// What the production build must and must not contain. Run at the end of `pnpm build` (and by
// hand: `pnpm check:dist`), against dist/.
//
// Must not: any dev-only code. Dev routes (`?scene=…`, `?nogpu`, `?bot=`, `?seed=`), the dev
// scenes (ui kit, art gallery, audio room) and the dev handles (`window.__hw`, `__hwHearth`,
// `__hwAudio`) are all behind `import.meta.env.DEV`, so the bundler drops them. A marker found
// here means some code reads a dev route or sets a dev handle outside that guard.
//
// Must: the app version (`__APP_VERSION__`, vite.config.ts) is baked in, and no placeholder of a
// build-time global is left unreplaced.
//
// Exit 1 and print every problem as `file: what`.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, process.argv[2] ?? 'dist');

/** Dev-only things, by what they leave in a bundle. `__hwOverflows` is in every build (e2e). */
const FORBIDDEN_TEXT = [
  [/__hw(?!Overflows\b)\w*/g, 'a dev handle on window'],
  [
    /\.(?:get|has)\(\s*["'`](?:scene|nogpu|bot|seed|kit|dest|stage|region|chapter|woke)["'`]\s*\)/g,
    'a dev route query read',
  ],
  [
    /createUiKitScene|createGalleryScene|createAudioScene|createMomentScene/g,
    'a dev scene factory',
  ],
  [/data-kit\b|gallery-labels|gallery-ref|moment-room/g, 'dev scene markup'],
  [/__APP_(?:VERSION|COMMIT)__/g, 'a build-time global left unreplaced'],
];
const FORBIDDEN_FILE = /gallery|audio-scene|ui-kit|moment-scene/i;
const TEXT_FILE = /\.(?:js|mjs|css|html|json|map|txt|svg)$/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

if (!existsSync(join(dist, 'index.html'))) {
  console.error(`check-dist: no build at ${relative(root, dist) || dist} (run pnpm build)`);
  process.exit(1);
}

const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const versionText = new RegExp(
  `["'\`]${version.replaceAll('.', '\\.')}\\+(?:[0-9a-f]{7}|dev)["'\`]`,
);

const problems = [];
const files = walk(dist);
let scripts = 0;
let hasVersion = false;
for (const file of files) {
  const rel = relative(dist, file);
  if (FORBIDDEN_FILE.test(rel)) problems.push(`${rel}: a dev scene chunk`);
  if (!TEXT_FILE.test(rel)) continue;
  const text = readFileSync(file, 'utf8');
  if (rel.endsWith('.js')) {
    scripts++;
    if (versionText.test(text)) hasVersion = true;
  }
  for (const [re, what] of FORBIDDEN_TEXT) {
    const found = new Set(text.match(re) ?? []);
    for (const hit of found) problems.push(`${rel}: ${what} (${hit})`);
  }
}
if (scripts === 0) problems.push('no script in the build');
else if (!hasVersion) problems.push(`no script holds the app version (${version}+<commit>)`);

if (problems.length > 0) {
  console.error(`check-dist: ${problems.length} problem(s) in ${relative(root, dist)}/`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(
  `check-dist: ok (${files.length} files, ${scripts} scripts; no dev routes, scenes or handles; version ${version}+<commit> baked in)`,
);
