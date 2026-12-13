/**
 * What the map says about a dimmed blessing: why (its keeper went hungry or slept on the
 * ground), what it costs on this road (one tier lower, never below I) and what undoes it. Pure:
 * straight from the hearth rules (`blessingStatus`), so the map cannot say anything untrue.
 */
import type { JourneyLineId } from '../../content/lines/journey';
import { blessingStatus, type HearthState } from '../../rules/hearth';
import { type BlessingId, KEEPER_OF_BLESSING, type KeeperId } from '../../rules/types';

const ROMAN = ['', 'I', 'II', 'III'] as const;

/** One carried blessing that is dimmed, as the map names it. */
export interface DimmedBlessing {
  blessing: BlessingId;
  keeper: KeeperId;
  reason: 'hungry' | 'tired';
  /** The tier it casts at on this road. */
  tier: number;
  /** The tier its keeper has earned; equal to `tier` at I, which cannot go lower. */
  full: number;
}

/** The carried blessings that are dimmed, in slot order. */
export function dimmedCarried(state: HearthState): DimmedBlessing[] {
  const out: DimmedBlessing[] = [];
  for (const blessing of state.loadout.slice(0, state.slots)) {
    if (!blessing) continue;
    const keeper = KEEPER_OF_BLESSING[blessing];
    const s = blessingStatus(state, keeper);
    if (!s?.dimmed || !s.reason) continue;
    out.push({ blessing, keeper, reason: s.reason, tier: s.effectiveTier, full: s.tier });
  }
  return out;
}

/** The chip for one dimmed blessing: the tier it casts at, and the tier it fell from. */
export function dimmedChip(d: DimmedBlessing): {
  id: JourneyLineId;
  params: Record<string, string | number>;
} {
  const lowered = d.full > d.tier;
  return {
    id: lowered ? 'journey.map.carry.dimmedFrom' : 'journey.map.carry.dimmed',
    params: { blessing: d.blessing, tier: d.tier, full: ROMAN[d.full] ?? String(d.full) },
  };
}

/**
 * The one line under "You carry" when a carried blessing is dimmed: why, what it costs, and
 * what undoes it. One dimmed blessing is named; several are counted. Null when none is dimmed.
 */
export function dimmedNote(
  dimmed: readonly DimmedBlessing[],
): { id: JourneyLineId; params: Record<string, string | number> } | null {
  const first = dimmed[0];
  if (!first) return null;
  if (dimmed.length > 1) return { id: 'journey.map.dimmed.many', params: { n: dimmed.length } };
  const lowered = first.full > first.tier;
  const id: JourneyLineId = `journey.map.dimmed.${first.reason}${lowered ? '' : '.low'}`;
  return {
    id,
    params: {
      blessing: first.blessing,
      keeper: first.keeper,
      tier: first.tier,
      full: ROMAN[first.full] ?? String(first.full),
    },
  };
}
