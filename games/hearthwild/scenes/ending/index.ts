/**
 * The last page: the one choice in the book (D-008). The ember is in the traveller's hand; the
 * page says plainly what each answer does, and that the page can be turned back afterwards.
 *
 * Nothing is chosen by accident: no answer starts focused, so a held confirm from the page
 * before cannot choose. Arrows or the pad move onto an answer; confirm or a click chooses it.
 */

import type { Frame } from '@thunderclap-engine/engine/render';
import { h, menuNav } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import { journeyLine } from '../../content/lines/journey';
import type { GameCtx, GameScene } from '../../game/ctx';
import { ensureSceneCss } from '../../game/scene-css';
import { button, keyGlyph, mountScreen, type Screen } from '../../ui/kit';
import { storyPlate } from '../story/plates';

const NAV = { up: 'menuUp', down: 'menuDown', confirm: 'confirm' } as const;

const CSS = /* css */ `
.tc-overlay .hw-ending { display: grid; place-items: center; }
.tc-overlay .hw-ending .hw-page { gap: 18px; }
.tc-overlay .hw-ending .hw-plate { flex: 1 1 300px; min-height: calc(220px - var(--hw-grow) * 200px); }
.tc-overlay .hw-ending .hw-page-foot .tc-button { white-space: nowrap; }
.tc-overlay .hw-ending .hw-page-body p { font-size: 31px; }
.tc-overlay .hw-choices { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
.tc-overlay .hw-choice {
  display: flex; flex-direction: column; gap: 8px; align-items: stretch; text-align: left;
  font-family: var(--tc-font-body); color: var(--hw-ink); cursor: pointer;
  background: var(--hw-parchment-hi); border: 3px solid var(--hw-ink);
  border-radius: var(--hw-wobble-soft); padding: 18px 24px 20px;
  box-shadow: 5px 6px 0 var(--hw-ink-soft);
  transition: transform 90ms ease-out, box-shadow 90ms ease-out;
}
.tc-overlay .hw-choice:hover, .tc-overlay .hw-choice:focus-visible { transform: translate(-2px, -3px); box-shadow: 8px 10px 0 var(--hw-ink-soft); }
.tc-overlay .hw-choice:focus-visible { outline: 4px solid var(--hw-lantern); outline-offset: 4px; }
.tc-overlay .hw-choice[data-choice="mend"] { background: linear-gradient(170deg, #ffe7a6 0%, var(--hw-lantern) 130%); }
.tc-overlay .hw-choice[data-choice="keep"] { background: linear-gradient(170deg, #e9dfc6 0%, #c9bfa6 130%); }
.tc-overlay .hw-choice b { font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 46px; line-height: 1.1; }
.tc-overlay .hw-choice span { font-size: 26px; line-height: 1.3; }
.tc-overlay .hw-choice span[data-role="then"] { font-weight: 600; border-top: 3px dashed rgba(42, 33, 48, 0.4); padding-top: 8px; }
.tc-overlay .hw-ending-note { margin: 0; font-size: 24px; color: rgba(42, 33, 48, 0.8); }
/* How to answer, for the hand in use: no answer starts focused, so the page says how to pick. */
.tc-overlay .hw-ending-keys { margin: 0; font-size: 24px; font-weight: 600; color: var(--hw-ink); }
.tc-overlay .hw-ending-keys > span { display: flex; align-items: center; gap: 10px; }
.tc-overlay .hw-ending-keys .hw-key { min-width: 36px; height: 36px; font-size: 19px; }
.tc-overlay:not([data-input="touch"]) .hw-ending-keys > [data-for="touch"],
.tc-overlay[data-input="touch"] .hw-ending-keys > [data-for="keys"] { display: none; }
`;

class EndingScene implements GameScene {
  readonly name = 'ending';
  private ctx!: GameCtx;
  private screen: Screen | null = null;

  enter(ctx: GameCtx): void {
    this.ctx = ctx;
    ensureSceneCss('ending', CSS);
    ctx.music('title');
    const screen = mountScreen(ctx, 'ending', { backdrop: true });
    this.screen = screen;

    const plate = h('div', { class: 'hw-plate', 'aria-hidden': 'true', 'data-plate': 'lastPage' });
    const art = storyPlate(ctx, 'lastPage');
    if (art) plate.append(art);

    const choice = (id: 'mend' | 'keep'): HTMLButtonElement => {
      const b = h(
        'button',
        { class: 'hw-choice', type: 'button' },
        h('b', null, line(`story.ending.choice.${id}.label`)),
        h('span', null, line(`story.ending.choice.${id}.blurb`)),
        h('span', { 'data-role': 'then' }, journeyLine(`journey.ending.${id}.then`)),
      ) as HTMLButtonElement;
      b.dataset.action = `ending-${id}`;
      b.dataset.choice = id;
      b.addEventListener('click', () => {
        ctx.sfx('confirm');
        ctx.flow.chooseEnding(id);
      });
      return b;
    };

    const back = button(ctx, journeyLine('journey.ending.back'), () => ctx.flow.leaveEnding(), {
      variant: 'ghost',
    });
    back.dataset.action = 'ending-back';

    screen.element.append(
      h(
        'article',
        { class: 'hw-page' },
        plate,
        h('p', { class: 'hw-page-kicker' }, line('story.part.last')),
        h(
          'div',
          { class: 'hw-page-body' },
          h('p', null, line('story.ending.choice.a')),
          h('p', null, line('story.ending.choice.b')),
        ),
        h(
          'p',
          { class: 'hw-ending-keys', 'data-role': 'how', 'aria-hidden': 'true' },
          h(
            'span',
            { 'data-for': 'keys' },
            keyGlyph(ctx, 'menuLeft'),
            keyGlyph(ctx, 'menuRight'),
            journeyLine('journey.ending.keys'),
            keyGlyph(ctx, 'confirm'),
            journeyLine('journey.ending.choose'),
          ),
          h('span', { 'data-for': 'touch' }, journeyLine('journey.ending.touch')),
        ),
        h('div', { class: 'hw-choices', role: 'group' }, choice('mend'), choice('keep')),
        h(
          'div',
          { class: 'hw-page-foot' },
          h('p', { class: 'hw-ending-note' }, journeyLine('journey.ending.note')),
          back,
        ),
      ),
    );
  }

  exit(): void {
    this.screen?.dispose();
    this.screen = null;
  }

  update(): void {
    const { ctx, screen } = this;
    if (!screen || ctx.ui.stack.hasModal) return;
    const { input } = ctx;
    // Left and right move between the two answers, like up and down.
    if (input.pressed('menuLeft') || input.pressed('menuRight')) {
      const dir = input.pressed('menuLeft') ? -1 : 1;
      const items = [...screen.element.querySelectorAll<HTMLButtonElement>('button')];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = items[at < 0 ? 0 : (at + dir + items.length) % items.length];
      next?.focus({ preventScroll: true });
      ctx.sfx('chip');
      return;
    }
    menuNav(input, screen.element, NAV);
  }

  render(frame: Frame): void {
    frame.clear(0.165, 0.141, 0.2);
  }
}

export const createScene = (): GameScene => new EndingScene();
