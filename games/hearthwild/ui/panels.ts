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
import { AWAY_DAYS } from '../content/hearth';
import { KEEPER_DEFS } from '../content/keepers';
import { line } from '../content/lines';
import type { Action } from '../game/actions';
import type { GameCtx } from '../game/ctx';
import type { StageResult } from '../game/flow';
import { EFFECTS_LEVELS, TEXT_SCALES } from '../game/save';
import { button, confirmPanel, keyboardLabel, keyGlyph, openPanel, padLabel, toast } from './kit';
import { inputMode, promptVerb, touchLabel, touchSettingsSection } from './touch';

/** What a scene on the road adds to the pause panel's "walk home?" question. */
export interface WalkHomeQuestion {
  /** The question's words, when the scene has better ones than the panel's own. */
  body?: string;
  /** What the scene hands the flow when the answer is yes (a stage's result so far). */
  result?(): StageResult | undefined;
}

export interface Panels {
  /** Pause the game under a panel (resume, settings, how to play, walk home, title). */
  pause(): void;
  /**
   * The pause panel asks before it walks the traveller home. A scene on the road may give the
   * question its words and the result to bank, for as long as it lives:
   *
   *   this.release = ctx.panels.walkHome({ body, result: () => resultOf(this.s) });   // enter
   *   this.release();                                                                // exit
   *
   * Returns the release (calling it twice is fine). Without a scene's question the panel asks
   * in its own words and banks nothing extra.
   */
  walkHome(question: WalkHomeQuestion): () => void;
  settings(): PanelHandle;
  howToPlay(): PanelHandle;
  /** Subscribe to the pause panel closing. Returns the unsubscriber. */
  onPauseClosed(fn: () => void): () => void;
}

/**
 * What walking home now costs, in one short paragraph: the days the hearth runs on without the
 * traveller, the stage that starts again (cleared ones stay cleared; from the meadow the Warden
 * stays broken), and a warning when the store holds less supper than the keepers will eat in
 * those days (a keeper with no supper lends a dimmer blessing).
 */
function walkHomeCost(ctx: GameCtx, meadow: boolean): HTMLElement {
  const days = AWAY_DAYS.expedition;
  const hearth = ctx.flow.hearth();
  let supper = 0;
  for (const k of hearth.keepers) supper += KEEPER_DEFS[k.id].appetite * days;
  const short = supper > 0 && hearth.stock.berries < supper;
  const cost = line(meadow ? 'shell.pause.retreat.costMeadow' : 'shell.pause.retreat.cost', {
    days,
  });
  return h(
    'p',
    { 'data-role': 'cost' },
    short ? `${cost} ${line('shell.pause.retreat.supper')}` : cost,
  );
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

  // The touch rows, only where there is a touch screen: a keyboard player has no use for them,
  // and rows that are in the page but hidden would still be stops for the Tab key.
  const root = ctx.ui.root;
  // Played by touch, the touch rows come first: they are what a phone player came here for.
  const touching = inputMode(ctx.input.lastDevice) === 'touch';
  const touch = touching || 'touchable' in root.dataset;
  const touchRows = touch ? [touchSettingsSection(ctx)] : [];

  return h(
    'div',
    { class: 'hw-settings' },
    ...(touching ? touchRows : []),
    h('h3', null, line('shell.settings.sound')),
    h('div', { class: 'hw-col' }, ...volumes),
    h('h3', null, line('shell.settings.comfort')),
    h('div', { class: 'hw-col' }, scaleRow, motion.element, shake.element, effectsRow),
    ...(touching ? [] : touchRows),
    // Stormwatch (D-058): its section, only while a hub is set. Off, the page has no such row.
    ctx.stormwatch?.section() ?? null,
    h(
      'div',
      { class: 'hw-row', 'data-split': '' },
      reset,
      button(ctx, line('shell.close'), close, { variant: 'primary' }),
    ),
  );
}

/** The words in braces a how-to-play line may use, and the action each one's glyph stands for. */
const HOW_GLYPHS: Readonly<Record<string, Action>> = {
  use: 'interact',
  strike: 'strike',
  sidestep: 'sidestep',
  eat: 'eat',
};

/**
 * A line with `{use}`-style marks turned into the glyph of the device in hand (`keyGlyph`).
 * On touch the gold button never reads "Use": it names the job, the verb after "to" in the
 * prompt beside it ("Hold … to gather" lights it as "Gather"). The glyph here reads the same
 * word by the same rule (`promptVerb`), so the page shows the button the player will see.
 */
function withGlyphs(ctx: GameCtx, text: string): (string | Node)[] {
  const parts = text.split(/\{(\w+)\}/);
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    const action = HOW_GLYPHS[part];
    if (!action) return `{${part}}`;
    const glyph = keyGlyph(ctx, action);
    if (action === 'interact') {
      const verb = promptVerb(parts[i + 1] ?? '');
      const tapped = glyph.querySelector<HTMLElement>('[data-for="touch"]');
      if (verb && tapped) tapped.textContent = verb;
    }
    return glyph;
  });
}

/** The pad's own name for an action in a key cap; the kit renames it when the pad changes. */
function padCap(ctx: GameCtx, action: Action): HTMLElement | null {
  const name = padLabel(ctx, action);
  return name ? h('kbd', { class: 'hw-key', 'data-pad-act': action }, name) : null;
}

/** A gamepad line with `{confirm}`-style marks turned into the pad's names (A, Cross). */
function withPadCaps(ctx: GameCtx, text: string): HTMLElement {
  const out = h('span', { class: 'hw-keys-words' });
  text.split(/\{(\w+)\}/).forEach((part, i) => {
    if (i % 2 === 0) out.append(part);
    else out.append(padCap(ctx, part as Action) ?? '');
  });
  return out;
}

const key = (label: string): HTMLElement => h('kbd', { class: 'hw-key' }, label);
const keys = (...labels: string[]): HTMLElement =>
  h('span', { class: 'hw-keys' }, ...labels.map(key));

function howToPlayContent(ctx: GameCtx, close: () => void): HTMLElement {
  type Cell = Node | string;
  // A glyph is only drawn with a name in it. An action nothing does in this place (Eat at the
  // hearth, Plans on the road) says so in words: an empty key cap says nothing.
  const none = line('shell.notHere');
  const kb = (...actions: Action[]): Cell => {
    const names = actions.map((a) => keyboardLabel(ctx, a)).filter((n): n is string => !!n);
    return names.length > 0 ? keys(...names) : none;
  };
  // Each pad glyph carries its action, so the kit names it again in the pad's own words
  // (Cross, Circle) once a pad is in hand.
  const padCaps = (...actions: Action[]): HTMLElement | null => {
    const caps: HTMLElement[] = [];
    for (const a of actions) {
      const cap = padCap(ctx, a);
      if (cap) caps.push(cap);
    }
    return caps.length > 0 ? h('span', { class: 'hw-keys' }, ...caps) : null;
  };
  const pad = (...actions: Action[]): Cell => padCaps(...actions) ?? none;
  // On touch the button carries its name: the same round gold glyph the prompts use. The Use
  // button is the one that does not: it shows what it will do here ("Gather"), so words say so.
  const touch = (a: Action): Cell => {
    if (a === 'interact') return line('shell.touchUse');
    const name = touchLabel(a);
    return name
      ? h('span', { class: 'hw-keys' }, h('kbd', { class: 'hw-key', 'data-for': 'touch' }, name))
      : none;
  };
  const both = (label: string, a: Action): [string, Cell, Cell, Cell] => [
    label,
    kb(a),
    pad(a),
    touch(a),
  ];
  const withWords = (glyphs: HTMLElement, words: string): HTMLElement =>
    h('span', { class: 'hw-keys-words' }, glyphs, words);
  const padBuild = (): Cell => {
    const caps = padCaps('build');
    return caps ? withWords(caps, line('shell.how.build.pad')) : none;
  };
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
      withWords(keys(keyboardLabel(ctx, 'strike') ?? ''), line('shell.how.strike.keys')),
      pad('strike'),
      touch('strike'),
    ],
    both(line('shell.how.sidestep'), 'sidestep'),
    [line('shell.how.blessings'), kb(...blessings), pad(...blessings), line('touch.how.blessings')],
    both(line('shell.how.eat'), 'eat'),
    // Plans is the right stick pressed in: two letters on a cap do not say that, so words do.
    [line('shell.how.build'), kb('build'), padBuild(), touch('build')],
    both(line('shell.how.ledger'), 'ledger'),
    both(line('shell.how.pause'), 'pause'),
    [
      line('shell.how.menus'),
      line('shell.how.menus.keys'),
      withPadCaps(ctx, line('shell.how.menus.pad')),
      line('touch.how.menus'),
    ],
  ];

  const place = (id: 'hearth' | 'road' | 'meadow'): HTMLElement[] => [
    h('h3', { 'data-note': '' }, line(`shell.how.${id}`)),
    h('p', { 'data-note': '', 'data-how': id }, ...withGlyphs(ctx, line(`shell.how.${id}Body`))),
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

/** Standard-mapping index of a pad's Start button. */
const PAD_START = 9;

/** Start is down on any pad. Read straight from the pad: the panel stack owns it under a panel. */
function startHeld(): boolean {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return false;
  const pads = navigator.getGamepads();
  for (let i = 0; i < pads.length; i++) {
    if (pads[i]?.buttons[PAD_START]?.pressed) return true;
  }
  return false;
}

export function createPanels(ctx: GameCtx): Panels {
  const pauseListeners = new Set<() => void>();
  /** The questions of the scenes on the road, newest last (see `Panels.walkHome`). */
  const questions: WalkHomeQuestion[] = [];
  let pauseScene: Scene<GameCtx, Frame> | null = null;

  // Up and down arrows walk the controls of the top panel, wrapping (Tab works too; a gamepad is
  // handled by the engine's pad navigation). On a slider, left and right still change the value.
  // Deliberate, keep it: the engine's PanelStack hands Up/Down to a focused slider (it changes
  // the value), so in Settings the arrows would get stuck on the first slider. This listener runs
  // first (on the overlay root, before the stack's document listener) so Up/Down always moves
  // between rows, the way a menu reads.
  ctx.ui.root.addEventListener('keydown', (e) => {
    // A key the top panel's press guard refused, or an arrow that scrolled its page instead.
    if (e.defaultPrevented) return;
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
      if (asking?.open) asking.close();
      if (handle?.open) handle.close();
      if (scene && ctx.stack.top === scene) ctx.stack.pop();
      for (const fn of pauseListeners) fn();
    };
    const state = ctx.flow.state;
    const away = state === 'expedition' || state === 'befriend';
    let asking: PanelHandle | null = null;
    /** "Walk home?": asked here, once, over the pause menu. Any answer but yes goes back to play. */
    const askWalkHome = () => {
      if (asking?.open) return;
      const question = questions[questions.length - 1];
      const stay = button(ctx, line('shell.pause.retreat.no'), () => asking?.close(), {
        variant: 'primary',
      });
      const go = button(ctx, line('shell.pause.retreat.yes'), () => {
        const result = question?.result?.();
        finish();
        ctx.flow.retreat(result);
      });
      asking = openPanel(ctx, {
        title: line('shell.pause.retreat'),
        content: h(
          'div',
          null,
          h(
            'p',
            null,
            question?.body ??
              line(
                state === 'befriend'
                  ? 'shell.pause.retreat.bodyMeadow'
                  : 'shell.pause.retreat.body',
              ),
          ),
          walkHomeCost(ctx, state === 'befriend'),
          h('div', { class: 'hw-row', 'data-end': '' }, go, stay),
        ),
        initialFocus: stay,
        className: 'hw-confirm',
        // Two answers side by side: left and right move between them too.
        arrowNav: 'both',
        // Staying (the button, Esc, a click outside) closes the question and the menu.
        onClose: finish,
      });
      asking.element.setAttribute('data-confirm', 'retreat');
    };
    const menu = h(
      'div',
      { class: 'hw-menu' },
      button(ctx, line('shell.pause.resume'), finish, { variant: 'primary' }),
      button(ctx, line('shell.settings'), () => settings()),
      button(ctx, line('shell.howToPlay'), () => howToPlay()),
      ...(away ? [button(ctx, line('shell.pause.retreat'), askWalkHome)] : []),
      button(ctx, line('shell.pause.toTitle'), () => {
        finish();
        ctx.flow.toTitle();
      }),
    );
    // Start closes the menu it opened, as Esc does. The press that opened it is still down when
    // the menu appears: it has to be let go before a press counts. (The same press cannot open
    // the menu again either: `game/ctx.ts` reads nothing until Pause has been let go.)
    let startArmed = false;
    const scene: Scene<GameCtx, Frame> = {
      name: 'pause',
      transparent: true,
      update() {
        if (closing) return;
        if (!startHeld()) startArmed = true;
        else if (startArmed) {
          startArmed = false;
          // Only the menu itself: over Settings or a question, Start does nothing.
          if (handle && ctx.ui.stack.top === handle) finish();
        }
      },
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
          if (asking?.open) asking.close();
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
    walkHome(question) {
      questions.push(question);
      return () => {
        const i = questions.indexOf(question);
        if (i >= 0) questions.splice(i, 1);
      };
    },
    settings,
    howToPlay,
    onPauseClosed(fn) {
      pauseListeners.add(fn);
      return () => pauseListeners.delete(fn);
    },
  };
}
