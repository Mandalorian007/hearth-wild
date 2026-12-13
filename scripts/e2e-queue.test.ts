import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { release, tryTake } from '../tests/e2e/kit/queue';

const file = (): string => join(mkdtempSync(join(tmpdir(), 'hw-queue-')), 'lock');

describe('the browser queue', () => {
  it('gives the lock to the first run and names it to the second', () => {
    const f = file();
    expect(tryTake('/a/first', f, process.pid)).toBeNull();
    // Another live process asks: it is told who holds it. (The parent is alive and is not us.)
    const h = tryTake('/a/second', f, process.ppid);
    expect(h).toMatchObject({ pid: process.pid, checkout: 'first' });
  });

  it('gives it back only when its own', () => {
    const f = file();
    tryTake('/a/first', f, process.pid);
    release(f, process.ppid);
    expect(existsSync(f)).toBe(true);
    release(f, process.pid);
    expect(existsSync(f)).toBe(false);
  });

  it("takes over a dead run's lock, and a half-written one", async () => {
    const f = file();
    const child = spawn(process.execPath, ['-e', '']);
    const dead = child.pid as number;
    await new Promise((r) => child.on('exit', r));
    writeFileSync(f, JSON.stringify({ pid: dead, checkout: 'gone', since: 0 }));
    expect(tryTake('/a/next', f, process.pid)).toBeNull();
    release(f, process.pid);
    writeFileSync(f, '{"pid":');
    expect(tryTake('/a/next', f, process.pid)).toBeNull();
  });
});
