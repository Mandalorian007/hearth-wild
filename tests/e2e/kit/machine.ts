/**
 * Is this machine fit to give a verdict? A browser suite measured beside other suites tells
 * you about the machine, not the branch: the game runs slow (clock.ts) and tests that pass
 * alone fail. This reads the load and finds other checkouts' Playwright runs and Vite servers,
 * for the gate (which refuses) and for the reporter (which says so beside the results).
 */
import { execFileSync } from 'node:child_process';
import { cpus, loadavg } from 'node:os';

export interface Neighbour {
  pid: number;
  kind: 'playwright' | 'vite';
  /** The checkout it runs in ('' when it could not be read). */
  cwd: string;
}

export interface Machine {
  cores: number;
  /** One-minute load average. */
  load: number;
  /** Runs and servers that belong to another checkout. */
  neighbours: Neighbour[];
  /** True when a whole-suite result from this machine can be read as a verdict. */
  quiet: boolean;
  /** One line for a person. */
  say: string;
}

const run = (cmd: string, args: string[]): string => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return '';
  }
};

/** The working directories of `pids`, in one `lsof` call. */
function cwds(pids: number[]): Map<number, string> {
  const out = new Map<number, string>();
  if (pids.length === 0) return out;
  const text = run('lsof', ['-a', '-d', 'cwd', '-Fn', '-p', pids.join(',')]);
  let pid = 0;
  for (const line of text.split('\n')) {
    if (line.startsWith('p')) pid = Number(line.slice(1));
    else if (line.startsWith('n') && pid) out.set(pid, line.slice(1));
  }
  return out;
}

/**
 * Load a whole-suite run may start under, per core. Measured on ten cores
 * (docs/workstreams/tests-r8.md): at load 28 the game ran at 0.57x to 0.74x of real time; 36
 * tests started at load 4.6 to 9.3 all passed, the slowest at 0.74x. Half a core each is where
 * those passing runs began, not a proven edge: move it only with a whole-suite measurement.
 * `E2E_MAX_LOAD` overrides it (a number per core).
 */
export const MAX_LOAD_PER_CORE = Number(process.env.E2E_MAX_LOAD) || 0.5;

/**
 * Read the machine. `root` is this checkout. `own: true` is for a reading taken at the end of
 * a run: the load is then mostly the run's own, so only other checkouts' runs count against it.
 */
export function machine(root: string = process.cwd(), opts: { own?: boolean } = {}): Machine {
  const cores = cpus().length || 1;
  const load = loadavg()[0] ?? 0;
  const found: { pid: number; kind: Neighbour['kind'] }[] = [];
  for (const line of run('ps', ['-axo', 'pid=,command=']).split('\n')) {
    const m = /^\s*(\d+)\s+(.*)$/.exec(line);
    if (!m) continue;
    const pid = Number(m[1]);
    const cmd = m[2] as string;
    if (pid === process.pid) continue;
    if (/@playwright\/test\/cli\.js\s+test\b/.test(cmd)) found.push({ pid, kind: 'playwright' });
    else if (/vite\/bin\/vite\.js/.test(cmd)) found.push({ pid, kind: 'vite' });
  }
  const where = cwds(found.map((f) => f.pid));
  const neighbours: Neighbour[] = [];
  for (const f of found) {
    const cwd = where.get(f.pid) ?? '';
    if (cwd === root) continue;
    neighbours.push({ ...f, cwd });
  }
  const runs = neighbours.filter((n) => n.kind === 'playwright');
  const servers = neighbours.filter((n) => n.kind === 'vite');
  const busy = !opts.own && load > cores * MAX_LOAD_PER_CORE;
  const quiet = runs.length === 0 && !busy;
  const bits = [
    `load ${load.toFixed(1)} on ${cores} cores${opts.own ? ' (this run included)' : ''}`,
  ];
  if (runs.length > 0) {
    const names = [...new Set(runs.map((n) => n.cwd.split('/').pop() || `pid ${n.pid}`))];
    bits.push(
      `${runs.length} other Playwright run${runs.length > 1 ? 's' : ''} (${names.join(', ')})`,
    );
  }
  if (servers.length > 0)
    bits.push(`${servers.length} other Vite server${servers.length > 1 ? 's' : ''}`);
  return {
    cores,
    load,
    neighbours,
    quiet,
    say: `${bits.join('; ')}: ${quiet ? 'quiet' : 'NOT quiet, a result from this run is not a verdict'}`,
  };
}
