import { describe, expect, it } from 'vitest';
import { GALE_STEP, TRAVELLER } from '../../content/blessings';
import { stepCombat } from './sim';
import { carry, DT, input, ofType, run, setup } from './testkit';
import { PRESS_KEEP } from './traveller';
import type { CombatEvent, CombatInput, CombatState } from './types';

/** Step `n` times with nothing pressed but `first` on the first step. */
function steps(s: CombatState, n: number, first: Partial<CombatInput> = {}): CombatEvent[] {
  const out: CombatEvent[] = [];
  for (let i = 0; i < n; i++) {
    for (const e of stepCombat(s, i === 0 ? input(first) : input(), DT)) out.push({ ...e });
  }
  return out;
}

const SIDESTEP_STEPS = Math.round(TRAVELLER.sidestep.duration / DT);
const DASH_STEPS = Math.round(GALE_STEP.duration / DT);

describe('a press made a moment early is kept', () => {
  it('is kept longer than a sidestep or a dash lasts', () => {
    expect(PRESS_KEEP).toBeGreaterThan(TRAVELLER.sidestep.duration);
    expect(PRESS_KEEP).toBeGreaterThan(GALE_STEP.duration);
  });

  // Every step of the sidestep, the first and the last included (the last was the dead one
  // a player met: a blessing pressed as the sidestep ended did nothing).
  it.each(Array.from({ length: SIDESTEP_STEPS }, (_, i) => i + 1))(
    'a blessing pressed on step %i of a sidestep is cast as the sidestep ends',
    (at) => {
      const s = setup([carry('galeStep')]);
      const t = s.traveller;
      expect(ofType(steps(s, at, { sidestep: true, moveX: 1 }), 'sidestep')).toHaveLength(1);
      expect(t.sidestepT).toBeGreaterThan(0);
      // Pressed mid-sidestep: nothing yet, and the sidestep runs its whole length.
      expect(ofType(steps(s, 1, { blessing: 0 }), 'blessingCast')).toHaveLength(0);
      const ev = steps(s, SIDESTEP_STEPS + 2);
      const casts = ofType(ev, 'blessingCast');
      expect(casts).toHaveLength(1);
      expect(casts[0]!.blessing).toBe('galeStep');
      run(s, 0.5);
      expect(t.x).toBeCloseTo(1000 + TRAVELLER.sidestep.distance + GALE_STEP.distance, 0);
    },
  );

  it('a kept blessing is cast once, not again when it is ready', () => {
    const s = setup([carry('galeStep')]);
    steps(s, 2, { sidestep: true, moveX: 1 });
    steps(s, 1, { blessing: 0 });
    const ev = run(s, 12);
    expect(ofType(ev, 'blessingCast')).toHaveLength(1);
  });

  it('a kept blessing still waiting on its cooldown is let go, never cast late', () => {
    const s = setup([carry('galeStep')]);
    const t = s.traveller;
    steps(s, 1, { blessing: 0 });
    // Mid-dash: the same blessing again. It is not ready when the dash ends.
    steps(s, 3, { blessing: 0 });
    const ev = run(s, 12);
    expect(ofType(ev, 'blessingCast')).toHaveLength(0);
    expect(t.keptT).toBe(0);
    expect(t.keptBlessing).toBe(-1);
  });

  it.each(Array.from({ length: DASH_STEPS - 1 }, (_, i) => i + 1))(
    'a sidestep pressed on step %i of a dash is taken as the dash ends',
    (at) => {
      const s = setup([carry('galeStep')]);
      const t = s.traveller;
      steps(s, at, { blessing: 0, moveX: 1 });
      expect(t.dashT).toBeGreaterThan(0);
      expect(ofType(steps(s, 1, { sidestep: true }), 'sidestep')).toHaveLength(0);
      const ev = steps(s, DASH_STEPS + 2);
      expect(ofType(ev, 'sidestep')).toHaveLength(1);
      run(s, 0.5);
      expect(t.x).toBeCloseTo(1000 + GALE_STEP.distance + TRAVELLER.sidestep.distance, 0);
    },
  );

  it('a sidestep pressed again mid-sidestep does not chain past its cooldown', () => {
    const s = setup([carry('galeStep')]);
    steps(s, 2, { sidestep: true, moveX: 1 });
    steps(s, 1, { sidestep: true });
    expect(ofType(run(s, 2), 'sidestep')).toHaveLength(0);
    expect(s.traveller.keptSidestep).toBe(false);
  });

  it('a fresh press comes before a kept one, and both are spent', () => {
    const s = setup([carry('galeStep'), carry('stoneSkin')]);
    const t = s.traveller;
    steps(s, 2, { sidestep: true, moveX: 1 });
    steps(s, 1, { blessing: 0 });
    while (t.sidestepT > 0) steps(s, 1);
    const ev = steps(s, 1, { blessing: 1 });
    expect(ofType(ev, 'blessingCast').map((e) => e.blessing)).toEqual(['stoneSkin']);
    expect(ofType(run(s, 1), 'blessingCast')).toHaveLength(0);
  });

  it('nothing pressed while free is ever kept', () => {
    const s = setup([carry('galeStep')]);
    const t = s.traveller;
    // A sidestep still cooling down: the press is refused and forgotten, as before.
    steps(s, SIDESTEP_STEPS + 3, { sidestep: true, moveX: 1 });
    expect(t.sidestepT).toBe(0);
    steps(s, 1, { sidestep: true });
    expect(t.keptT).toBe(0);
    expect(ofType(run(s, 2), 'sidestep')).toHaveLength(0);
  });
});
