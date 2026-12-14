import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The social card page: a separate build, so the game's own bundle stays exactly as it was and
// nothing of the card page ships in dist/. Local only: `pnpm social` builds it into
// build/cover-image/ (ignored by git) and saves public/social.jpg and
// public/apple-touch-icon.png (scripts/cover/), which are committed and ship with the Pages
// build. To look at the page while changing it: `pnpm exec vite -c vite.cover.config.ts`.
const root = fileURLToPath(new URL('./games/hearthwild/cover', import.meta.url));

export default defineConfig({
  root,
  base: './',
  publicDir: false,
  resolve: {
    alias: {
      '@game': fileURLToPath(new URL('./games/hearthwild', import.meta.url)),
    },
  },
  build: {
    target: 'es2022',
    outDir: fileURLToPath(new URL('./build/cover-image', import.meta.url)),
    emptyOutDir: true,
    assetsInlineLimit: 4096,
  },
});
