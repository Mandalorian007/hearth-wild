/**
 * What the player sees of Stormwatch (D-058): one section on the settings page (what is sent,
 * Link Discord or "Linked as X" and Unlink), the question asked before leaving for Discord, and
 * the toasts on the way back. Built only while Stormwatch is on; while it is off the game has
 * no Stormwatch control anywhere, so there is never a button that cannot work.
 *
 * Every control is a kit button on a kit panel: keys, pad and touch reach it like any other.
 * Colours are the page's own (ink on parchment, the gold primary button). No frost.
 */
import { h, type PanelHandle } from '@thunderclap-engine/engine/ui';
import { line, registerLines } from '../content/lines';
import type { GameCtx } from '../game/ctx';
import { button, confirmPanel, openPanel, toast } from '../ui/kit';
import type { BrowserSignIn, SignInResult, StormwatchClient } from './client';
import { errorLine, STORMWATCH_LINES } from './lines';

export interface StormwatchUi {
  /** Say what the way back from Discord brought. Called once, after the title is up. */
  boot(): Promise<void>;
  /**
   * The Stormwatch section: a heading, what is sent, and the link control. A fresh element on
   * each call (the settings page and the ending each hold their own).
   */
  section(): HTMLElement;
  /**
   * The title menu's entry (D-069, as The Last Rune's D-055): "Link Discord" while signed out
   * (the same ask as Settings), "Linked as X" once linked, which opens Settings, where Unlink
   * is. A fresh button on each call; it redraws itself when the link changes.
   */
  titleEntry(openSettings: () => void): HTMLButtonElement;
}

const TOAST_MS = 7000;

export function createStormwatchUi(ctx: GameCtx, client: StormwatchClient): StormwatchUi {
  registerLines(STORMWATCH_LINES);
  /** Every section on screen, so linking or unlinking redraws them all. */
  const live = new Set<() => void>();
  const redraw = () => {
    for (const fn of [...live]) fn();
  };

  const announce = (r: SignInResult) => {
    if (r.status === 'linked') {
      const name = r.session.name;
      toast(
        ctx,
        name ? line('stormwatch.toast.linked', { name }) : line('stormwatch.toast.linkedPlain'),
        'info',
        TOAST_MS,
      );
    } else if (r.status === 'ended') {
      toast(ctx, line('stormwatch.toast.ended'), 'warn', TOAST_MS);
    } else if (r.status === 'error') {
      toast(ctx, line(errorLine(r.code)), 'warn', TOAST_MS);
    }
    if (r.status !== 'none') redraw();
  };

  /** A sign-in that finishes in the system browser: wait here, with a way out. */
  const waitFor = (b: BrowserSignIn) => {
    let done = false;
    const words = h('p', null, line('stormwatch.wait.body'));
    const open = button(ctx, line('stormwatch.wait.open'), () => {
      b.open();
    });
    open.dataset.action = 'stormwatch-open';
    const cancel = button(ctx, line('stormwatch.wait.cancel'), () => handle.close(), {
      variant: 'primary',
    });
    const handle: PanelHandle = openPanel(ctx, {
      title: line('stormwatch.wait.title'),
      content: h('div', null, words, h('div', { class: 'hw-row', 'data-end': '' }, open, cancel)),
      initialFocus: cancel,
      className: 'hw-confirm hw-stormwatch-wait',
      arrowNav: 'both',
      onClose: () => {
        if (!done) b.cancel();
      },
    });
    if (b.open() === 'blocked') words.textContent = line('stormwatch.wait.blocked');
    void b.wait().then(
      (r) => {
        done = true;
        if (handle.open) handle.close();
        // Closing the panel cancels the sign-in: that is the player's own choice, not news.
        if (!(r.status === 'error' && r.code === 'cancelled')) announce(r);
      },
      () => {
        done = true;
        if (handle.open) handle.close();
        toast(ctx, line('stormwatch.toast.unreachable'), 'warn', TOAST_MS);
      },
    );
  };

  const startLink = () => {
    if (client.signInMethod() === 'browser') {
      client.beginBrowserSignIn().then(waitFor, () => {
        toast(ctx, line('stormwatch.toast.unreachable'), 'warn', TOAST_MS);
      });
      return;
    }
    // The page is about to be left: write the story down first.
    ctx.flow.commit();
    client.signIn();
  };

  const askLink = () => {
    const panel = confirmPanel(ctx, {
      title: line('stormwatch.go.title'),
      body: line('stormwatch.go.body'),
      yes: line('stormwatch.go.yes'),
      no: line('stormwatch.go.no'),
      onYes: startLink,
    });
    panel.element.setAttribute('data-confirm', 'stormwatch-link');
  };

  const askUnlink = () => {
    const panel = confirmPanel(ctx, {
      title: line('stormwatch.unlink.title'),
      body: line('stormwatch.unlink.body'),
      yes: line('stormwatch.unlink.yes'),
      no: line('stormwatch.unlink.no'),
      onYes: () => {
        client.unlink().then(
          () => {
            toast(ctx, line('stormwatch.toast.unlinked'), 'info', TOAST_MS);
            redraw();
          },
          () => {
            toast(ctx, line('stormwatch.toast.unreachable'), 'warn', TOAST_MS);
            redraw();
          },
        );
      },
    });
    panel.element.setAttribute('data-confirm', 'stormwatch-unlink');
  };

  const section = (): HTMLElement => {
    const state = h('div', { class: 'hw-col', 'data-stormwatch-state': '' });
    const root = h(
      'div',
      { class: 'hw-stormwatch', 'data-stormwatch': '' },
      h('h3', null, line('stormwatch.title')),
      h('p', { class: 'hw-stormwatch-about' }, line('stormwatch.about')),
      state,
    );
    const draw = () => {
      if (!root.isConnected && live.has(draw) && state.childElementCount > 0) {
        live.delete(draw);
        return;
      }
      // Keep the focus on the section's control when it is swapped under the player's hand.
      const held = state.contains(root.ownerDocument.activeElement);
      const session = client.session();
      root.dataset.stormwatch = session ? 'linked' : 'unlinked';
      let control: HTMLButtonElement;
      if (session) {
        control = button(ctx, line('stormwatch.unlink'), askUnlink);
        control.dataset.action = 'stormwatch-unlink';
        const who = session.name
          ? line('stormwatch.linkedAs', { name: session.name })
          : line('stormwatch.linkedPlain');
        state.replaceChildren(
          h('div', { class: 'hw-row' }, h('strong', { 'data-stormwatch-name': '' }, who), control),
          h('p', null, line('stormwatch.linkedNote')),
        );
      } else {
        control = button(ctx, line('stormwatch.link'), askLink);
        control.dataset.action = 'stormwatch-link';
        state.replaceChildren(
          h('p', null, line('stormwatch.pitch')),
          h('div', { class: 'hw-row' }, control),
        );
      }
      if (held) control.focus({ preventScroll: true });
    };
    draw();
    live.add(draw);
    return root;
  };

  const titleEntry = (openSettings: () => void): HTMLButtonElement => {
    const control = button(ctx, line('stormwatch.link'), () => {
      if (client.session()) openSettings();
      else askLink();
    });
    const draw = () => {
      if (!control.isConnected && live.has(draw) && control.dataset.action) {
        live.delete(draw);
        return;
      }
      const session = client.session();
      control.dataset.action = session ? 'stormwatch-title-linked' : 'stormwatch-title-link';
      control.textContent = session
        ? session.name
          ? line('stormwatch.linkedAs', { name: session.name })
          : line('stormwatch.linkedPlain')
        : line('stormwatch.link');
    };
    draw();
    live.add(draw);
    return control;
  };

  client.onGrants((titles) => {
    const [title] = titles;
    if (!title) return;
    const text =
      titles.length > 1
        ? line('stormwatch.toast.grants', { title, n: titles.length - 1 })
        : line('stormwatch.toast.grant', { title });
    toast(ctx, text, 'info', TOAST_MS);
  });

  return {
    async boot() {
      try {
        announce(await client.completeSignIn());
        const waiting = client.resumeBrowserSignIn();
        if (waiting) waitFor(waiting);
      } catch {
        // Stormwatch is never the game's problem.
      }
    },
    section,
    titleEntry,
  };
}
