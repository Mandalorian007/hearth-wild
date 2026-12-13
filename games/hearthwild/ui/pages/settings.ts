/**
 * The Settings page of the book (`ui/menu.ts`): Sound, Comfort, Touch where there is a touch
 * screen, Stormwatch while it is on, and last "The story" (Close the book, Reset story), each
 * behind its question.
 */

import { h, slider, toggle } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import type { GameCtx } from '../../game/ctx';
import { EFFECTS_LEVELS, TEXT_SCALES } from '../../game/save';
import type { FramePage } from '../frame';
import { button, confirmPanel, toast } from '../kit';
import { inputMode, touchSettingsSection } from '../touch';

const pct = (v: number): string => `${Math.round(v * 100)}%`;

const VOLUME_BUSES = ['master', 'music', 'sfx', 'ui'] as const;

export interface SettingsPageOptions {
  /**
   * "The story" group (Close the book, Reset story): in the menu of a story being played. The
   * title has its own "New story", and no book to close.
   */
  story?: { closeBook(): void };
}

/** The Settings page: Sound, Comfort, Touch (where there is a touch screen), then the story. */
export function settingsPage(ctx: GameCtx, opts: SettingsPageOptions = {}): FramePage {
  const { audio, settings } = ctx;
  const volumes = VOLUME_BUSES.map((bus) => {
    // The engine's slider speaks its value to a screen reader; this shows it on the page too.
    const readout = h('output', { 'aria-hidden': 'true' }, pct(audio.settings[bus].volume));
    const row = slider(
      line(`shell.settings.volume.${bus}`),
      audio.settings[bus].volume,
      (v) => {
        audio.setVolume(bus, v);
        readout.textContent = pct(v);
      },
      { min: 0, max: 1, step: 0.05, format: pct },
    );
    row.element.append(readout);
    return row.element;
  });

  const scaleButtons = TEXT_SCALES.map((scale) => {
    const b = button(ctx, `${scale}%`, () => {
      settings.set({ textScale: scale });
      syncScale();
    });
    b.dataset.scale = String(scale);
    return b;
  });
  const syncScale = () => {
    for (const b of scaleButtons) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.scale) === settings.get().textScale));
    }
  };
  syncScale();
  const scaleLabel = h('span', { id: 'hw-text-scale-label' }, line('shell.settings.textScale'));
  const scaleRow = h(
    'div',
    { class: 'tc-field' },
    scaleLabel,
    h(
      'div',
      { class: 'hw-seg', role: 'group', 'aria-labelledby': 'hw-text-scale-label' },
      ...scaleButtons,
    ),
  );

  const motion = toggle(line('shell.settings.reducedMotion'), settings.reducedMotion, (on) =>
    settings.set({ reducedMotion: on }),
  );
  const shake = toggle(line('shell.settings.screenShake'), settings.get().screenShake, (on) =>
    settings.set({ screenShake: on }),
  );

  const effectButtons = EFFECTS_LEVELS.map((level) => {
    const b = button(ctx, line(`shell.settings.effects.${level}`), () => {
      settings.set({ effects: level });
      syncEffects();
    });
    b.dataset.effects = level;
    return b;
  });
  const syncEffects = () => {
    for (const b of effectButtons) {
      b.setAttribute('aria-pressed', String(b.dataset.effects === settings.get().effects));
    }
  };
  syncEffects();
  const effectsRow = h(
    'div',
    { class: 'tc-field' },
    h('span', { id: 'hw-effects-label' }, line('shell.settings.effects')),
    h(
      'div',
      { class: 'hw-seg', role: 'group', 'aria-labelledby': 'hw-effects-label' },
      ...effectButtons,
    ),
  );

  const story = (): HTMLElement | null => {
    if (!opts.story) return null;
    const { closeBook } = opts.story;
    const shut = button(ctx, line('menu.settings.closeBook'), () => {
      const ask = confirmPanel(ctx, {
        title: line('menu.settings.closeBook.title'),
        body: line('menu.settings.closeBook.body'),
        yes: line('menu.settings.closeBook.yes'),
        no: line('menu.settings.closeBook.no'),
        onYes: closeBook,
      });
      ask.element.setAttribute('data-confirm', 'close-book');
    });
    shut.dataset.action = 'close-book';
    shut.dataset.key = 'close-book';
    const reset = button(ctx, line('menu.settings.reset'), () => {
      const ask = confirmPanel(ctx, {
        title: line('shell.settings.resetTitle'),
        body: line('shell.settings.resetBody'),
        yes: line('shell.settings.resetYes'),
        no: line('shell.settings.resetNo'),
        onYes: () => {
          ctx.ui.stack.clear();
          // The story starts over wearing nothing, not the gear of the one let go.
          ctx.art?.wear(0, 0, 0);
          ctx.flow.resetStory();
          toast(ctx, line('shell.settings.resetDone'), 'info');
        },
      });
      ask.element.setAttribute('data-confirm', 'reset-story');
    });
    reset.dataset.action = 'reset-story';
    reset.dataset.key = 'reset-story';
    // Only once an ending is saved: its pages again, and back here. The choice stays made.
    let again: HTMLElement | null = null;
    if (ctx.save.get().progress.ending !== null) {
      again = button(ctx, line('menu.settings.readEnding'), () => {
        ctx.ui.stack.clear();
        ctx.flow.readEnding();
      });
      again.dataset.action = 'read-ending';
      again.dataset.key = 'read-ending';
    }
    const row = (b: HTMLElement, note: string): HTMLElement =>
      h('div', { class: 'hw-set-story' }, b, h('span', null, note));
    return h(
      'div',
      { class: 'hw-set-group', 'data-group': 'story' },
      h('h3', null, line('menu.settings.story')),
      again ? row(again, line('menu.settings.readEnding.note')) : null,
      row(shut, line('menu.settings.closeBook.note')),
      row(reset, line('menu.settings.reset.note')),
    );
  };

  // The touch rows, only where there is a touch screen: a keyboard player has no use for them,
  // and rows that are in the page but hidden would still be stops for the Tab key.
  const root = ctx.ui.root;
  // Played by touch, the touch rows come first: they are what a phone player came here for.
  const touching = inputMode(ctx.input.lastDevice) === 'touch';
  const touch = touching || 'touchable' in root.dataset;
  const touchRows = touch ? [touchSettingsSection(ctx)] : [];

  // One group after another, each under its heading. A lane that adds a group adds one line
  // here; a group that is null (Stormwatch while it is off) leaves no gap.
  const groups: (HTMLElement | null)[] = [
    ...(touching ? touchRows : []),
    h(
      'div',
      { class: 'hw-set-group', 'data-group': 'sound' },
      h('h3', null, line('shell.settings.sound')),
      h('div', { class: 'hw-col' }, ...volumes),
    ),
    h(
      'div',
      { class: 'hw-set-group', 'data-group': 'comfort' },
      h('h3', null, line('shell.settings.comfort')),
      h('div', { class: 'hw-col' }, scaleRow, motion.element, shake.element, effectsRow),
    ),
    ...(touching ? [] : touchRows),
    // Stormwatch (D-058): its section, only while a hub is set. Off, the page has no such row.
    ctx.stormwatch?.section() ?? null,
    story(),
  ];
  return { body: h('div', { class: 'hw-settings' }, ...groups) };
}
