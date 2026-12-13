/**
 * The gate: one command that answers "is this branch clean?".
 *
 *   pnpm gate                     build once, then check, browser suite, whole-story walker
 *   pnpm gate --only=suite        some parts: build, check, suite, walker (comma separated)
 *   pnpm gate --skip=walker       all parts but these
 *   pnpm gate --anyway            run on a busy machine (the summary says it is no verdict)
 *   pnpm gate --no-recheck        do not run failed browser tests again alone
 *   pnpm gate --recheck-walker    also run a failed walker again alone (about 30 minutes)
 *
 * It refuses to start while another checkout runs Playwright or the load is high: a browser
 * suite measured beside other suites fails tests that are right (tests/e2e/kit/machine.ts).
 * Every browser test that fails is run once more alone. That is a RE-CHECK: it tells the
 * reader whether the failure needs company to show, it never turns a failure into a pass.
 * Exit code: 0 only when every part passed; 1 when any failed; 2 when it refused to start.
 * Logs and the summary are kept in test-results/gate/.
 */
import { spawn } from 'node:child_process';
import {
  createWriteStream,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { machine } from '../tests/e2e/kit/machine';
import type { FailureLine, Summary } from '../tests/e2e/kit/reporter';

const PARTS = ['build', 'check', 'suite', 'walker'] as const;

const root = process.cwd();
const out = join(root, 'test-results', 'gate');
const args = process.argv.slice(2);
const flag = (name: string): boolean => args.includes(`--${name}`);
const list = (name: string): string[] => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a
    ? a
        .slice(name.length + 3)
        .split(',')
        .filter(Boolean)
    : [];
};

if (flag('help')) {
  const text = readFileSync(new URL(import.meta.url), 'utf8');
  console.log(text.slice(text.indexOf('/**') + 4, text.indexOf(' */')).replace(/^ \* ?/gm, ''));
  process.exit(0);
}

for (const name of [...list('only'), ...list('skip')]) {
  if (!(PARTS as readonly string[]).includes(name)) {
    console.error(`gate: no part called "${name}". Parts: ${PARTS.join(', ')}.`);
    process.exit(2);
  }
}
const only = list('only');
const skip = list('skip');
const parts = PARTS.filter((p) => (only.length === 0 || only.includes(p)) && !skip.includes(p));
const browser = parts.includes('suite') || parts.includes('walker');

interface Step {
  part: string;
  ok: boolean;
  seconds: number;
  /** One line for the summary. */
  say: string;
  summary?: Summary;
}

const mins = (s: number): string => (s >= 90 ? `${(s / 60).toFixed(1)} min` : `${Math.round(s)} s`);

/** Run a command, show its output and keep it in a log. Resolves with the exit code. */
function run(
  name: string,
  cmd: string,
  argv: string[],
  env: Record<string, string> = {},
): Promise<number> {
  return new Promise((done) => {
    const log = createWriteStream(join(out, `${name}.log`));
    console.log(`\n▶ ${name}: ${cmd} ${argv.join(' ')}`);
    const child = spawn(cmd, argv, {
      cwd: root,
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk: Buffer) => {
        process.stdout.write(chunk);
        log.write(chunk);
      });
    }
    const stop = (): void => {
      child.kill('SIGTERM');
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
    child.on('close', (code) => {
      process.off('SIGINT', stop);
      process.off('SIGTERM', stop);
      log.end(() => done(code ?? 1));
    });
  });
}

const tail = (name: string, n: number): string => {
  try {
    const lines = readFileSync(join(out, `${name}.log`), 'utf8')
      .trimEnd()
      .split('\n');
    return lines.slice(-n).join('\n');
  } catch {
    return '';
  }
};

const readSummary = (file: string): Summary | undefined => {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as Summary;
  } catch {
    return undefined;
  }
};

/** One Playwright run; its summary comes from the kit reporter. */
async function playwright(
  name: string,
  argv: string[],
): Promise<{ code: number; summary?: Summary }> {
  const file = join(out, `${name}.json`);
  rmSync(file, { force: true });
  const code = await run(name, 'pnpm', ['exec', 'playwright', 'test', ...argv], {
    E2E_SKIP_BUILD: '1',
    E2E_SUMMARY: file,
    E2E_GATE: '1',
  });
  return { code, summary: readSummary(file) };
}

const key = (f: FailureLine): string => `${f.id} › ${f.title}`;

async function main(): Promise<number> {
  mkdirSync(out, { recursive: true });
  const began = Date.now();
  const before = machine(root);
  console.log(`gate: ${parts.join(', ')}\nmachine: ${before.say}`);
  if (browser && !before.quiet && !flag('anyway')) {
    console.error(
      '\ngate: REFUSED. Browser tests on a busy machine fail for the machine, not for the branch.\n' +
        before.neighbours
          .filter((n) => n.kind === 'playwright')
          .map((n) => `  Playwright pid ${n.pid} in ${n.cwd || 'an unknown folder'}\n`)
          .join('') +
        '  Wait until it is quiet, or run `pnpm gate --anyway` and read the result as a suspect list.\n' +
        '  Parts that need no browser run any time: `pnpm gate --only=build,check`.',
    );
    return 2;
  }

  const steps: Step[] = [];
  const timed = async (
    part: string,
    fn: () => Promise<Omit<Step, 'part' | 'seconds'>>,
  ): Promise<Step> => {
    const t = Date.now();
    const step = { part, ...(await fn()), seconds: (Date.now() - t) / 1000 };
    steps.push(step);
    return step;
  };

  // Build once; every browser run below serves this dist.
  if (parts.includes('build')) {
    const s = await timed('build', async () => {
      const code = await run('build', 'pnpm', ['build']);
      return { ok: code === 0, say: code === 0 ? 'built' : `pnpm build failed (exit ${code})` };
    });
    if (!s.ok)
      return finish(
        steps,
        began,
        before.quiet,
        new Map(),
        'the build failed, so nothing after it ran',
      );
  } else if (browser && !existsSync(join(root, 'dist', 'index.html'))) {
    console.error('gate: no dist/ to serve. Run with the build part, or `pnpm build` first.');
    return 2;
  }

  if (parts.includes('check')) {
    await timed('check', async () => {
      const code = await run('check', 'pnpm', ['check']);
      return {
        ok: code === 0,
        say:
          code === 0
            ? 'typecheck, lint, boundaries, public, unit tests'
            : `pnpm check failed (exit ${code})`,
      };
    });
  }

  const rechecked = new Map<string, 'failed again alone' | 'passed alone' | 'not re-checked'>();
  const browserStep = async (
    part: 'suite' | 'walker',
    project: string,
    recheck: boolean,
  ): Promise<void> => {
    const step = await timed(part, async () => {
      const r = await playwright(part, [`--project=${project}`]);
      const s = r.summary;
      if (!s)
        return {
          ok: false,
          say: `no result: Playwright did not get as far as the tests (exit ${r.code})`,
        };
      const ok = r.code === 0 && s.failed === 0 && s.flaky === 0 && s.passed > 0;
      return { ok, summary: s, say: `${s.passed} passed, ${s.failed + s.flaky} failed` };
    });
    const failures = step.summary?.failures ?? [];
    for (const f of failures) rechecked.set(key(f), 'not re-checked');
    if (failures.length === 0 || !recheck) return;
    if (failures.length > 12) {
      console.log(`\n${failures.length} failures: too many to be worth a re-check.`);
      return;
    }
    // RE-CHECK: the failed tests again, one at a time. Never counted as a pass.
    await timed(`${part} re-check`, async () => {
      const ids = [...new Set(failures.map((f) => f.id))];
      const r = await playwright(`${part}-recheck`, [
        `--project=${project}`,
        '--workers=1',
        ...ids,
      ]);
      if (!r.summary) return { ok: true, say: 're-check did not run' };
      const again = new Set(r.summary.failures.map(key));
      for (const f of failures)
        rechecked.set(key(f), again.has(key(f)) ? 'failed again alone' : 'passed alone');
      const n = failures.filter((f) => again.has(key(f))).length;
      return {
        ok: true,
        say: `${n} of ${failures.length} failed again alone (a re-check, not a result)`,
      };
    });
  };

  if (parts.includes('suite')) await browserStep('suite', 'chromium-webgpu', !flag('no-recheck'));
  if (parts.includes('walker')) await browserStep('walker', 'full-run', flag('recheck-walker'));

  const quiet = !browser || (before.quiet && steps.every((s) => s.summary?.quiet !== false));
  return finish(steps, began, quiet, rechecked, '');
}

function finish(
  steps: Step[],
  began: number,
  quiet: boolean,
  rechecked: Map<string, string>,
  note: string,
): number {
  const lines: string[] = ['', '════════════════ gate ════════════════'];
  for (const s of steps) {
    const mark = s.part.endsWith('re-check') ? '·' : s.ok ? '✓' : '✘';
    lines.push(`${mark} ${s.part.padEnd(16)} ${s.say}  (${mins(s.seconds)})`);
  }
  for (const s of steps) {
    if (s.ok || s.part.endsWith('re-check')) continue;
    if (!s.summary) {
      lines.push(
        '',
        `── ${s.part}: last lines of test-results/gate/${s.part}.log`,
        tail(s.part, 25),
      );
      continue;
    }
    lines.push('', `── ${s.part}: ${s.summary.failures.length} failed`);
    for (const f of s.summary.failures) {
      lines.push(`✘ ${f.id} › ${f.title}${f.status === 'failed' ? '' : `  [${f.status}]`}`);
      lines.push(`    why:      ${f.why}`);
      if (f.at) lines.push(`    line:     ${f.at}`);
      if (f.where) lines.push(`    where:    ${f.where}`);
      if (f.pace !== null && f.pace < 0.8)
        lines.push(`    pace:     the game ran at ${f.pace.toFixed(2)}x of real time`);
      lines.push(`    re-check: ${rechecked.get(key(f)) ?? 'not re-checked'}`);
    }
    lines.push(
      `machine before: ${s.summary.machineBefore}`,
      `machine after:  ${s.summary.machineAfter}`,
    );
  }
  const failed = steps.filter((s) => !s.ok && !s.part.endsWith('re-check'));
  const total = (Date.now() - began) / 1000;
  lines.push('');
  if (note) lines.push(note);
  if (failed.length === 0) {
    lines.push(`GATE: CLEAN (${parts.join(', ')}) in ${mins(total)}`);
    if (parts.length < PARTS.length)
      lines.push(`  not run: ${PARTS.filter((p) => !parts.includes(p)).join(', ')}`);
  } else {
    lines.push(
      `GATE: NOT CLEAN: ${failed.map((s) => s.part).join(', ')} failed, in ${mins(total)}`,
    );
    if (!quiet)
      lines.push(
        '  The machine was not quiet during this run: the failures are suspects, not a verdict.',
        '  Run the gate again when nothing else is running before blaming the branch.',
      );
  }
  const text = lines.join('\n');
  console.log(text);
  try {
    writeFileSync(join(out, 'summary.txt'), `${text}\n`);
  } catch {
    // The summary is on the screen; the file is a convenience.
  }
  return failed.length === 0 ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
