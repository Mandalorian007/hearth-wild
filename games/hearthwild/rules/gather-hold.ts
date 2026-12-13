/**
 * The one gather gesture (content/gather.ts): hold while in reach and a ring fills; when it is
 * full a pick is done and the next one starts; let go and the ring drains. Pure, no allocation:
 * the glade's traveller and the hearth scene both step their own `GatherHold` through this.
 */
import { GATHER } from '../content/gather';

export interface GatherHold {
  /** The ring, 0..1. */
  holdProgress: number;
  /** What the ring is on (a node's index or id), or -1. */
  holdNode: number;
}

/** A hold with nothing in it. */
export const newGatherHold = (): GatherHold => ({ holdProgress: 0, holdNode: -1 });

/** Empty the ring at once (a blow, a strike, a panel opening). */
export function dropGatherHold(h: GatherHold): void {
  h.holdProgress = 0;
  h.holdNode = -1;
}

/**
 * Step the gesture by `dt`. `held` is the use key; `node` is the thing in reach that can be
 * picked now, or -1. Returns true on the step a pick completes: the caller hands out the goods
 * of `h.holdNode`. The ring then starts again from empty, so holding on keeps picking.
 */
export function stepGatherHold(h: GatherHold, held: boolean, node: number, dt: number): boolean {
  if (held && node >= 0) {
    if (h.holdNode !== node) {
      h.holdNode = node;
      h.holdProgress = 0;
    }
    h.holdProgress += dt / GATHER.hold;
    if (h.holdProgress < 1) return false;
    h.holdProgress = 0;
    return true;
  }
  if (h.holdNode < 0) {
    h.holdProgress = 0;
    return false;
  }
  h.holdProgress -= dt / GATHER.drain;
  if (h.holdProgress <= 0) dropGatherHold(h);
  return false;
}
