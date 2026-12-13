import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// GitHub Pages serves the game from a sub-path (/hearth-wild/): every asset URL must be
// relative (base: './').
export default defineConfig({
  base: './',
  resolve: {
    alias: {
      '@game': fileURLToPath(new URL('./games/hearthwild', import.meta.url)),
    },
  },
  // Agent worktrees live under .claude/ inside the repo. Without this the dev server sees their
  // edits (and test output) as its own and reloads the page mid-test.
  server: {
    watch: { ignored: ['**/.claude/**', '**/test-results/**', '**/docs/**', '**/dist/**'] },
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 4096,
  },
  test: {
    include: ['games/**/*.test.ts', 'tests/unit/**/*.test.ts', 'scripts/**/*.test.ts'],
    testTimeout: 30_000,
  },
});
