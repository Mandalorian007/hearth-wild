import { describe, expect, it } from 'vitest';
import { BLESSINGS, type DestinationId, KEEPERS, MAX_SLOTS, REGIONS } from '../rules/types';
import { BEFRIEND } from './befriend';
import { BLESSING_META } from './blessings';
import { HOLLOW_DEFS, HOLLOW_KINDS, TWIST_OF, TWISTS } from './enemies';
import { COMBAT_LINES, combatLine, isCombatLine } from './lines/combat';
import { ALL_STAGES, EXPECTED_KIT, REGION_LOOT, STAGES, stageById } from './regions';
import { MOVE_RULES, WARDEN_DEFS } from './wardens';

const DESTINATIONS: DestinationId[] = [...REGIONS, 'ringworks'];

describe('stages', () => {
  it('three per region (two glades, then the Warden) and two for the Ringworks', () => {
    for (const region of REGIONS) {
      expect(STAGES[region].map((s) => s.ground)).toEqual(['glade', 'glade', 'warden']);
    }
    expect(STAGES.ringworks.map((s) => s.ground)).toEqual(['glade', 'finale']);
    expect(ALL_STAGES).toHaveLength(20);
    for (const d of DESTINATIONS) expect(STAGES[d].length).toBeGreaterThan(0);
  });

  it('ids, indices and lookups agree', () => {
    for (const stage of ALL_STAGES) {
      expect(stage.id).toBe(`${stage.destination}-${stage.index + 1}`);
      expect(STAGES[stage.destination][stage.index]).toBe(stage);
      expect(stageById(stage.id)).toBe(stage);
    }
    expect(stageById('nowhere-9')).toBeUndefined();
  });

  it('everything lies inside the field, and nothing starts on a rock', () => {
    for (const stage of ALL_STAGES) {
      const inside = (p: { x: number; y: number }) =>
        p.x > 0 && p.x < stage.width && p.y > 0 && p.y < stage.height;
      const clear = (p: { x: number; y: number }, pad: number) =>
        stage.obstacles.every((o) => Math.hypot(p.x - o.x, p.y - o.y) > o.r + pad);
      expect(inside(stage.start), stage.id).toBe(true);
      expect(inside(stage.exit), stage.id).toBe(true);
      expect(clear(stage.start, 30), stage.id).toBe(true);
      expect(clear(stage.exit, 30), stage.id).toBe(true);
      for (const n of stage.nodes) {
        expect(inside(n), stage.id).toBe(true);
        expect(clear(n, 0), `${stage.id} node`).toBe(true);
      }
      for (const e of stage.encounters) expect(inside(e), stage.id).toBe(true);
      expect(stage.encounters.length).toBeGreaterThanOrEqual(1);
      expect(stage.maxAttackers).toBeGreaterThanOrEqual(1);
      expect(stage.restless).toBeGreaterThan(5);
    }
  });

  it('each region stage holds 6–10 of what the next building needs; the Ringworks holds none', () => {
    for (const region of REGIONS) {
      const loot = REGION_LOOT[region];
      for (const stage of STAGES[region]) {
        const total: Record<string, number> = {};
        for (const n of stage.nodes) total[n.resource] = (total[n.resource] ?? 0) + n.amount;
        expect(total[loot[0]], stage.id).toBeGreaterThanOrEqual(6);
        const all = Object.values(total).reduce((a, b) => a + b, 0);
        expect(all, stage.id).toBeGreaterThanOrEqual(6);
        expect(all, stage.id).toBeLessThanOrEqual(10);
      }
    }
    for (const stage of STAGES.ringworks) expect(stage.nodes).toHaveLength(0);
  });

  it('the first stage teaches the sidestep; Greenwake teaches Gale Step with brambles', () => {
    expect(STAGES.highDraught[0]!.hints.map((h) => h.id)).toContain('hint.sidestep');
    const green = STAGES.greenwake[0]!;
    expect(green.brambles.length).toBeGreaterThan(0);
    expect(green.hints.map((h) => h.id)).toContain('hint.bramble');
    expect(EXPECTED_KIT.greenwake.loadout[0]?.blessing).toBe('galeStep');
  });

  it('every hint id is a real line', () => {
    for (const stage of ALL_STAGES) {
      for (const h of stage.hints) expect(isCombatLine(h.id), h.id).toBe(true);
    }
  });
});

describe('the expected kit', () => {
  it('only ever grows along the story, and fits the slots', () => {
    let last = EXPECTED_KIT.highDraught;
    for (const d of DESTINATIONS) {
      const kit = EXPECTED_KIT[d];
      expect(kit.maxFlame).toBeGreaterThanOrEqual(last.maxFlame);
      expect(kit.staffLevel).toBeGreaterThanOrEqual(last.staffLevel);
      expect(kit.loadout.length).toBeGreaterThanOrEqual(last.loadout.length);
      expect(kit.loadout.length).toBeLessThanOrEqual(MAX_SLOTS);
      for (const slot of kit.loadout) expect(slot?.dimmed ?? false).toBe(false);
      last = kit;
    }
    expect(EXPECTED_KIT.highDraught.loadout).toHaveLength(0);
  });

  it('never assumes a blessing whose keeper has not been met yet', () => {
    REGIONS.forEach((region, i) => {
      const met = new Set(KEEPERS.slice(0, i));
      for (const slot of EXPECTED_KIT[region].loadout) {
        if (slot)
          expect(met.has(BLESSING_META[slot.blessing].keeper), `${region}: ${slot.blessing}`).toBe(
            true,
          );
      }
    });
  });
});

describe('Hollows, Wardens and lines', () => {
  it('five Hollow kinds with honest telegraphs', () => {
    expect(HOLLOW_KINDS).toHaveLength(5);
    for (const kind of HOLLOW_KINDS) {
      const def = HOLLOW_DEFS[kind];
      expect(def.kind).toBe(kind);
      expect(def.hp).toBeGreaterThan(0);
      expect(def.light[0]).toBeLessThanOrEqual(def.light[1]);
      if (kind !== 'wick') expect(def.windup).toBeGreaterThanOrEqual(def.heavy ? 0.9 : 0.5);
    }
  });

  it('one twist per region, each with its line; none in the Ringworks', () => {
    expect(REGIONS.map((r) => TWIST_OF[r])).toEqual([...TWISTS]);
    expect(TWIST_OF.ringworks).toBeNull();
    for (const t of TWISTS) expect(isCombatLine(`twist.${t}`)).toBe(true);
  });

  it('a Warden per region and the Ringwright, each with their words', () => {
    const wardens = Object.values(WARDEN_DEFS);
    expect(wardens).toHaveLength(7);
    expect(wardens.filter((w) => w.region).map((w) => w.region)).toEqual([...REGIONS]);
    for (const w of wardens) {
      expect(w.phases[w.phases.length - 1]!.until).toBe(0);
      for (let i = 1; i < w.phases.length; i++) {
        expect(w.phases[i]!.until).toBeLessThan(w.phases[i - 1]!.until);
      }
      for (const key of ['name', 'before', 'after']) {
        expect(isCombatLine(`warden.${w.id}.${key}`), `warden.${w.id}.${key}`).toBe(true);
      }
      for (let p = 2; p <= w.phases.length; p++) {
        if (w.id !== 'ringwright')
          expect(isCombatLine(`warden.${w.id}.phase${p}`), `${w.id} phase ${p}`).toBe(true);
      }
      expect(isCombatLine(`companion.${w.id}.name`)).toBe(true);
      for (const phase of w.phases) {
        for (const move of phase.moves) expect(MOVE_RULES[move], move).toBeDefined();
      }
    }
    expect(WARDEN_DEFS.ashmother.ending).toBe('ringReturn');
    expect(WARDEN_DEFS.ringwright.ending).toBe('choice');
  });

  it('every Warden move telegraphs for at least half a second', () => {
    for (const [id, rule] of Object.entries(MOVE_RULES)) {
      for (const key of ['windup', 'second'] as const) {
        const v = (rule as Record<string, unknown>)[key];
        if (typeof v === 'number') expect(v, `${id}.${key}`).toBeGreaterThanOrEqual(0.5);
      }
    }
  });

  it('six blessings, one per keeper, each named and explained', () => {
    expect(Object.keys(BLESSING_META)).toEqual([...BLESSINGS]);
    expect(Object.values(BLESSING_META).map((b) => b.keeper)).toEqual([...KEEPERS]);
    for (const b of BLESSINGS) {
      expect(isCombatLine(`blessing.${b}.name`)).toBe(true);
      expect(isCombatLine(`blessing.${b}.about`)).toBe(true);
    }
    expect(Object.keys(BEFRIEND)).toEqual([...KEEPERS]);
  });

  it('lines are short, plain, and fill their blanks', () => {
    for (const [id, text] of Object.entries(COMBAT_LINES)) {
      expect(text.length, id).toBeGreaterThan(0);
      expect(text.length, id).toBeLessThanOrEqual(90);
      expect(text, id).not.toMatch(/\s\s|^\s|\s$/);
    }
    expect(combatLine('objective.breakWarden', { warden: 'Warden Gale' })).toBe(
      'Break Warden Gale’s ring',
    );
    expect(combatLine('prompt.gather', { key: 'E' })).toBe('Hold E to gather');
  });
});
