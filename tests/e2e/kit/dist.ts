/**
 * Is dist/ the build of the source in this checkout? `E2E_SKIP_BUILD=1` serves whatever dist/
 * holds; when that is an older commit or older than the game's source, the run tests another
 * game. The config refuses to start in that case.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** What a build is made from: a change here newer than dist/ makes dist/ stale. */
const SOURCES = ['games', 'index.html', 'package.json', 'vite.config.ts'];

function newest(path: string): number {
  if (!existsSync(path)) return 0;
  const st = statSync(path);
  if (!st.isDirectory()) return /\.test\.ts$/.test(path) ? 0 : st.mtimeMs;
  let t = 0;
  for (const name of readdirSync(path)) t = Math.max(t, newest(join(path, name)));
  return t;
}

/** The commit dist/ was built from ("abc1234" or "dev"), or null when it cannot be read. */
export function distCommit(root: string): string | null {
  const assets = join(root, 'dist', 'assets');
  if (!existsSync(assets)) return null;
  for (const name of readdirSync(assets)) {
    if (!name.endsWith('.js')) continue;
    const m = /["'`]\d+\.\d+\.\d+\+([0-9a-f]{7}|dev)["'`]/.exec(
      readFileSync(join(assets, name), 'utf8'),
    );
    if (m) return m[1] as string;
  }
  return null;
}

/** Why dist/ is not this source, in words; '' when it is. */
export function staleDist(root: string): string {
  const index = join(root, 'dist', 'index.html');
  if (!existsSync(index)) return 'there is no dist/';
  let head = '';
  try {
    head = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    // No git: only the file times can speak.
  }
  const built = distCommit(root);
  if (head && built && built !== 'dev' && built !== head) {
    // Another commit, but the same game if nothing a build is made from differs between them.
    let same = false;
    try {
      execFileSync('git', ['diff', '--quiet', built, head, '--', ...SOURCES], {
        cwd: root,
        stdio: 'ignore',
      });
      same = true;
    } catch {
      // git says they differ (or does not know the commit).
    }
    if (!same)
      return `dist/ was built from commit ${built} and the game has changed since (${head})`;
  }
  const at = statSync(index).mtimeMs;
  for (const src of SOURCES) {
    if (newest(join(root, src)) > at) return `${src} has changed since dist/ was built`;
  }
  return '';
}
