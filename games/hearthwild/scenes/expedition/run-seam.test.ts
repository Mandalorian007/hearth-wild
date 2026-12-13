import { describe, expect, it } from 'vitest';
import type { ExpeditionKit } from '../../rules/types';
import { dimKit } from './run-seam';

const kit = (): ExpeditionKit => ({
  maxFlame: 100,
  staffLevel: 1,
  loadout: [
    { blessing: 'galeStep', tier: 2, dimmed: false },
    null,
    { blessing: 'stoneSkin', tier: 1, dimmed: false },
  ],
  berries: 2,
  tonics: 0,
});

describe('dimKit (the dev route’s &dim=)', () => {
  it('leaves the kit alone without a clear ask', () => {
    const k = kit();
    expect(dimKit(k, null)).toBe(k);
    expect(dimKit(k, '')).toBe(k);
    expect(dimKit(k, 'yes')).toBe(k);
    expect(dimKit(k, '0')).toBe(k);
  });

  it('dims every carried blessing one tier, never below I, and no empty slot', () => {
    const k = kit();
    const d = dimKit(k, 'all');
    expect(d.loadout).toEqual([
      { blessing: 'galeStep', tier: 1, dimmed: true },
      null,
      { blessing: 'stoneSkin', tier: 1, dimmed: true },
    ]);
    // The kit handed in is not changed (the campaign's kits are cached).
    expect(k.loadout[0]).toEqual({ blessing: 'galeStep', tier: 2, dimmed: false });
  });

  it('dims one slot by its number', () => {
    const d = dimKit(kit(), '3');
    expect(d.loadout[0]?.dimmed).toBe(false);
    expect(d.loadout[2]?.dimmed).toBe(true);
  });
});
