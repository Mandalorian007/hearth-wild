import { describe, expect, it } from 'vitest';
import { PALETTE } from '../../art';
import { line } from '../../content/lines';
import { STAGES } from '../../content/regions';
import { PULSE_KINDS } from '../../rules/combat/pulses';
import { DOOR, PLATE, QUIET_DRAWN } from './draw-traversal';

const stages = Object.values(STAGES).flat();

describe("the road's own skins tell the truth", () => {
  it('a hall door and a kiln plate are iron: never frost (harm) and never gold (yours) in themselves', () => {
    for (const c of [...DOOR, PLATE]) {
      expect(c.toLowerCase()).not.toBe(PALETTE.frost.toLowerCase());
      expect(c.toLowerCase()).not.toBe(PALETTE.glow.toLowerCase());
    }
  });

  it('every hall of the works has a door to draw, and no other road borrows it', () => {
    const works = stages.filter((s) => s.edge === 'works');
    expect(works.length).toBeGreaterThan(0);
    expect(works.some((s) => (s.gates?.length ?? 0) > 0)).toBe(true);
    for (const s of works) expect(s.destination).toBe('ringworks');
  });

  it('every kiln plate banks a kiln that is there, and each has its own words', () => {
    let plates = 0;
    for (const s of stages) {
      for (const st of s.stones ?? []) {
        if (st.skin !== 'kilnPlate') continue;
        plates++;
        const p = (s.pulses ?? []).find((q) => q.id === st.pulse);
        expect(p?.kind, `${s.id} ${st.id}`).toBe('kiln');
      }
    }
    expect(plates).toBeGreaterThanOrEqual(4);
    expect(line('expedition.prompt.bank', { key: 'E' })).toBe('Hold E to bank the kiln');
    expect(line('expedition.lesson.kiln', { key: 'E' })).toContain('bank');
    expect(line('expedition.lesson.kiln', { key: 'E' })).not.toContain('lamp');
  });

  it('whatever can hurt and stands on the ground is still drawn once it is quiet for good', () => {
    // Rods are drawn earthed by the storm's own drawing; wind and water leave nothing behind.
    for (const kind of Object.keys(PULSE_KINDS) as (keyof typeof PULSE_KINDS)[]) {
      expect(QUIET_DRAWN[kind], kind).toBe(PULSE_KINDS[kind].harm && kind !== 'bolt');
    }
  });

  it('a glade that is finished by reaching its end says so', () => {
    const reach = stages.filter((s) => s.goal === 'reach');
    expect(reach.length).toBeGreaterThan(0);
    expect(line('expedition.objective.reach')).toBe('Reach the bottom');
  });
});
