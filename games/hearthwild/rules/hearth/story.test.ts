import { describe, expect, it } from 'vitest';
import { STORE_CAP } from '../../content/buildings';
import { hearthLine } from '../../content/lines/hearth';
import { KEEPERS, REGIONS } from '../types';
import { addKeeper, gatherByHand, setPin } from './actions';
import { simulateAway } from './report';
import { blessingStatus, expeditionKit, ledgerRows } from './selectors';
import { playStory, type Story } from './story';
import { auditBooks, auditReport, build, home, nestAll } from './testkit';
import type { HearthState } from './types';

const SEEDS = [1, 7, 42, 2024, 99991];

/** Homecoming by the region it follows. */
function at(story: Story, from: string) {
  const h = story.homecomings.find((x) => x.from === from);
  if (!h) throw new Error(`no homecoming from ${from}`);
  return h;
}

function audited(style: 'ideal' | 'neglectful', seed: number): Story {
  let steps = 0;
  const problems: string[] = [];
  const story = playStory(style, seed, {
    onStep: (state) => {
      // Every 20th step keeps the suite quick; negative stock is watched on every step.
      if (steps++ % 20 === 0) for (const p of auditBooks(state)) problems.push(p);
    },
    onHomecoming: (h, state) => {
      for (const p of auditReport(h.report, h.stockBefore, state)) problems.push(`${h.from}: ${p}`);
    },
  });
  expect(problems).toEqual([]);
  return story;
}

describe('the ideal story: a traveller who looks after home', () => {
  const stories = SEEDS.map((seed) => ({ seed, story: audited('ideal', seed) }));

  it('plays all six homecomings and the finale', () => {
    for (const { story } of stories) {
      expect(story.homecomings.map((h) => h.from)).toEqual([...REGIONS, 'ringworks']);
      expect(story.state.keepers.map((k) => k.id)).toEqual([...KEEPERS]);
    }
  });

  it('never has negative stock and the books always balance', () => {
    for (const { story } of stories) {
      expect(story.lowestStock).toBe(0);
      expect(auditBooks(story.state)).toEqual([]);
    }
  });

  it('opens slot 2 before region 2 ends', () => {
    for (const { story } of stories) expect(at(story, 'greenwake').slots).toBeGreaterThanOrEqual(2);
  });

  it('opens slot 3 by the end of Shalefall', () => {
    for (const { story } of stories) expect(at(story, 'shalefall').slots).toBeGreaterThanOrEqual(3);
  });

  it('opens slot 4 by Stormfield', () => {
    for (const { story } of stories) expect(at(story, 'stormfield').slots).toBe(4);
  });

  it('reaches Tier II about two regions after a keeper arrives', () => {
    for (const { story } of stories) {
      // Home i is found on homecoming i+1; two regions later is homecoming i+2.
      for (let i = 0; i < 4; i++) {
        const keeper = KEEPERS[i]!;
        const soon = story.homecomings[i + 1]!;
        const later = story.homecomings[i + 2]!;
        const latest = story.homecomings[i + 3]!;
        expect(soon.tiers[keeper], `${keeper} one region on`).toBe(1);
        expect(latest.tiers[keeper], `${keeper} three regions on`).toBeGreaterThanOrEqual(2);
        // Day keepers get there in two; allow the third for the ones whose building waits on wood.
        if (i < 3) expect(later.tiers[keeper], `${keeper} two regions on`).toBe(2);
      }
    }
  });

  it('reaches Tier III only late, and only for the first keepers', () => {
    for (const { story } of stories) {
      for (const h of story.homecomings.slice(0, 4)) {
        for (const k of KEEPERS) expect(h.tiers[k] ?? 1).toBeLessThan(3);
      }
      expect(at(story, 'ringworks').tiers.twigjack).toBe(3);
      expect(at(story, 'ringworks').tiers.glimmoth).toBe(1);
    }
  });

  it('keeps everyone fed and rested, so no blessing is dimmed on any homecoming', () => {
    for (const { story } of stories) {
      for (const h of story.homecomings) expect(h.dimmed, `home from ${h.from}`).toEqual([]);
    }
  });

  it('can afford every keeper building and the gear from region loot plus home work', () => {
    for (const { story } of stories) {
      const kinds = new Set(story.state.buildings.filter((b) => b.built).map((b) => b.kind));
      for (const kind of ['sawmill', 'gardenBed', 'still', 'quarry', 'forge', 'dynamo'] as const) {
        expect(kinds.has(kind), kind).toBe(true);
      }
      expect(story.state.buildings.filter((b) => b.kind === 'nest' && b.built)).toHaveLength(6);
      const end = at(story, 'ringworks');
      // Started in the opening and bound by the bench alone: ready at the first homecoming.
      expect(at(story, 'highDraught').gear.staff).toBe(1);
      expect(at(story, 'greenwake').gear.staff).toBe(1);
      expect(at(story, 'stormfield').gear.staff).toBeGreaterThanOrEqual(2);
      expect(end.gear.staff).toBeGreaterThanOrEqual(3);
      expect(end.gear.cloak).toBe(3);
      expect(end.gear.pack).toBeGreaterThanOrEqual(1);
    }
  });

  it('tells the truth in every homecoming report', () => {
    for (const { story } of stories) expect(story.homecomings).toHaveLength(7);
    // `audited` checks each report against the hearth at the moment the traveller walks in.
  });

  it('hands the expedition a full, undimmed kit at the end', () => {
    for (const { story } of stories) {
      const kit = expeditionKit(story.state);
      expect(kit.loadout).toHaveLength(4);
      for (const slot of kit.loadout) {
        expect(slot).not.toBeNull();
        expect(slot?.dimmed).toBe(false);
      }
      expect(kit.maxFlame).toBe(160);
      expect(kit.staffLevel).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('the neglectful story: keepers, loot and Light come home, nothing else is done', () => {
  const stories = SEEDS.map((seed) => ({ seed, story: audited('neglectful', seed) }));

  it('never has negative stock, never loses a keeper, and the books balance', () => {
    for (const { story } of stories) {
      expect(story.lowestStock).toBe(0);
      expect(auditBooks(story.state)).toEqual([]);
      expect(story.state.keepers).toHaveLength(6);
    }
  });

  it('dims every blessing: no nests means nobody is rested', () => {
    for (const { story } of stories) {
      for (let i = 1; i < story.homecomings.length; i++) {
        const h = story.homecomings[i]!;
        expect(h.dimmed).toEqual(KEEPERS.slice(0, i));
      }
    }
  });

  it('falls behind the ideal story on slots and tiers, but still opens a third slot from Light', () => {
    for (const { seed, story } of stories) {
      const ideal = playStory('ideal', seed);
      expect(at(story, 'shalefall').slots).toBeLessThan(at(ideal, 'shalefall').slots);
      expect(at(story, 'stormfield').slots).toBeLessThan(4);
      expect(at(story, 'ringworks').slots).toBeGreaterThanOrEqual(3);
      expect(at(story, 'shalefall').tiers.twigjack).toBe(1);
      expect(at(story, 'ringworks').warmth).toBeLessThan(at(ideal, 'ringworks').warmth);
    }
  });

  it('says plainly what is wrong and how to fix it', () => {
    for (const { story } of stories) {
      const last = at(story, 'ringworks').report;
      const ids = last.lines.map((l) => l.id);
      expect(ids).toContain('home.tired');
      expect(ids).toContain('home.idle.noBuilding');
      expect(ids).not.toContain('home.allWell');
      const tired = last.lines.find((l) => l.id === 'home.tired');
      expect(hearthLine(tired!.id, tired!.params)).toMatch(/no nest/);
      // The ledger agrees with the report.
      for (const row of ledgerRows(story.state)) {
        expect(row.blessing.dimmed).toBe(true);
        expect(row.fix).not.toBeNull();
      }
    }
  });

  it('reports the hunger that comes once the loot berries run out, and only then', () => {
    for (const { story } of stories) {
      for (const h of story.homecomings) {
        const hungryNow = story.homecomings.indexOf(h) > 0 && h.stock.berries < 2;
        const said = h.report.lines.some((l) => l.id === 'home.hungry');
        if (said) expect(h.report.events.some((e) => e.type === 'wentHungry')).toBe(true);
        if (hungryNow) expect(h.report.events.some((e) => e.type === 'wentHungry')).toBe(true);
      }
    }
  });
});

describe('determinism and saving', () => {
  it('plays the same story twice from the same seed', () => {
    for (const style of ['ideal', 'neglectful'] as const) {
      const a = playStory(style, 31337);
      const b = playStory(style, 31337);
      expect(JSON.stringify(a.state)).toBe(JSON.stringify(b.state));
      expect(JSON.stringify(a.homecomings)).toBe(JSON.stringify(b.homecomings));
      expect(JSON.stringify(a.events)).toBe(JSON.stringify(b.events));
    }
  });

  it('plays a different night-life from a different seed', () => {
    const a = playStory('neglectful', 1);
    const b = playStory('neglectful', 2);
    const hollows = (s: Story) =>
      JSON.stringify(s.events.filter((e) => e.type === 'hollow' || e.type === 'dawn'));
    expect(hollows(a)).not.toBe(hollows(b));
  });

  it('survives a JSON round-trip after every homecoming', () => {
    for (const style of ['ideal', 'neglectful'] as const) {
      const whole = playStory(style, 77);
      for (let stop = 1; stop < 7; stop++) {
        const first = playStory(style, 77, { stopAfter: stop });
        const saved = JSON.stringify(first.state);
        const loaded = JSON.parse(saved) as HearthState;
        expect(loaded).toEqual(first.state);
        const rest = playStory(style, 77, { resume: { state: loaded, at: stop } });
        expect(JSON.stringify(rest.state), `${style} resumed at ${stop}`).toBe(
          JSON.stringify(whole.state),
        );
      }
    }
  });

  it('survives a JSON round-trip in the middle of an ordinary step', () => {
    const story = playStory('ideal', 5, { stopAfter: 4 });
    const a = story.state;
    const b = JSON.parse(JSON.stringify(a)) as HearthState;
    const ra = simulateAway(a, 2);
    const rb = simulateAway(b, 2);
    expect(JSON.stringify(rb)).toBe(JSON.stringify(ra));
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });
});

describe('no carrying, and no deadlock', () => {
  it('feeds supper from what the bed made, with nobody carrying anything', () => {
    const state = home(['twigjack', 'tumblemoss'], { berries: 2 });
    nestAll(state);
    build(state, 'sawmill');
    build(state, 'gardenBed');
    setPin(state, 'twigjack', 'lumber');
    setPin(state, 'tumblemoss', 'planting');
    const before = { ...state.stock };
    const report = simulateAway(state, 3);
    expect(auditReport(report, before, state)).toEqual([]);
    // Every berry and plank made is in the store or was eaten: none waits anywhere.
    expect(state.stock.wood).toBe(state.tally.made.wood);
    expect(state.tally.made.berries).toBeGreaterThan(0);
    expect(report.lines.some((l) => l.id === 'home.waiting')).toBe(false);
    const ate = report.events.filter((e) => e.type === 'ate');
    expect(ate.length).toBeGreaterThanOrEqual(4);
    expect(blessingStatus(state, 'twigjack')?.dimmed).toBe(false);
    expect(auditBooks(state)).toEqual([]);
  });

  it('stops work when the store has no room instead of losing goods, and resumes', () => {
    const state = home(['grubble'], { berries: 80, stone: STORE_CAP, ore: STORE_CAP });
    nestAll(state);
    build(state, 'quarry');
    simulateAway(state, 2);
    expect(state.stock.stone).toBe(STORE_CAP);
    expect(state.tally.made.stone).toBe(0);
    expect(state.tally.snuffed.stone).toBe(0);
    expect(ledgerRows(state)[0]?.fix?.id).toBe('fix.storeFull');
    state.stock.stone -= 10;
    state.tally.out.stone += 10;
    simulateAway(state, 1);
    expect(state.tally.made.stone).toBeGreaterThan(0);
    expect(auditBooks(state)).toEqual([]);
  });

  it('never misses a supper in the ideal story', () => {
    for (const seed of SEEDS) {
      const story = playStory('ideal', seed);
      expect(story.events.filter((e) => e.type === 'wentHungry')).toEqual([]);
    }
  });

  it('keeps every other keeper at work when any one keeper is missing', () => {
    const sites = ['sawmill', 'gardenBed', 'still', 'quarry', 'forge', 'dynamo'] as const;
    for (const missing of KEEPERS) {
      const state = home([], { berries: 80, wood: 20, stone: 20, fibre: 20 });
      for (const id of KEEPERS) if (id !== missing) addKeeper(state, id);
      nestAll(state);
      for (const kind of sites) build(state, kind);
      const report = simulateAway(state, 4);
      // The traveller's own hands stand in for the one missing: berries and reeds by hand.
      for (const n of state.nodes) while (gatherByHand(state, n.id).ok) {}
      const worked = new Set(
        report.events
          .filter((e) => e.type === 'hauled')
          .map((e) => (e.type === 'hauled' ? e.by : '')),
      );
      for (const k of state.keepers) {
        // A maker made goods, unless its only work needs what the missing keeper makes.
        const starved = (k.id === 'kilnback' && missing === 'grubble') || k.id === 'glimmoth';
        if (!starved) expect(worked.has(k.id), `${k.id} without ${missing}`).toBe(true);
      }
      expect(state.stock.berries, `supper without ${missing}`).toBeGreaterThan(0);
      expect(auditBooks(state)).toEqual([]);
    }
  });
});
