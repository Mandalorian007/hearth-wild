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
