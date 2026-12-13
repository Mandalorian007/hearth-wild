/**
 * The standard panels: pause, settings, how to play. All are modal parchment panels on
 * `ui.stack`, reachable from the title and from the pause panel in any scene.
 */

import type { Scene } from '@thunderclap-engine/engine/core';
import type { Frame } from '@thunderclap-engine/engine/render';
import {
  focusableWithin,
  h,
  type PanelHandle,
  slider,
  toggle,
} from '@thunderclap-engine/engine/ui';
import { line } from '../content/lines';
import type { Action } from '../game/actions';
import type { GameCtx } from '../game/ctx';
import { TEXT_SCALES } from '../game/save';
import { button, confirmPanel, keyboardLabel, openPanel, padLabel, toast } from './kit';
import { touchLabel } from './touch';

export interface Panels {
  /** Pause the game under a panel (resume, settings, how to play, walk home, title). */
  pause(): void;
  settings(): PanelHandle;
  howToPlay(): PanelHandle;
  /** Subscribe to the pause panel closing. Returns the unsubscriber. */
  onPauseClosed(fn: () => void): () => void;
}

const pct = (v: number): string => `${Math.round(v * 100)}%`;

const VOLUME_BUSES = ['master', 'music', 'sfx', 'ui'] as const;

function settingsContent(ctx: GameCtx, close: () => void): HTMLElement {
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

  const reset = button(ctx, line('shell.settings.reset'), () =>
    confirmPanel(ctx, {
      title: line('shell.settings.resetTitle'),
      body: line('shell.settings.resetBody'),
      yes: line('shell.settings.resetYes'),
      no: line('shell.settings.resetNo'),
      onYes: () => {
        ctx.ui.stack.clear();
        ctx.flow.resetStory();
        toast(ctx, line('shell.settings.resetDone'), 'info');
      },
    }),
  );
  reset.dataset.action = 'reset-story';

  return h(
    'div',
    { class: 'hw-settings' },
    h('h3', null, line('shell.settings.sound')),
    h('div', { class: 'hw-col' }, ...volumes),
    h('h3', null, line('shell.settings.comfort')),
    h('div', { class: 'hw-col' }, scaleRow, motion.element, shake.element),
    h(
      'div',
      { class: 'hw-row', 'data-split': '' },
      reset,
      button(ctx, line('shell.close'), close, { variant: 'primary' }),
    ),
  );
}

const key = (label: string): HTMLElement => h('kbd', { class: 'hw-key' }, label);
const keys = (...labels: string[]): HTMLElement =>
  h('span', { class: 'hw-keys' }, ...labels.map(key));

function howToPlayContent(ctx: GameCtx, close: () => void): HTMLElement {
  const kb = (a: Action): string => keyboardLabel(ctx, a) ?? '';
  const pad = (a: Action): string => padLabel(ctx, a) ?? '';
  // On touch the button carries its name: the same round gold glyph the prompts use.
  const touch = (a: Action): HTMLElement =>
    h(
      'span',
      { class: 'hw-keys' },
      h('kbd', { class: 'hw-key', 'data-for': 'touch' }, touchLabel(a) ?? ''),
    );
  type Cell = Node | string;
  const both = (label: string, a: Action): [string, Cell, Cell, Cell] => [
    label,
    keys(kb(a)),
    keys(pad(a)),
    touch(a),
  ];
  const withWords = (glyphs: HTMLElement, words: string): HTMLElement =>
    h('span', { class: 'hw-keys-words' }, glyphs, words);
  const blessings: Action[] = ['blessing1', 'blessing2', 'blessing3', 'blessing4'];

  // What the hearth, the road and the meadow really read (game/actions.ts), in the order a
  // new player meets them. Columns: keys, gamepad, touch. Touch shows in place of the other
  // two when a finger is the hand in use (CSS on `data-input`), so the table never grows.
  const rows: [string, Cell, Cell, Cell][] = [
    [
      line('shell.how.move'),
      line('shell.how.move.keys'),
      line('shell.how.move.pad'),
      line('touch.how.move'),
    ],
    both(line('shell.how.interact'), 'interact'),
    [
      line('shell.how.strike'),
      withWords(keys(kb('strike')), line('shell.how.strike.keys')),
      keys(pad('strike')),
      touch('strike'),
    ],
    both(line('shell.how.sidestep'), 'sidestep'),
    [
      line('shell.how.blessings'),
      keys(...blessings.map(kb)),
      keys(...blessings.map(pad)),
      line('touch.how.blessings'),
    ],
    both(line('shell.how.eat'), 'eat'),
    both(line('shell.how.build'), 'build'),
    both(line('shell.how.ledger'), 'ledger'),
    both(line('shell.how.pause'), 'pause'),
    [
      line('shell.how.menus'),
      line('shell.how.menus.keys'),
      line('shell.how.menus.pad'),
      line('touch.how.menus'),
    ],
  ];

  const place = (id: 'hearth' | 'road' | 'meadow'): HTMLElement[] => [
    h('h3', { 'data-note': '' }, line(`shell.how.${id}`)),
    h('p', { 'data-note': '' }, line(`shell.how.${id}Body`)),
  ];

  // At the two largest text sizes the page keeps the rule and the controls; the three notes
  // (each scene says the same on screen as you play) make room for them.
  const attrs: Record<string, string> = { class: 'hw-how' };
  if (ctx.settings.textScale > 1.2) attrs['data-big'] = '';
  return h(
    'div',
    attrs,
    h(
      'div',
      { class: 'hw-how-words' },
      h('h3', null, line('shell.how.rule')),
      h('p', { class: 'hw-rule' }, line('shell.how.ruleBody')),
      ...place('hearth'),
      ...place('road'),
      ...place('meadow'),
    ),
    h(
      'div',
      { class: 'hw-how-keys' },
      h('h3', null, line('shell.how.controls')),
      h(
        'table',
        { class: 'hw-controls' },
        h(
          'thead',
          null,
          h(
            'tr',
            null,
            h('th', { scope: 'col' }, line('shell.how.colAction')),
            h('th', { scope: 'col', 'data-col': 'keys' }, line('shell.how.colKeys')),
            h('th', { scope: 'col', 'data-col': 'pad' }, line('shell.how.colPad')),
            h('th', { scope: 'col', 'data-col': 'touch' }, line('touch.how.col')),
          ),
        ),
        h(
          'tbody',
          null,
          ...rows.map(([a, k, p, t]) =>
            h(
              'tr',
              null,
              h('th', { scope: 'row' }, a),
              h('td', { 'data-col': 'keys' }, k),
              h('td', { 'data-col': 'pad' }, p),
              h('td', { 'data-col': 'touch' }, t),
            ),
          ),
        ),
      ),
    ),
    h(
      'div',
      { class: 'hw-row', 'data-end': '' },
      button(ctx, line('shell.close'), close, { variant: 'primary' }),
    ),
  );
}

export function createPanels(ctx: GameCtx): Panels {
  const pauseListeners = new Set<() => void>();
  let pauseScene: Scene<GameCtx, Frame> | null = null;

  // Up and down arrows walk the controls of the top panel, wrapping (Tab works too; a gamepad is
  // handled by the engine's pad navigation). On a slider, left and right still change the value.
  ctx.ui.root.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const open = ctx.ui.root.querySelectorAll<HTMLElement>('.tc-panel');
    const top = open[open.length - 1];
    if (!top || !ctx.ui.stack.hasModal) return;
    const items = focusableWithin(top);
    if (items.length === 0) return;
    e.preventDefault();
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = e.key === 'ArrowDown' ? 1 : -1;
    const next =
      at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length;
    items[next]?.focus({ preventScroll: false });
  });

  const settings = (): PanelHandle => {
    const handle: PanelHandle = openPanel(ctx, {
      title: line('shell.settings.title'),
      content: settingsContent(ctx, () => handle.close()),
      className: 'hw-settings-panel',
    });
    return handle;
  };

  const howToPlay = (): PanelHandle => {
    const handle: PanelHandle = openPanel(ctx, {
      title: line('shell.how.title'),
      content: howToPlayContent(ctx, () => handle.close()),
      className: 'hw-how-panel',
    });
    return handle;
  };

  const pause = (): void => {
    if (pauseScene) return;
    let handle: PanelHandle | null = null;
    let closing = false;
    /** Close the panel and leave the pause scene; safe to call from either side, once. */
    const finish = () => {
      if (closing) return;
      closing = true;
      const scene = pauseScene;
      pauseScene = null;
      if (handle?.open) handle.close();
      if (scene && ctx.stack.top === scene) ctx.stack.pop();
      for (const fn of pauseListeners) fn();
    };
    const state = ctx.flow.state;
    const away = state === 'expedition' || state === 'befriend';
    const menu = h(
      'div',
      { class: 'hw-menu' },
      button(ctx, line('shell.pause.resume'), finish, { variant: 'primary' }),
      button(ctx, line('shell.settings'), () => settings()),
      button(ctx, line('shell.howToPlay'), () => howToPlay()),
      ...(away
        ? [
            button(ctx, line('shell.pause.retreat'), () => {
              finish();
              ctx.flow.retreat();
            }),
          ]
        : []),
      button(ctx, line('shell.pause.toTitle'), () => {
        finish();
        ctx.flow.toTitle();
      }),
    );
    const scene: Scene<GameCtx, Frame> = {
      name: 'pause',
      transparent: true,
      enter() {
        handle = openPanel(ctx, {
          title: line('shell.pause.title'),
          content: menu,
          className: 'hw-pause-panel',
          onClose: finish,
        });
      },
      exit() {
        // The flow cleared the stack under us (reset, title): take the panel down with the scene.
        if (!closing) {
          closing = true;
          pauseScene = null;
          if (handle?.open) handle.close();
          for (const fn of pauseListeners) fn();
        }
      },
    };
    pauseScene = scene;
    ctx.stack.push(scene);
  };

  return {
    pause,
    settings,
    howToPlay,
    onPauseClosed(fn) {
      pauseListeners.add(fn);
      return () => pauseListeners.delete(fn);
    },
  };
}
