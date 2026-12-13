/**
 * The book and its doors (docs/design/menus.md): Esc, the pad's Start and the Menu button open
 * the one menu (`ui/menu.ts`) over the hearth and the road, and the game waits under it. The
 * title opens the same frame with How to play and Settings. The map has no menu.
 */

import type { Scene } from '@thunderclap-engine/engine/core';
import type { Frame } from '@thunderclap-engine/engine/render';
import { focusableWithin, h, type PanelHandle } from '@thunderclap-engine/engine/ui';
import { AWAY_DAYS } from '../content/hearth';
import { KEEPER_DEFS } from '../content/keepers';
import { line } from '../content/lines';
import type { GameCtx } from '../game/ctx';
import type { StageResult } from '../game/flow';
import type { HearthState } from '../rules/hearth';
import { anyReady, homePages, readyStrip, roadPages, sceneHost } from '../scenes/hearth/menu';
import { button, glyphPair, openPanel } from './kit';
import {
  inkIcon,
  type MenuHandle,
  type MenuPage,
  openMenu,
  PAGE_HOWTO,
  PAGE_SETTINGS,
} from './menu';
import { BOOK_PATH } from './touch';

/** What a scene on the road adds to the pause panel's "walk home?" question. */
export interface WalkHomeQuestion {
  /** The question's words, when the scene has better ones than the panel's own. */
  body?: string;
  /** What the scene hands the flow when the answer is yes (a stage's result so far). */
  result?(): StageResult | undefined;
}

/** The pages a place adds to the book, read each time the book opens there. */
export type MenuPages = () => readonly MenuPage[];

export interface Panels {
  /**
   * Open the book and hold the game still under it. `page`: the page to open on (a page the
   * place does not have opens the usual one). Does nothing on the map, or with the book open.
   */
  pause(page?: string): void;
  /**
   * The place's own pages (the hearth's Gear, Hearth, Keepers, Plans), for as long as the scene
   * lives. Returns the release. The newest provider is the one read.
   */
  pages(provider: MenuPages, hearth?: () => HearthState): () => void;
  /** The open book, or null. A page that changed something calls `refresh()` and `retab()`. */
  readonly book: MenuHandle | null;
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
  /** The book at Settings, or at How to play (the title's buttons; in play, the open book turns). */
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

  /** The places' own pages, newest last (see `Panels.pages`). */
  const providers: { pages: MenuPages; hearth?: () => HearthState }[] = [];
  /** The hearth as it stands this moment, at the hearth; null anywhere else. */
  const hearthNow = (under: unknown): (() => HearthState) | null => {
    const provider = providers.at(-1);
    if (provider) return provider.hearth ?? null;
    const host = sceneHost(ctx, under);
    return host ? () => host.state() : null;
  };
  /** The open book, in play or on the title. */
  let book: MenuHandle | null = null;
  /** The page last looked at in this sitting, at home. */
  let lastPage: string | null = null;

  /** The book outside play: the title's How to play and Settings. */
  const openLoose = (page: string): PanelHandle => {
    if (book?.open) {
      book.select(page);
      return book.panel;
    }
    const mine: MenuHandle = openMenu(ctx, {
      place: 'title',
      page,
      onClose: () => {
        if (book === mine) book = null;
      },
    });
    book = mine;
    return mine.panel;
  };

  const pause = (page?: string): void => {
    if (pauseScene || ctx.flow.state === 'map') return;
    // A plan in hand is put away first: Esc, Start and the Menu button are the way out of
    // placing, and the book opens with the next press.
    if (providers.length === 0 && sceneHost(ctx, ctx.stack.top)?.putAway?.()) {
      for (const fn of pauseListeners) fn();
      return;
    }
    let menu: MenuHandle | null = null;
    let closing = false;
    /** Close the book and leave the pause scene; safe to call from either side, once. */
    const finish = () => {
      if (closing) return;
      closing = true;
      const scene = pauseScene;
      pauseScene = null;
      if (asking?.open) asking.close();
      if (menu?.open) menu.close();
      if (book === menu) book = null;
      if (scene && ctx.stack.top === scene) ctx.stack.pop();
      for (const fn of pauseListeners) fn();
    };
    const state = ctx.flow.state;
    const away = state === 'expedition' || state === 'befriend';
    // The hearth's own pages: the scene's, or (until it hands them over) built here from the
    // hearth scene the book opens over.
    const under = ctx.stack.top;
    let asking: PanelHandle | null = null;
    /** "Walk home?": asked here, once, over the book. Any answer but yes goes back to play. */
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
        // Staying (the button, Esc, a click outside) closes the question and the book.
        onClose: finish,
      });
      asking.element.setAttribute('data-confirm', 'retreat');
    };
    // Start closes the book it opened, as Esc does. The press that opened it is still down when
    // the book appears: it has to be let go before a press counts. (The same press cannot open
    // the book again either: `game/ctx.ts` reads nothing until Pause has been let go.)
    let startArmed = false;
    const scene: Scene<GameCtx, Frame> = {
      name: 'pause',
      transparent: true,
      update() {
        if (closing) return;
        if (!startHeld()) startArmed = true;
        else if (startArmed) {
          startArmed = false;
          // Only the book itself: over a card or a question, Start does nothing.
          if (menu && ctx.ui.stack.top === menu.panel) finish();
        }
      },
      enter() {
        const provider = providers.at(-1);
        const host = away || provider ? null : sceneHost(ctx, under);
        const hearth = away ? null : hearthNow(under);
        menu = openMenu(ctx, {
          place: away ? 'road' : 'home',
          pages: away
            ? roadPages(ctx)
            : provider
              ? provider.pages()
              : host
                ? homePages(ctx, host)
                : undefined,
          // On the road the book opens where it is safe; at home, where it was last read.
          page: page ?? (away ? undefined : (lastPage ?? undefined)),
          walkHome: away ? askWalkHome : undefined,
          strip: hearth ? (open) => readyStrip(hearth(), open) : undefined,
          closeBook: () => {
            finish();
            ctx.flow.toTitle();
          },
          onPage: (id) => {
            if (!away) lastPage = id;
          },
          className: 'hw-pause-panel',
          onClose: finish,
        });
        book = menu;
        if (!away) lastPage = menu.selected;
      },
      exit() {
        // The flow cleared the stack under us (reset, title): take the book down with the scene.
        if (!closing) {
          closing = true;
          pauseScene = null;
          if (asking?.open) asking.close();
          if (menu?.open) menu.close();
          if (book === menu) book = null;
          for (const fn of pauseListeners) fn();
        }
      },
    };
    pauseScene = scene;
    ctx.stack.push(scene);
  };

  // The Menu button for a hand on keys, a pad or a mouse: the same corner in every place that
  // has a book. (By touch the button is one of the touch layer's own: `ui/touch.ts`.) It never
  // takes the focus, so the keys go on playing the game.
  const menuButton = h(
    'button',
    {
      class: 'hw-menu-btn',
      type: 'button',
      tabindex: '-1',
      hidden: '',
      'data-hud': 'menu',
      'data-menu-button': '',
      'aria-label': line('menu.button'),
    },
    glyphPair('Esc', 'Start'),
    inkIcon(BOOK_PATH),
    h('span', { class: 'hw-menu-btn-word' }, line('menu.button')),
    h('b', { class: 'hw-menu-dot', hidden: '', 'aria-hidden': 'true' }),
  ) as HTMLButtonElement;
  menuButton.addEventListener('click', (e) => {
    e.preventDefault();
    menuButton.blur();
    if (!ctx.ui.stack.hasModal) pause();
  });
  ctx.ui.root.append(menuButton);
  let buttonShown = false;
  // The gold dot on the Menu button (this one and the touch layer's): something in the book can
  // be started. Read twice a second, at the hearth, with the book shut.
  let dotIn = 0;
  let dotShown = false;
  const watchDot = (state: string | null): void => {
    dotIn -= 1;
    if (dotIn > 0) return;
    dotIn = 30;
    const hearth = state === 'hearth' && pauseScene === null ? hearthNow(ctx.stack.top) : null;
    const want = hearth ? anyReady(hearth()) : false;
    if (want === dotShown) return;
    dotShown = want;
    for (const dot of ctx.ui.root.ownerDocument.querySelectorAll<HTMLElement>('.hw-menu-dot')) {
      dot.hidden = !want;
      (dot.parentElement as HTMLElement).toggleAttribute('data-ready', want);
    }
  };
  const watchButton = (): void => {
    const state = ctx.flow.state;
    watchDot(state);
    const want =
      (state === 'hearth' || state === 'expedition' || state === 'befriend') &&
      pauseScene === null &&
      !ctx.ui.stack.hasModal;
    if (want !== buttonShown) {
      buttonShown = want;
      menuButton.hidden = !want;
    }
    requestAnimationFrame(watchButton);
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(watchButton);

  return {
    pause,
    get book() {
      return book?.open ? book : null;
    },
    pages(pages, hearth) {
      const provider = { pages, hearth };
      providers.push(provider);
      return () => {
        const i = providers.indexOf(provider);
        if (i >= 0) providers.splice(i, 1);
      };
    },
    walkHome(question) {
      questions.push(question);
      return () => {
        const i = questions.indexOf(question);
        if (i >= 0) questions.splice(i, 1);
      };
    },
    settings: () => openLoose(PAGE_SETTINGS),
    howToPlay: () => openLoose(PAGE_HOWTO),
    onPauseClosed(fn) {
      pauseListeners.add(fn);
      return () => pauseListeners.delete(fn);
    },
  };
}
