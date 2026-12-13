/**
 * What the hearth's pages of the book ask of the hearth scene (docs/design/menus.md, D-059).
 * The scene hands one of these to `homePages` (./index.ts); the pages read the hearth through
 * it each time they are drawn, so a page always shows the hearth as it stands.
 */
import { h } from '@thunderclap-engine/engine/ui';
import type { GameCtx } from '../../../game/ctx';
import type { HearthState } from '../../../rules/hearth';
import type { BuildingId, KeeperId, ResourceId } from '../../../rules/types';
import { dpx } from '../../../ui/styles';

export interface MenuHost {
  /** The hearth as it stands this moment. */
  state(): HearthState;
  /**
   * A page changed the hearth: redraw the meadow's own boxes, and save it at once (the scene
   * under the book reads the saved hearth again when the book closes).
   */
  changed(): void;
  /** The hearthstone is lit: the Hearth page exists. */
  lit(): boolean;
  /** The opening, where the clock waits: a started piece is ready "when you come home". */
  still(): boolean;
  /** Go and choose where a new building stands. The book is closed first. */
  startPlacing(kind: BuildingId): void;
  /** Rest until morning. The book is closed first. Absent: the page has no such button. */
  rest?(): void;
  /** What a keeper is doing, in the scene's words (it knows where the keeper is walking). */
  doing(keeper: KeeperId, said: string): string;
  /** Open a keeper's place over the book. Absent: keeper rows are not buttons. */
  openKeeper?(keeper: KeeperId): void;
  /** A plan is in hand in the meadow: put it away and say so (the book does not open). */
  putAway?(): boolean;
  /** A page was turned to (the scene's guide may be waiting for it). */
  read?(page: string): void;
}

/** An art icon (`keeper:twigjack`, `building:sawmill`, `resource:wood`), or null without the art. */
export function icon(ctx: GameCtx, id: string, size: number): HTMLElement | null {
  const art = ctx.art;
  if (!art) return null;
  const img = h('img', { alt: '', 'aria-hidden': 'true', draggable: 'false' }) as HTMLImageElement;
  img.src = art.iconUrl(id, size * 2);
  img.style.width = dpx(size);
  img.style.height = dpx(size);
  return img;
}

export const resIcon =
  (ctx: GameCtx) =>
  (res: ResourceId): Node | null =>
    icon(ctx, `resource:${res}`, 30);

/** A box of the page with its heading. */
export function box(id: string, heading: string | null, ...children: (Node | null)[]): HTMLElement {
  return h(
    'section',
    { class: 'hw-pg-box', 'data-box': id },
    heading ? h('h3', { class: 'hw-pg-head' }, heading) : null,
    ...children,
  );
}

/** A gold bar, 0..1. */
export function bar(v: number): HTMLElement {
  const pct = Math.round(Math.max(0, Math.min(1, v)) * 100);
  return h(
    'div',
    { class: 'hw-up-bar', 'aria-hidden': 'true' },
    h('i', { style: `width: ${pct}%` }),
  );
}
