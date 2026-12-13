/**
 * The reporter a PM reads: after the run, one block per failed test with a one-line reason,
 * the failing line of the spec, where the game stood, and how fast the game was running; then
 * the counts and the state of the machine. The same goes to a JSON file for the gate
 * (`E2E_SUMMARY`, default test-results/e2e-summary.json).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import type {
  FullConfig,
  FullResult,
  Reporter,
  Suite,
  TestCase,
  TestError,
  TestResult,
} from '@playwright/test/reporter';
import { type Machine, machine } from './machine';

export interface FailureLine {
  /** `file:line` of the test, from the repo root: what to pass to `playwright test`. */
  id: string;
  project: string;
  title: string;
  status: string;
  /** One line: what went wrong. */
  why: string;
  /** `file:line  source` of the failing line in the spec or helper. */
  at: string;
  /** Where the game stood (the fixture's reading of the screen). */
  where: string;
  /** Game speed against the wall during the test; null when not measured. */
  pace: number | null;
  seconds: number;
}

export interface Summary {
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  seconds: number;
  workers: number;
  status: string;
  /** Tests whose game ran under 0.8 of real time: a measure of load on the run. */
  slow: number;
  /** Median game speed over the tests that measured one. */
  pace: number | null;
  /** The slowest test's game speed. */
  slowest: number | null;
  machineBefore: string;
  machineAfter: string;
  quiet: boolean;
  failures: FailureLine[];
}

// biome-ignore lint/suspicious/noControlCharactersInRegex: strips terminal colours
const ANSI = /\u001b\[[0-9;]*m/g;
const clean = (s: string): string => s.replace(ANSI, '');
const one = (s: string, max = 300): string => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** Playwright's many-line error as one line: the claim, then expected and received. */
export function reason(err: TestError | undefined): string {
  if (!err) return 'no error was recorded';
  const text = clean(err.message ?? err.value ?? '');
  const lines = text.split('\n').map((l) => l.trim());
  const head = (lines[0] ?? '').replace(/^Error:\s*/, '');
  const pick = (label: string): string => {
    const l = lines.find((x) => x.startsWith(label));
    return l ? one(l, 120) : '';
  };
  // A list compared with a list prints as a diff: its added lines are what was found.
  // (Not the brackets of the list itself: "+ Array [" and "+ ]".)
  const found = lines.filter(
    (l) =>
      /^\+\s+\S/.test(l) &&
      !l.startsWith('+ Received') &&
      !/^\+\s+(Array \[|\]|Object \{|\})$/.test(l),
  );
  const diff = found.length
    ? `found: ${found
        .slice(0, 4)
        .map((l) => l.replace(/^\+\s+/, '').replace(/,$/, ''))
        .join('; ')}${found.length > 4 ? `; and ${found.length - 4} more` : ''}`
    : '';
  const parts = [
    head,
    pick('Locator:'),
    pick('Expected'),
    pick('Received'),
    diff,
    pick('Timeout:'),
  ];
  // Our own helpers put where the game stood on a line that starts "now:".
  return one(parts.filter(Boolean).join(' | '));
}

/** `file:line  source` for a place in the code. */
function lineAt(file: string, line: number, root: string): string {
  let src = '';
  try {
    src = (readFileSync(file, 'utf8').split('\n')[line - 1] ?? '').trim();
  } catch {
    // The file moved since the run: the place alone will do.
  }
  return `${relative(root, file)}:${line}${src ? `  ${one(src, 140)}` : ''}`;
}

/**
 * The line of the spec that failed. When the error was thrown inside a helper, the spec's own
 * line (from the stack) comes first and the helper's after it.
 */
function sourceLine(err: TestError | undefined, root: string): string {
  const loc = err?.location;
  if (!loc) return '';
  const thrown = lineAt(loc.file, loc.line, root);
  if (/\.spec\.ts$/.test(loc.file)) return thrown;
  const m = /\(?([^\s()]+\.spec\.ts):(\d+):\d+\)?/.exec(clean(err?.stack ?? ''));
  if (!m) return thrown;
  return `${lineAt(m[1] as string, Number(m[2]), root)}  (thrown in ${relative(root, loc.file)}:${loc.line})`;
}

const note = (r: TestResult, t: TestCase, type: string): string =>
  [...r.annotations, ...t.annotations].find((a) => a.type === type)?.description ?? '';

export default class GateReporter implements Reporter {
  private root = process.cwd();
  private workers = 0;
  private before: Machine | null = null;
  private last = new Map<TestCase, TestResult>();

  onBegin(config: FullConfig, _suite: Suite): void {
    this.root = config.rootDir ? resolve(config.rootDir, '..', '..') : process.cwd();
    // The config's rootDir is tests/e2e; fall back to the cwd when the layout changes.
    try {
      readFileSync(resolve(this.root, 'package.json'));
    } catch {
      this.root = process.cwd();
    }
    this.workers = config.workers;
    this.before = machine(this.root);
    console.log(`machine: ${this.before.say}`);
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    this.last.set(test, result);
  }

  onEnd(result: FullResult): void {
    const after = machine(this.root, { own: true });
    const failures: FailureLine[] = [];
    const paces: number[] = [];
    let passed = 0;
    let flaky = 0;
    let skipped = 0;
    for (const [test, r] of this.last) {
      const pace = Number(note(r, test, 'game-speed'));
      if (Number.isFinite(pace) && pace > 0) paces.push(pace);
      const outcome = test.outcome();
      if (outcome === 'skipped') skipped++;
      else if (outcome === 'expected') passed++;
      else {
        if (outcome === 'flaky') flaky++;
        // The first failed try is the one that says why.
        const bad = test.results.find((x) => x.status !== 'passed' && x.status !== 'skipped') ?? r;
        const err = bad.errors[0] ?? bad.error;
        const p = Number(note(bad, test, 'game-speed'));
        failures.push({
          id: `${relative(this.root, test.location.file)}:${test.location.line}`,
          project: test.parent.project()?.name ?? '',
          title: test.titlePath().slice(3).join(' › '),
          status: outcome === 'flaky' ? 'flaky' : bad.status,
          why: reason(err),
          at: sourceLine(bad.errors.find((e) => e.location) ?? err, this.root),
          where: note(bad, test, 'where'),
          pace: Number.isFinite(p) && p > 0 ? p : null,
          seconds: Math.round(bad.duration / 1000),
        });
      }
    }
    paces.sort((a, b) => a - b);
    const summary: Summary = {
      passed,
      failed: failures.filter((f) => f.status !== 'flaky').length,
      flaky,
      skipped,
      seconds: Math.round(result.duration / 1000),
      workers: this.workers,
      status: result.status,
      slow: paces.filter((p) => p < 0.8).length,
      pace: paces.length ? (paces[Math.floor(paces.length / 2)] as number) : null,
      slowest: paces.length ? (paces[0] as number) : null,
      machineBefore: this.before?.say ?? '',
      machineAfter: after.say,
      quiet: (this.before?.quiet ?? false) && after.quiet,
      failures,
    };
    const out = process.env.E2E_SUMMARY || resolve(this.root, 'test-results', 'e2e-summary.json');
    try {
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, `${JSON.stringify(summary, null, 2)}\n`);
    } catch (err) {
      console.log(`could not write ${out}: ${String(err)}`);
    }
    console.log(sayRun(summary));
  }

  printsToStdio(): boolean {
    return false;
  }
}

/** The block printed after a run (also used by the gate). */
export function sayRun(s: Summary, label = 'browser suite'): string {
  const lines: string[] = ['', `── ${label} ──────────────────────────────────────────────`];
  for (const f of s.failures) {
    lines.push(`✘ ${f.id} › ${f.title}${f.status === 'failed' ? '' : `  [${f.status}]`}`);
    lines.push(`    why:   ${f.why}`);
    if (f.at) lines.push(`    line:  ${f.at}`);
    if (f.where) lines.push(`    where: ${f.where}`);
    if (f.pace !== null && f.pace < 0.8)
      lines.push(`    pace:  the game ran at ${f.pace.toFixed(2)}x of real time in this test`);
  }
  const mins = (s.seconds / 60).toFixed(1);
  lines.push(
    `${s.passed} passed, ${s.failed} failed` +
      (s.flaky ? `, ${s.flaky} flaky` : '') +
      (s.skipped ? `, ${s.skipped} skipped` : '') +
      ` in ${mins} min on ${s.workers} worker${s.workers === 1 ? '' : 's'}` +
      (s.status === 'interrupted' || s.status === 'timedout' ? ` (${s.status})` : ''),
  );
  if (s.pace !== null)
    lines.push(
      `game speed: median ${s.pace.toFixed(2)}x of real time, slowest ${(s.slowest ?? 0).toFixed(2)}x; ` +
        `${s.slow} test${s.slow === 1 ? '' : 's'} under 0.8x`,
    );
  lines.push(`machine before: ${s.machineBefore}`, `machine after:  ${s.machineAfter}`);
  if (!s.quiet && s.failures.length > 0)
    lines.push('The machine was not quiet: read the failures above as suspects, not as a verdict.');
  return lines.join('\n');
}
