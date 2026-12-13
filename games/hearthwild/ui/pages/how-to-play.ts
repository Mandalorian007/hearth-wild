/**
 * The How to play page of the book (`ui/menu.ts`): the one rule, the hearth, the road and the
 * meadow in a few words each, and what every key, pad button and touch button does.
 */

import { h } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import type { Action } from '../../game/actions';
import type { GameCtx } from '../../game/ctx';
import type { FramePage } from '../frame';
import { keyboardLabel, keyGlyph, padLabel } from '../kit';
import { promptVerb, touchLabel } from '../touch';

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

/** The How to play page: the rule, each place in a few words, and the controls of the device in hand. */
export function howToPlayPage(ctx: GameCtx): FramePage {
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

  const body = h(
    'div',
    { class: 'hw-how' },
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
  );
  return { body };
}
