/**
 * The title: the book's cover. Display-face name, tagline, and the menu (New story, Continue,
 * How to play, Settings). With the art module present the cover picture is drawn on the canvas
 * (`ctx.art.titleCover`, if it offers one); without it the cover is CSS on a dusk page with a
 * warm glow.
 */

import type { Frame } from '@thunderclap-engine/engine/render';
import { h, menuNav } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import type { GameCtx, GameScene } from '../../game/ctx';
import { button, confirmPanel, flame, mountScreen, type Screen } from '../../ui/kit';

const NAV = { up: 'menuUp', down: 'menuDown', confirm: 'confirm' } as const;

/** The release label shown on the cover (set by the Pages build); empty in local builds. */
export const releaseLabel = (): string =>
  (import.meta.env.VITE_RELEASE_LABEL as string | undefined) ?? '';

interface CoverArt {
  update?(dt: number): void;
  render(frame: Frame): void;
  dispose?(): void;
}

/** The art seam: `ctx.art.titleCover()` may return something that draws the cover. */
function coverArt(ctx: GameCtx): CoverArt | null {
  const make = ctx.art?.titleCover;
  if (typeof make !== 'function') return null;
  const cover: unknown = make.call(ctx.art);
  return typeof (cover as CoverArt | null)?.render === 'function' ? (cover as CoverArt) : null;
}

export class TitleScene implements GameScene {
  readonly name = 'title';
  private ctx!: GameCtx;
  private screen: Screen | null = null;
  private menu: HTMLElement | null = null;
  private cover: CoverArt | null = null;
  private primary: HTMLButtonElement | null = null;

  enter(ctx: GameCtx): void {
    this.ctx = ctx;
    ctx.music('title');
    this.cover = coverArt(ctx);
    const screen = mountScreen(ctx, 'title', { backdrop: !this.cover });
    this.screen = screen;

    const canContinue = ctx.flow.canContinue;
    const fresh = button(ctx, line('shell.newStory'), () => this.newStory(), {
      variant: canContinue ? 'default' : 'primary',
    });
    fresh.dataset.action = 'new-story';
    const resume = button(ctx, line('shell.continue'), () => ctx.flow.continueStory(), {
      variant: 'primary',
    });
    resume.dataset.action = 'continue';
    const how = button(ctx, line('shell.howToPlay'), () => ctx.panels.howToPlay());
    how.dataset.action = 'how-to-play';
    const settings = button(ctx, line('shell.settings'), () => ctx.panels.settings());
    settings.dataset.action = 'settings';

    this.primary = canContinue ? resume : fresh;
    this.menu = h(
      'nav',
      { class: 'hw-menu', 'aria-label': line('shell.title') },
      ...(canContinue ? [resume, fresh] : [fresh]),
      how,
      settings,
    );
    const label = releaseLabel();
    screen.element.append(
      h(
        'header',
        { class: 'hw-title-head' },
        flame(),
        h('h1', null, line('shell.title')),
        h('p', { class: 'hw-tagline' }, line('shell.tagline')),
      ),
      this.menu,
      ...(label ? [h('p', { class: 'hw-release' }, label)] : []),
    );
    this.primary.focus({ preventScroll: true });
  }

  exit(): void {
    this.cover?.dispose?.();
    this.cover = null;
    this.screen?.dispose();
    this.screen = null;
    this.menu = null;
  }

  update(dt: number): void {
    this.cover?.update?.(dt);
    const { ctx, menu } = this;
    if (!menu || ctx.ui.stack.hasModal) return;
    if (menuNav(ctx.input, menu, NAV) === null && ctx.input.pressed('confirm')) {
      // Confirm with nothing focused (a click on the page took focus away): the main choice.
      if (!menu.contains(document.activeElement)) this.primary?.click();
    }
  }

  render(frame: Frame): void {
    frame.clear(0.165, 0.141, 0.2);
    this.cover?.render(frame);
  }

  private newStory(): void {
    const { ctx } = this;
    if (!ctx.flow.canContinue) {
      ctx.flow.newStory();
      return;
    }
    confirmPanel(ctx, {
      title: line('shell.newStory.confirmTitle'),
      body: line('shell.newStory.confirmBody'),
      yes: line('shell.newStory.confirmYes'),
      no: line('shell.newStory.confirmNo'),
      onYes: () => ctx.flow.newStory(),
    });
  }
}

export const createTitleScene = (): GameScene => new TitleScene();
