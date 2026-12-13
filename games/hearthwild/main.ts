// Entry point placeholder (M0 scaffold). The shell workstream replaces this with the real boot:
// createGame, the game ctx, scenes and dev routes (docs/architecture.md).
import { createGame } from '@thunderclap-engine/engine';
import type { Scene } from '@thunderclap-engine/engine/core';
import type { Frame } from '@thunderclap-engine/engine/render';

const root = document.getElementById('app');
if (!root) throw new Error('#app missing');

const ctx = await createGame({
  root,
  title: 'Hearthwild',
  input: { bindings: { confirm: [{ key: 'Enter' }] } },
});
if (ctx) {
  const boot: Scene<typeof ctx, Frame> = {
    name: 'boot',
    render(frame) {
      frame.clear(0.027, 0.02, 0.04);
    },
  };
  ctx.stack.push(boot);
  ctx.loop.start();
}
