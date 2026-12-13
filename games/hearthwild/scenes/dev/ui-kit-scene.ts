/**
 * Dev route `?scene=ui`: every widget of the parchment kit on one page, for looking at and for
 * the e2e screenshot. Not reachable in production builds.
 */

import type { Frame } from '@thunderclap-engine/engine/render';
import { h, menuNav } from '@thunderclap-engine/engine/ui';
import type { GameCtx, GameScene } from '../../game/ctx';
import {
  button,
  chip,
  confirmPanel,
  glyphPair,
  keyGlyph,
  lanternMeter,
  mountScreen,
  note,
  objectiveChip,
  promptChip,
  type Screen,
  toast,
} from '../../ui/kit';

const NAV = { up: 'menuUp', down: 'menuDown', confirm: 'confirm' } as const;

const section = (title: string, ...children: Node[]): HTMLElement =>
  h('section', { 'data-kit': title }, h('h4', null, title), ...children);

export function createUiKitScene(): GameScene {
  let ctx: GameCtx;
  let screen: Screen | null = null;
  return {
    name: 'ui',
    enter(c) {
      ctx = c;
      screen = mountScreen(ctx, 'kit', { backdrop: true });
      const done = objectiveChip('Gather three logs');
      done.complete();
      const meters = [1, 0.6, 0.2, 0].map((v) => lanternMeter('Lantern', v).element);
      screen.element.append(
        h('h2', null, 'The parchment kit'),
        section(
          'chip',
          chip('Parchment chip'),
          chip('Dusk chip', 'dusk'),
          chip('Lantern chip', 'lantern'),
          chip('Sage chip', 'sage'),
        ),
        section(
          'note',
          note(
            'A note',
            'Notes hold a few lines of body text under a display-face title.',
            'A second paragraph.',
          ),
        ),
        section(
          'button',
          button(ctx, 'Primary', () => toast(ctx, 'Primary pressed', 'success'), {
            variant: 'primary',
          }),
          button(ctx, 'Default', () => toast(ctx, 'Default pressed')),
          button(ctx, 'Ghost', () => toast(ctx, 'Ghost pressed'), { variant: 'ghost' }),
          button(ctx, 'Disabled', () => {}, { disabled: true }),
        ),
        section(
          'keyGlyph',
          h(
            'div',
            { class: 'hw-row' },
            keyGlyph(ctx, 'interact'),
            keyGlyph(ctx, 'strike'),
            keyGlyph(ctx, 'sidestep'),
            keyGlyph(ctx, 'pause'),
            keyGlyph(ctx, 'ledger'),
            glyphPair('W A S D', 'Left stick'),
          ),
          chip('Glyphs follow the device used last', 'dusk'),
        ),
        section(
          'promptChip',
          promptChip(ctx, 'interact', 'Light the fire'),
          promptChip(ctx, 'eat', 'Eat supper', 'dusk'),
          promptChip(ctx, 'confirm', 'Turn the page', 'lantern'),
        ),
        section(
          'objectiveChip',
          objectiveChip('Find the keeper of the High Draught').element,
          done.element,
        ),
        section('meter', ...meters),
        section(
          'toast',
          h(
            'div',
            { class: 'hw-row' },
            button(ctx, 'Info', () => toast(ctx, 'The kettle is on.', 'info')),
            button(ctx, 'Success', () => toast(ctx, 'Twigjack came home.', 'success')),
            button(ctx, 'Warn', () => toast(ctx, 'The lantern is low.', 'warn')),
            button(ctx, 'Danger', () => toast(ctx, 'The blight is close.', 'danger')),
          ),
        ),
        section(
          'panel',
          h(
            'div',
            { class: 'hw-row' },
            button(ctx, 'Pause', () => ctx.panels.pause()),
            button(ctx, 'Settings', () => ctx.panels.settings()),
            button(ctx, 'How to play', () => ctx.panels.howToPlay()),
            button(ctx, 'Confirm', () =>
              confirmPanel(ctx, {
                title: 'A question?',
                body: 'Confirm panels start on the safe answer.',
                yes: 'Do it',
                no: 'Leave it',
                onYes: () => toast(ctx, 'Done.', 'success'),
              }),
            ),
          ),
        ),
      );
    },
    exit() {
      screen?.dispose();
      screen = null;
    },
    update() {
      if (screen && !ctx.ui.stack.hasModal) menuNav(ctx.input, screen.element, NAV);
    },
    render(frame: Frame) {
      frame.clear(0.165, 0.141, 0.2);
    },
  };
}
