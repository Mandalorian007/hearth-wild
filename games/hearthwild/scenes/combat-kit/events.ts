/**
 * What a fight sounds and looks like as it happens, for any scene that runs `rules/combat`:
 * each event the rules raise becomes the road's own sound and the road's own mark (the same
 * `FxPool` kinds, the same numbers as `scenes/expedition/index.ts`). The scene adds what is its
 * own (hit-stop, camera shake, what a broken Hollow gives).
 */
import { BLESSING_META } from '../../content/blessings';
import type { GameCtx } from '../../game/ctx';
import type { CombatEvent, CombatState } from '../../rules/combat';
import { FX, type FxPool } from '../expedition/fx';
import type { KitDraw } from './draw';

const STRIKE_SFX = ['strike1', 'strike2', 'strike3'] as const;

/** Is this Hollow shown as straw (warm, never frost)? */
export type IsStraw = (id: number) => boolean;

/**
 * Play one step's events. `(ox, oy)` is added to every position (fight px to scene px).
 * A straw figure never shows frost: it rises and falls in warm marks.
 */
export function playEvents(
  events: readonly CombatEvent[],
  s: CombatState,
  ctx: GameCtx,
  fx: FxPool,
  draw: KitDraw,
  ox: number,
  oy: number,
  straw: IsStraw,
): void {
  const t = s.traveller;
  const tx = t.x + ox;
  const ty = t.y + oy;
  let strawBroke = false;
  for (let i = 0; i < events.length; i++) {
    const e = events[i]!;
    switch (e.type) {
      case 'strike':
        ctx.sfx(STRIKE_SFX[e.step] ?? 'strike1');
        break;
      case 'whiff': {
        ctx.sfx('sidestep', { gain: 0.3, rate: 1.9 });
        const m = fx.add(FX.whiff, tx + t.fx * 80, ty + t.fy * 50 - 44, 0.34, 34);
        const d = Math.hypot(t.fx, t.fy) || 1;
        m.dx = t.fx / d;
        m.dy = t.fy / d;
        break;
      }
      case 'sidestep':
        ctx.sfx('sidestep');
        break;
      case 'hit': {
        const x = e.x + ox;
        const y = e.y + oy;
        const big = hollowKind(s, e.id) === 'brute';
        draw.flash(e.id, t.x, t.y, e.x, e.y, (e.heavy ? 26 : 16) * (big ? 0.5 : 1));
        if (e.source === 'burning') {
          fx.add(FX.spark, x, y - 40, 0.2);
          break;
        }
        fx.add(FX.spark, x, y - 40, e.heavy ? 0.4 : 0.3);
        fx.add(FX.warm, x, y - 40, 0.18, e.heavy ? 54 : 38);
        const m = fx.add(FX.slash, x, y - 50, e.heavy ? 0.26 : 0.2, e.heavy ? 78 : 56);
        const d = Math.hypot(t.fx, t.fy) || 1;
        m.dx = t.fx / d;
        m.dy = t.fy / d;
        ctx.sfx('hit', { rate: e.heavy ? 0.8 : 1, gain: e.heavy ? 1 : 0.85 });
        break;
      }
      case 'broken': {
        draw.forget(e.id);
        strawBroke = straw(e.id);
        if (strawBroke) {
          // Straw comes apart warm, and softly: it is not a Hollow given back.
          fx.add(FX.warm, e.x + ox, e.y + oy - 60, 0.4, 90);
          ctx.sfx('broken', { gain: 0.45, rate: 1.3 });
        } else {
          const m = fx.add(FX.shatter, e.x + ox, e.y + oy, 0.55);
          m.sprite = e.kind;
          ctx.sfx('broken');
        }
        break;
      }
      case 'lightReturned':
        // Straw holds no light: nothing flies home from it.
        if (strawBroke) break;
        fx.add(FX.motes, e.x + ox, e.y + oy - 40, 0.9, 6);
        ctx.sfx('lightReturned', { delay: 0.3, gain: 0.7 });
        break;
      case 'spawn':
        if (straw(e.id)) {
          fx.add(FX.warm, e.x + ox, e.y + oy - 40, 0.4, 70);
        } else {
          fx.add(FX.rise, e.x + ox, e.y + oy, 0.6, 70);
          ctx.sfx('telegraph', { gain: 0.25, rate: 0.6 });
        }
        break;
      case 'blessingCast': {
        const m = fx.add(FX.flare, tx, ty, 0.5);
        m.element = BLESSING_META[e.blessing].element;
        ctx.sfx(e.blessing);
        break;
      }
      case 'shieldFaded':
        ctx.sfx('deny', { gain: 0.4, rate: 0.8 });
        fx.add(FX.fizzle, tx, ty, 0.4, 60);
        break;
      case 'status': {
        if (e.target === 'traveller') break;
        const h = hollowOf(s, e.target);
        if (h) fx.add(FX.warm, h.x + ox, h.y + oy - 30, 0.25, h.radius + 14);
        ctx.sfx('chip', { gain: 0.25, rate: 1.3 });
        break;
      }
      case 'ate':
        ctx.sfx(e.food === 'tonic' ? 'tonic' : 'eat');
        fx.add(FX.warm, tx, ty - 44, 0.6, 110);
        fx.add(FX.motes, tx, ty - 44, 0.8, 5);
        break;
      case 'stagger': {
        const h = hollowOf(s, e.id);
        if (h) fx.add(FX.spark, h.x + ox, h.y + oy - 60, 0.4);
        ctx.sfx('hit', { rate: 0.65 });
        break;
      }
      default:
        break;
    }
  }
}

function hollowOf(s: CombatState, id: number): CombatState['hollows'][number] | null {
  const hs = s.hollows;
  for (let i = 0; i < hs.length; i++) if (hs[i]!.id === id) return hs[i]!;
  return null;
}

function hollowKind(s: CombatState, id: number): string {
  return hollowOf(s, id)?.kind ?? '';
}
