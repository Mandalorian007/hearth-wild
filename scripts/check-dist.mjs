#!/usr/bin/env node
// What the production build must and must not contain. Run at the end of `pnpm build` (and by
// hand: `pnpm check:dist`), against dist/.
//
// Must not: any dev-only code. Dev routes (`?scene=…`, `?nogpu`, `?bot=`, `?seed=`), the dev
// scenes (ui kit, art gallery, audio room) and the dev handles (`window.__hw`, `__hwHearth`,
// `__hwAudio`) are all behind `import.meta.env.DEV`, so the bundler drops them. A marker found
// here means some code reads a dev route or sets a dev handle outside that guard.
//
// Must not: any address off the game's own origin (CLAUDE.md rule 6: no runtime network calls).
// The one exception is Stormwatch (D-058, docs/stormwatch.md): when `STORMWATCH_HUB_URL` in
// games/hearthwild/stormwatch/config.ts is set, that one https origin is allowed, and the last
// line says so. While it is null the bundle must hold no hub URL at all.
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
    /\.(?:get|has)\(\s*["'`](?:scene|nogpu|bot|seed|kit|dest|stage|region|chapter|woke|sw_hub)["'`]\s*\)/g,
    'a dev route query read',
  ],
  [
    /createUiKitScene|createGalleryScene|createAudioScene|createMomentScene/g,
    'a dev scene factory',
  ],
  [/data-kit\b|gallery-labels|gallery-ref|moment-room/g, 'dev scene markup'],
  [/__APP_(?:VERSION|COMMIT)__/g, 'a build-time global left unreplaced'],
  [/\bsw_hub\b/g, 'the dev-only Stormwatch hub override'],
];

/** Absolute addresses in the bundle. XML namespaces are names, never fetched. */
const ADDRESS = /\b(?:https?|wss?):\/\/[A-Za-z0-9.-]+(?::\d+)?/g;
const NAMESPACES = new Set(['http://www.w3.org']);
/**
 * Where the game is published. index.html names it in its share tags (og:url, og:image,
 * canonical), which must be absolute; they are read by link previews, never fetched by the game.
 * Allowed in index.html only, and only as those tags' values.
 */
const SITE = 'https://mandalorian007.github.io/hearth-wild/';
const SITE_ORIGIN = new URL(SITE).origin;
/** The share image and the home-screen icon (public/, `pnpm social`) must ship. */
const SHARE_FILES = ['social.jpg', 'apple-touch-icon.png'];

/** The hub in the committed config: `null`, or the URL string. Anything else is a problem. */
function readHubUrl() {
  const file = join(root, 'games/hearthwild/stormwatch/config.ts');
  const m = readFileSync(file, 'utf8').match(
    /export const STORMWATCH_HUB_URL: string \| null =\s*(null|'[^']*'|"[^"]*");/,
  );
  if (!m) return { problem: 'STORMWATCH_HUB_URL must be null or one string literal' };
  if (m[1] === 'null') return { url: null };
  const url = m[1].slice(1, -1);
  let origin = null;
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && !u.username && !u.password) origin = u.origin;
  } catch {
    // Not a URL: reported below.
  }
  return origin
    ? { url, origin }
    : { problem: `STORMWATCH_HUB_URL must be an https:// address, not ${m[1]}` };
}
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
/**
 * The one link out (D-057): the https origin of `DISCORD_INVITE_URL` in content/ending.ts. It is an
 * anchor the player may press, never a request; blank hides the button and allows nothing.
 */
function readInviteOrigin() {
  const src = readFileSync('games/hearthwild/content/ending.ts', 'utf8');
  const m = /export const DISCORD_INVITE_URL(?::\s*string)?\s*=\s*['"`]([^'"`]*)['"`]/.exec(src);
  if (!m || m[1] === '') return null;
  try {
    const u = new URL(m[1]);
    return u.protocol === 'https:' && !u.username && !u.password ? u.origin : null;
  } catch {
    return null;
  }
}
const invite = readInviteOrigin();
const hub = readHubUrl();
if (hub.problem) problems.push(`stormwatch/config.ts: ${hub.problem}`);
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
  if (rel === 'index.html') {
    // Every address of the site in the page is a share tag's value, and the picture is there.
    const tagged = text.match(/<(?:meta|link)\b[^>]*>/g) ?? [];
    const inTags = tagged.join('').split(SITE_ORIGIN).length - 1;
    if (text.split(SITE_ORIGIN).length - 1 !== inTags)
      problems.push(`${rel}: the site's address outside a meta or link tag`);
    if (!tagged.some((t) => t.includes('og:image"') && t.includes(`"${SITE}social.jpg"`)))
      problems.push(`${rel}: no og:image pointing at ${SITE}social.jpg`);
  }
  for (const hit of new Set(text.match(ADDRESS) ?? [])) {
    if (NAMESPACES.has(hit) || (hub.origin && hit === hub.origin) || hit === invite) continue;
    if (rel === 'index.html' && hit === SITE_ORIGIN) continue;
    problems.push(`${rel}: an address off the game's origin (${hit})`);
  }
}
for (const name of SHARE_FILES) {
  if (!existsSync(join(dist, name))) problems.push(`${name}: missing (run pnpm social)`);
}
if (files.some((f) => /cover/i.test(relative(dist, f))))
  problems.push('the social card page is in the build (it belongs to vite.cover.config.ts)');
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
console.log(
  hub.origin
    ? `check-dist: Stormwatch is ON: the build reports to ${hub.origin} (docs/stormwatch.md)`
    : 'check-dist: Stormwatch is off: no hub URL; the only address off the game origin is the Discord link the player may press',
);
