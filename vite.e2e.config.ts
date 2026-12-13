/**
 * The dev server as the browser tests use it: the same game, but it never pushes a change to
 * an open page. Without this, saving a source file (or another tool touching one) in the
 * middle of a run reloads every page under test, and tests fail for no reason of their own.
 * A run tests the source as it stood when the page loaded it.
 */
import { mergeConfig } from 'vite';
import base from './vite.config.ts';

export default mergeConfig(base, {
  server: { hmr: false, watch: null },
});
