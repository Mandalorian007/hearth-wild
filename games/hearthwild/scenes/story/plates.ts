/**
 * Pictures for story pages. The art module may offer `storyPlate(id)` (an element for exactly
 * that page); until it does, the pages whose subject one of its painted plates already shows
 * borrow that plate. Every other page keeps the CSS plate (a warm hearth in dusk hills).
 */
import type { GameCtx } from '../../game/ctx';

const BORROWED: Record<string, 'cover' | 'ringwright' | 'meadow' | 'map'> = {
  ringwright: 'ringwright',
  hearthDusk: 'cover',
  hearthAtWork: 'cover',
  homeAgain: 'cover',
  road: 'map',
};

export function storyPlate(ctx: GameCtx, id: string | undefined): Node | null {
  const art = ctx.art;
  if (!id || !art) return null;
  try {
    const make = art.storyPlate;
    if (typeof make === 'function') {
      const el: unknown = make.call(art, id);
      if (el instanceof Node) return el;
    }
    const borrowed = BORROWED[id];
    return borrowed ? art.plate(borrowed, 1280) : null;
  } catch {
    return null;
  }
}
