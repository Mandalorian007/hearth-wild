/**
 * One browser run at a time on a machine, across every checkout.
 *
 * Why: several suites at once starve each other's frames, the game's clock slows, tests fail
 * for the machine, and the re-runs add more load. Measured on ten cores: three runs at once,
 * load 20, 62 browser processes, and a whole suite that had done 62 of 290 tests in 4 minutes.
 *
 * How: a lock file in the system's temp folder, holding the run's pid, its checkout and when
 * it began. A run that finds it held by a live process waits its turn and says who it is
 * waiting for every 30 s; a dead process's lock is taken over. Released when the run ends,
 * however it ends. `E2E_NO_QUEUE=1` skips it (CI, where the machine is the run's own).
 */
import { closeSync, openSync, readFileSync, unlinkSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

export const LOCK = join(tmpdir(), 'hearthwild-e2e.lock');

/** The longest a run waits its turn, in minutes (`E2E_QUEUE_MINUTES`). */
const MOST_MINUTES = Number(process.env.E2E_QUEUE_MINUTES) || 30;

interface Holder {
  pid: number;
  checkout: string;
  since: number;
}

function holder(file: string): Holder | null {
  try {
    const h = JSON.parse(readFileSync(file, 'utf8')) as Holder;
    return typeof h.pid === 'number' ? h : null;
  } catch {
    return null;
  }
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // No such process: dead. Any other answer (not ours to signal) means it is there.
    return (err as NodeJS.ErrnoException).code !== 'ESRCH';
  }
}

/** Take the lock if it is free or its holder is dead. Returns the live holder otherwise. */
export function tryTake(root: string, file = LOCK, pid = process.pid): Holder | null {
  for (let go = 0; go < 3; go++) {
    try {
      const fd = openSync(file, 'wx');
      writeSync(fd, JSON.stringify({ pid, checkout: basename(root), since: Date.now() }));
      closeSync(fd);
      return null;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    }
    const h = holder(file);
    if (h && h.pid !== pid && alive(h.pid)) return h;
    if (h && h.pid === pid) return null;
    // Dead holder, or a file half written: clear it and try again.
    try {
      unlinkSync(file);
    } catch {
      // Another run cleared it first.
    }
  }
  return holder(file);
}

/** Give the lock back, if it is this process's. */
export function release(file = LOCK, pid = process.pid): void {
  if (holder(file)?.pid !== pid) return;
  try {
    unlinkSync(file);
  } catch {
    // Already gone.
  }
}

const minutes = (ms: number): string => `${(ms / 60_000).toFixed(1)} min`;

/**
 * Wait for this run's turn, then hold the lock until `release` (also called when the process
 * exits or is interrupted). Throws after `MOST_MINUTES` with who was in the way.
 */
export async function takeTurn(root: string): Promise<void> {
  if (process.env.E2E_NO_QUEUE) return;
  const t0 = Date.now();
  let said = 0;
  for (;;) {
    const h = tryTake(root);
    if (!h) break;
    const waited = Date.now() - t0;
    if (waited > MOST_MINUTES * 60_000) {
      throw new Error(
        `waited ${minutes(waited)} for a turn at the browser: pid ${h.pid} (${h.checkout}) has held ` +
          `${LOCK} for ${minutes(Date.now() - h.since)}. Stop that run, or wait for it; ` +
          'E2E_NO_QUEUE=1 runs beside it and makes both results worthless.',
      );
    }
    if (Date.now() - said >= 30_000) {
      said = Date.now();
      console.log(
        `queue: waiting for a turn at the browser; pid ${h.pid} (${h.checkout}) has had it for ` +
          `${minutes(Date.now() - h.since)}. Waited ${minutes(waited)} of at most ${MOST_MINUTES} min.`,
      );
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  if (said) console.log(`queue: this run's turn, after ${minutes(Date.now() - t0)}.`);
  process.on('exit', () => release());
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
    process.on(sig, () => {
      release();
      process.exit(130);
    });
  }
}
