/**
 * The title: the book's cover. Display-face name, tagline, and the menu (New story, Continue,
 * How to play, Settings). With the art module present the cover is its picture: drawn on the
 * canvas if it offers `titleCover()`, else its painted cover plate behind the page. Without the
 * art module the cover is CSS on a dusk page with a warm glow.
 *
 * Under Continue, one line says where the story stands (chapter and place, keepers home).
 */

import type { Frame } from '@thunderclap-engine/engine/render';
import { h, menuNav } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import { journeyLine } from '../../content/lines/journey';
import type { GameCtx, GameScene } from '../../game/ctx';
import type { SaveData } from '../../game/save';
import { ensureSceneCss } from '../../game/scene-css';
import { BEAT, DESTINATIONS, hasBeat, isCleared, nextDestination } from '../../rules/progress';
import { KEEPERS } from '../../rules/types';
import { button, confirmPanel, flame, mountScreen, type Screen } from '../../ui/kit';
import { type BuildStamp, editionMark } from './edition';

const NAV = { up: 'menuUp', down: 'menuDown', confirm: 'confirm' } as const;

/** A build-time value, read safely: absent (a local build, a test) is the empty string. */
const env = (name: string): string => {
  const v: unknown = (import.meta.env as Record<string, unknown> | undefined)?.[name];
  return typeof v === 'string' ? v : '';
};

/** The build's release label (set by the Pages build); empty in local builds. */
export const releaseLabel = (): string => env('VITE_RELEASE_LABEL');

/**
 * What the build says about itself: the version and commit baked in by vite.config.ts
 * (`__APP_VERSION__`, `__APP_COMMIT__`); the release label fills in for either.
 */
export const buildStamp = (): BuildStamp => ({
  version: __APP_VERSION__,
  commit: __APP_COMMIT__,
  label: releaseLabel(),
});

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

/**
 * The painted cover as a picture behind the page, when the art module has one. It is shown as
 * a background (painted once, from the plate canvas) so the game view stays the page's only
 * canvas.
 */
function coverPlate(ctx: GameCtx): HTMLElement | null {
  try {
    const plate = ctx.art?.plate('cover', 1600);
    if (!plate) return null;
    const el = h('div', { class: 'hw-cover-plate', 'aria-hidden': 'true' });
    el.style.backgroundImage = `url(${plate.toDataURL('image/jpeg', 0.92)})`;
    return el;
  } catch {
    return null;
  }
}

const CSS = /* css */ `
.tc-overlay .hw-title .hw-cover-plate { position: absolute; inset: 0; background-size: cover; background-position: center; }
.tc-overlay .hw-title[data-cover]::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background:
    radial-gradient(ellipse 62% 46% at 50% 30%, rgba(30, 25, 38, 0.74) 0%, rgba(30, 25, 38, 0) 100%),
    linear-gradient(180deg, rgba(30, 25, 38, 0.5) 0%, rgba(30, 25, 38, 0.1) 46%, rgba(30, 25, 38, 0.5) 100%);
}
.tc-overlay .hw-title[data-cover]::before { z-index: 1; }
.tc-overlay .hw-title .hw-release {
  right: 64px; bottom: 44px; pointer-events: none;
  font-family: var(--tc-font-display); font-style: italic; font-size: 20px; letter-spacing: 1px;
  color: rgba(246, 230, 189, 0.7); text-shadow: 0 1px 0 rgba(30, 25, 38, 0.8);
}
.tc-overlay .hw-where {
  margin: -6px 0 6px; text-align: center; font-size: 24px; line-height: 1.3; color: #f6e6bd;
  text-shadow: 0 2px 0 var(--hw-ink), 0 0 12px rgba(30, 25, 38, 0.9);
}
.tc-overlay .hw-where > span { white-space: nowrap; }
.tc-overlay .hw-title[data-cover] .hw-where {
  background: rgba(30, 25, 38, 0.72); border-radius: 12px 16px 12px 18px; padding: 6px 14px; text-shadow: none;
}
/*
 * A short screen (a phone on its side): four buttons one under another do not fit under the
 * name, and the cover does not scroll. The main choice keeps its own row; the rest share one.
 */
@media (max-height: 520px) {
  .tc-overlay .hw-title-head { margin-top: 84px; }
  .tc-overlay .hw-title .hw-menu {
    margin-top: 44px; width: min(1360px, 74%);
    display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 14px 18px; align-items: stretch;
  }
  .tc-overlay .hw-title .hw-menu > .tc-button { grid-column: span 3; padding-left: 8px; padding-right: 8px; }
  .tc-overlay .hw-title .hw-menu[data-save] > .tc-button { grid-column: span 2; }
  .tc-overlay .hw-title .hw-menu > .tc-button:first-child { grid-column: 2 / span 4; }
  .tc-overlay .hw-title .hw-menu > .hw-where { grid-column: 1 / -1; margin: -8px 0 0; justify-self: center; }
  .tc-overlay .hw-title .hw-menu > [data-action^="stormwatch-title"] { grid-column: 2 / span 4; }
}
`;

/** Where the saved story stands, for the line under Continue: "Chapter 3 · The Low Fens · Two keepers home". */
export function whereLine(save: SaveData): string {
  const p = save.progress;
  if (!hasBeat(p, BEAT.prologue)) return '';
  const home = p.befriended.length;
  const keepers =
    home === 0
      ? journeyLine('journey.title.keepers.none')
      : home === 1
        ? journeyLine('journey.title.keepers.one')
        : home >= KEEPERS.length
          ? journeyLine('journey.title.keepers.all')
          : journeyLine('journey.title.keepers.many', { count: home });
  let place: string;
  if (save.run) {
    place = journeyLine('journey.title.onRoad', { place: save.run.destination });
  } else if (p.ending) {
    place = journeyLine(`journey.title.ended.${p.ending}`);
  } else {
    const next = nextDestination(p) ?? 'ringworks';
    place =
      next === 'ringworks' && isCleared(p, next)
        ? journeyLine('journey.title.lastPage')
        : journeyLine('journey.title.where', {
            chapter: DESTINATIONS.indexOf(next) + 1,
            place: line(`ui.region.${next}.name`),
          });
  }
  return `${place} · ${keepers}`;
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
    ensureSceneCss('title', CSS);
    this.cover = coverArt(ctx);
    const plate = this.cover ? null : coverPlate(ctx);
    const screen = mountScreen(ctx, 'title', { backdrop: !this.cover && !plate });
    this.screen = screen;
    if (plate) {
      screen.element.dataset.cover = '';
      screen.element.append(plate);
    }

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
    // Stormwatch (D-069): Link Discord, or "Linked as X", under Settings; absent while it is off.
    const discord = ctx.stormwatch?.titleEntry(() => ctx.panels.settings()) ?? null;

    const where = canContinue ? whereLine(ctx.save.get()) : '';
    // Each part stays whole on a narrow screen: the line breaks at a dot, never inside a part.
    const whereEl = h('p', { class: 'hw-where', 'data-role': 'where' });
    where.split(' · ').forEach((part, i) => {
      if (i > 0) whereEl.append(' · ');
      whereEl.append(h('span', null, part));
    });

    this.primary = canContinue ? resume : fresh;
    this.menu = h(
      'nav',
      { class: 'hw-menu', 'aria-label': line('shell.title') },
      ...(canContinue ? [resume, ...(where ? [whereEl] : []), fresh] : [fresh]),
      how,
      settings,
      ...(discord ? [discord] : []),
    );
    if (canContinue) this.menu.dataset.save = '';
    const label = releaseLabel();
    const edition = editionMark(buildStamp());
    if (label) screen.element.dataset.release = label;
    screen.element.append(
      h(
        'header',
        { class: 'hw-title-head' },
        flame(),
        h('h1', null, line('shell.title')),
        h('p', { class: 'hw-tagline' }, line('shell.tagline')),
      ),
      this.menu,
      ...(edition ? [h('p', { class: 'hw-release' }, line('ui.title.edition', { edition }))] : []),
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
      // A new story wears nothing yet: not the look of the story played before it.
      ctx.art?.wear(0, 0, 0);
      ctx.flow.newStory();
      return;
    }
    confirmPanel(ctx, {
      title: line('shell.newStory.confirmTitle'),
      body: line('shell.newStory.confirmBody'),
      yes: line('shell.newStory.confirmYes'),
      no: line('shell.newStory.confirmNo'),
      onYes: () => {
        ctx.art?.wear(0, 0, 0);
        ctx.flow.newStory();
      },
    });
  }
}

export const createTitleScene = (): GameScene => new TitleScene();
