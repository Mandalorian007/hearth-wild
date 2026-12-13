/**
 * Playwright e2e: the real game in headless Chromium with WebGPU.
 *
 * Two servers: the production build under `vite preview` (what players get) and the dev server
 * (dev routes such as `?scene=ui`). Ports come from tests/e2e/ports.ts: inside 5300-5399, with a
 * per-worktree offset so parallel checkouts never share a server.
 *
 *   pnpm test:e2e                      build, serve, run everything (both projects)
 *   pnpm test:e2e:fast                 the quick gate: every spec but the whole-story run
 *   pnpm test:e2e:full                 the whole-story run alone (full-run.spec.ts)
 *   pnpm exec playwright test <files>  the named specs, in whichever project holds them
 *   E2E_SKIP_BUILD=1 pnpm test:e2e     reuse the dist/ already built
 *   E2E_CHROMIUM_ARGS="--flag …"       replace the WebGPU launch flags
 */
import { defineConfig, devices } from '@playwright/test';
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

const preview = `pnpm exec vite preview --port ${PREVIEW_PORT} --strictPort --host 127.0.0.1`;

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.spec.ts',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['list'], ['html', { open: 'never' }]] : 'list',
  outputDir: 'test-results',
  use: {
    baseURL: PREVIEW_URL,
    trace: isCI ? 'on-first-retry' : 'off',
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
      command: `pnpm exec vite --port ${DEV_PORT} --strictPort --host 127.0.0.1`,
      url: DEV_URL,
      // A shell with NODE_ENV=production would turn the dev server's `import.meta.env.DEV` off.
      env: { NODE_ENV: 'development' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
