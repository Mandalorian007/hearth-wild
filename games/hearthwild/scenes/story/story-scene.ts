/**
 * The story-page reader: a parchment page with a plate (picture) area, a title, a few lines and
 * a "turn the page" prompt. Confirm, right or a click turns the page; left goes back; Skip
 * closes the chapter. The last page hands back to the flow (`flow.storyDone()`).
 */

import type { Frame } from '@thunderclap-engine/engine/render';
import { h, menuNav } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import type { GameCtx, GameScene } from '../../game/ctx';
import type { SceneParams } from '../../game/flow';
import { button, keyGlyph, mountScreen, type Screen } from '../../ui/kit';
import { chapterPages, type StoryPage } from './pages';

const NAV = { up: 'menuUp', down: 'menuDown', confirm: 'confirm' } as const;

/** The art seam for plates: `ctx.art.storyPlate(id)` may return an element to mount. */
function plateArt(ctx: GameCtx, id: string | undefined): Node | null {
  const make = ctx.art?.storyPlate;
  if (!id || typeof make !== 'function') return null;
  const el: unknown = make.call(ctx.art, id);
  return el instanceof Node ? el : null;
}

export class StoryScene implements GameScene {
  readonly name = 'story';
  private ctx!: GameCtx;
  private screen: Screen | null = null;
  private readonly pages: readonly StoryPage[];
  private index = 0;
  private done = false;

  private plate!: HTMLElement;
  private kicker!: HTMLElement;
  private heading!: HTMLElement;
  private sub!: HTMLElement;
  private body!: HTMLElement;
  private count!: HTMLElement;
  private turn!: HTMLButtonElement;

  constructor(private readonly params: SceneParams['story']) {
    this.pages = chapterPages(params.chapter);
  }

  enter(ctx: GameCtx): void {
    this.ctx = ctx;
    ctx.music(
      this.params.chapter === 'keep'
        ? 'endingCold'
        : this.params.chapter === 'mend'
          ? 'endingWarm'
          : 'title',
    );
    const screen = mountScreen(ctx, 'story', { backdrop: true });
    this.screen = screen;
    screen.element.dataset.chapter = this.params.chapter;

    this.plate = h('div', { class: 'hw-plate', 'aria-hidden': 'true' });
    this.kicker = h('p', { class: 'hw-page-kicker' });
    this.heading = h('h2', null);
    this.sub = h('p', { class: 'hw-page-sub' });
    this.body = h('div', { class: 'hw-page-body' });
    this.count = h('span', { class: 'hw-page-count' });
    this.turn = button(ctx, '', () => this.next(), { variant: 'primary' });
    this.turn.dataset.action = 'turn-page';
    const skip = button(ctx, line('shell.story.skip'), () => this.finish(), { variant: 'ghost' });
    skip.dataset.action = 'skip-story';

    screen.element.append(
      h(
        'article',
        { class: 'hw-page', 'aria-live': 'polite' },
        this.plate,
        this.kicker,
        this.heading,
        this.sub,
        this.body,
        h(
          'div',
          { class: 'hw-page-foot' },
          this.count,
          h('span', { class: 'hw-turn' }, keyGlyph(ctx, 'confirm'), this.turn),
          skip,
        ),
      ),
    );
    this.show(0);
    this.turn.focus({ preventScroll: true });
  }

  exit(): void {
    this.screen?.dispose();
    this.screen = null;
  }

  update(): void {
    const { ctx } = this;
    if (this.done || !this.screen || ctx.ui.stack.hasModal) return;
    const { input } = ctx;
    if (input.pressed('menuLeft')) {
      this.previous();
      return;
    }
    if (input.pressed('menuRight')) {
      this.next();
      return;
    }
    if (menuNav(input, this.screen.element, NAV) === null && input.pressed('confirm')) this.next();
  }

  render(frame: Frame): void {
    frame.clear(0.165, 0.141, 0.2);
  }

  private show(index: number): void {
    const page = this.pages[index];
    if (!page) return;
    this.index = index;
    const last = index === this.pages.length - 1;
    this.screen?.element.setAttribute('data-page', page.id);
    this.plate.dataset.plate = page.plate ?? '';
    this.plate.replaceChildren();
    const art = plateArt(this.ctx, page.plate);
    if (art) this.plate.append(art);
    this.heading.textContent = page.title ? line(page.title) : '';
    this.heading.hidden = !page.title;
    this.kicker.textContent = page.kicker ? line(page.kicker) : '';
    this.kicker.hidden = !page.kicker;
    this.sub.textContent = page.sub ? line(page.sub) : '';
    this.sub.hidden = !page.sub;
    this.body.replaceChildren(...page.body.map((id) => h('p', null, line(id))));
    if (page.closing) this.body.append(h('p', { class: 'hw-page-closing' }, line(page.closing)));
    this.count.textContent = line('shell.story.page', { n: index + 1, total: this.pages.length });
    this.turn.textContent = line(last ? 'shell.story.last' : 'shell.story.turn');
  }

  private next(): void {
    if (this.done) return;
    if (this.index >= this.pages.length - 1) {
      this.finish();
      return;
    }
    this.ctx.sfx('pageTurn');
    this.show(this.index + 1);
  }

  private previous(): void {
    if (this.done || this.index === 0) return;
    this.ctx.sfx('pageTurn');
    this.show(this.index - 1);
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.ctx.flow.storyDone();
  }
}

export const createStoryScene = (_ctx: GameCtx, params: SceneParams['story']): GameScene =>
  new StoryScene(params);
