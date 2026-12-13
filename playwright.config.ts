/**
 * Playwright e2e: the real game in headless Chromium with WebGPU.
 *
 * Two servers: the production build under `vite preview` (what players get) and the dev server
 * (dev routes such as `?scene=ui`). Ports come from tests/e2e/ports.ts: inside 5300-5399, with a
 * per-worktree offset so parallel checkouts never share a server.
 *
 *   pnpm gate                          "is the branch clean?": build, check, suite, walker,
 *                                      one summary (scripts/gate.ts, docs/testing.md)
 *   pnpm test:e2e                      build, serve, run everything (both projects)
 *   pnpm test:e2e:fast                 every spec but the whole-story run
 *   pnpm test:e2e:full                 the whole-story run alone (full-run.spec.ts)
 *   pnpm exec playwright test <files>  the named specs, in whichever project holds them
 *   E2E_SKIP_BUILD=1 pnpm test:e2e     reuse the dist/ already built (refused when it is stale)
 *   E2E_WORKERS=2 pnpm test:e2e        fewer browsers at once (a busy or small machine)
 *   E2E_CHROMIUM_ARGS="--flag …"       replace the WebGPU launch flags
 *
 * A failed test is never run again to see if it passes (no retries, here or in CI): a test
 * that fails once in ten is a fault to find. The reporter (tests/e2e/kit/reporter.ts) ends the
 * run with one line of reason per failure, where the game stood, and the state of the machine.
 */
import { defineConfig, devices } from '@playwright/test';
import { staleDist } from './tests/e2e/kit/dist';
import { DEV_PORT, DEV_URL, PREVIEW_PORT, PREVIEW_URL } from './tests/e2e/ports';

const isCI = !!process.env.CI;

/** Flags that give headless Chromium a WebGPU adapter: Metal on macOS, SwiftShader on Linux. */
function webgpuArgs(): string[] {
  const override = process.env.E2E_CHROMIUM_ARGS;
  if (override) return override.split(/\s+/).filter(Boolean);
  const args = ['--enable-unsafe-webgpu'];
  if (process.platform === 'darwin') args.push('--use-angle=metal');
  if (process.platform === 'linux') {
    args.push(
      '--use-angle=swiftshader',
      '--enable-features=Vulkan',
      '--use-webgpu-adapter=swiftshader',
    );
  }
  return args;
}

/** The one long spec. It has its own project, so the quick gate can leave it out. */
const FULL_RUN = '**/full-run.spec.ts';

const browser = {
  ...devices['Desktop Chrome'],
  viewport: { width: 1280, height: 720 },
  launchOptions: { args: webgpuArgs() },
};

// A dist/ that is not this source would test another game (and fail the version test for no
// fault of the branch): say so before a browser starts.
if (process.env.E2E_SKIP_BUILD && process.env.TEST_WORKER_INDEX === undefined) {
  const stale = staleDist(process.cwd());
  if (stale) {
    throw new Error(
      `E2E_SKIP_BUILD is set but ${stale}. Run \`pnpm build\`, or drop E2E_SKIP_BUILD.`,
    );
  }
}

/**
 * Browsers at once: Playwright's own choice (half the cores) unless `E2E_WORKERS` says. Not
 * lowered: on ten cores, 36 tests of four specs passed on 3 workers (2.3 min, slowest game speed
 * 0.74x) and on 5 (1.5 min, slowest 0.79x), so fewer workers bought no faster a game clock there.
 * A whole-suite comparison on a quiet machine is still owed (docs/workstreams/tests-r8.md).
 */
const workers = Number(process.env.E2E_WORKERS) || undefined;

const preview = `pnpm exec vite preview --port ${PREVIEW_PORT} --strictPort --host 127.0.0.1`;

export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/kit/warm.ts',
  testMatch: '**/*.spec.ts',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: isCI,
  retries: 0,
  workers,
  reporter: [
    ['list'],
    ['./tests/e2e/kit/reporter.ts'],
    ...(isCI ? ([['html', { open: 'never' }]] as const) : []),
  ],
  // Under test-results/, beside the reporter's summary and the gate's logs (Playwright empties
  // its own folder at the start of every run).
  outputDir: 'test-results/run',
  use: {
    baseURL: PREVIEW_URL,
    // A trace slows every test; ask for one when the facts and the screenshot are not enough.
    trace: process.env.E2E_TRACE ? 'retain-on-failure' : 'off',
  },
  projects: [
    // The quick gate: every spec but the whole-story run (`pnpm test:e2e:fast`).
    { name: 'chromium-webgpu', testIgnore: FULL_RUN, use: browser },
    // The whole story, played once: about 12 minutes on its own (`pnpm test:e2e:full`).
    { name: 'full-run', testMatch: FULL_RUN, use: browser },
  ],
  webServer: [
    {
      command: process.env.E2E_SKIP_BUILD ? preview : `pnpm build && ${preview}`,
      url: PREVIEW_URL,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      // vite.e2e.config.ts: the dev server without hot reload, so a file saved mid-run does not
      // reload the pages under test.
      command: `pnpm exec vite --config vite.e2e.config.ts --port ${DEV_PORT} --strictPort --host 127.0.0.1`,
      url: DEV_URL,
      // A shell with NODE_ENV=production would turn the dev server's `import.meta.env.DEV` off.
      env: { NODE_ENV: 'development' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
