import { describe, expect, it } from 'vitest';
import { BLESSING_META } from '../content/blessings';
import { GEAR_DEFS } from '../content/gear';
import { REGION_LIGHT, regionLoot, STAGES } from '../content/regions';
import { type Campaign, campaignKits, playCampaign, type Trip } from './campaign';
import { type DestinationId, KEEPERS, MAX_SLOTS, REGIONS } from './types';

/**
 * The economy contract: the whole game, played headless. The combat bot fights with the kit
 * the hearth really made, the hearth is fed what the bot really brought home, and the
 * scripted traveller of `hearth/story.ts` does the chores in between.
 */
const ROAD: DestinationId[] = [...REGIONS, 'ringworks'];
const SEEDS = [1, 2, 3, 4, 5];
/** Combat softness is judged on the seeds the combat suite uses. */
const SOFT_SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

const ideal = SOFT_SEEDS.map((seed) => playCampaign('ideal', seed));
const neglectful = SEEDS.map((seed) => playCampaign('neglectful', seed));

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const at = (c: Campaign, from: DestinationId) => c.homecomings.find((h) => h.from === from)!;
const firstTrip = (c: Campaign, to: DestinationId) => c.trips.find((t) => t.to === to)!;
/** Share of the lantern lost to hits over a trip, before eating and before Light returned. */
const hurt = (t: Trip) => t.damageTaken / t.kit.maxFlame;

describe.each(SEEDS)('an attentive player, seed %i', (seed) => {
  const c = ideal[seed - 1]!;

  it('wins every expedition at the first try', () => {
    expect(c.trips.map((t) => t.to)).toEqual(ROAD);
    for (const trip of c.trips) {
      expect(trip.won, trip.to).toBe(true);
      expect(trip.attempt, trip.to).toBe(1);
      expect(trip.stages, trip.to).toHaveLength(STAGES[trip.to].length);
    }
    expect(c.story.falls).toBe(0);
    expect(c.homecomings.map((h) => h.from)).toEqual(ROAD);
    expect(c.progress.befriended).toEqual([...KEEPERS]);
  });

  it('brings home exactly what the stages hold, and Light near the stated figure', () => {
    for (const trip of c.trips) {
      expect(trip.loot, trip.to).toEqual(regionLoot(trip.to));
      expect(trip.light, trip.to).toBeGreaterThanOrEqual(0.75 * REGION_LIGHT[trip.to]);
      expect(trip.light, trip.to).toBeLessThanOrEqual(1.25 * REGION_LIGHT[trip.to]);
    }
  });

  it('opens slot 2 at rank 2 after Greenwake, slot 3 at rank 4 by Shalefall, slot 4 at rank 6 by Stormfield', () => {
    expect(at(c, 'greenwake')).toMatchObject({ rank: 2, slots: 2 });
    expect(at(c, 'shalefall').rank).toBeGreaterThanOrEqual(4);
    expect(at(c, 'shalefall').slots).toBeGreaterThanOrEqual(3);
    expect(at(c, 'stormfield').rank).toBeGreaterThanOrEqual(6);
    expect(at(c, 'stormfield').slots).toBe(MAX_SLOTS);
    // And not early: the slots are a reward for tending the hearth, region by region.
    expect(at(c, 'lowFens').slots).toBe(2);
    expect(at(c, 'cinderSteps').slots).toBe(3);
    // The slots are filled on the road: two blessings into the Low Fens, three into
    // Shalefall, four into Stormfield.
    expect(firstTrip(c, 'lowFens').kit.loadout.filter(Boolean)).toHaveLength(2);
    expect(firstTrip(c, 'shalefall').kit.loadout.filter(Boolean)).toHaveLength(3);
    expect(firstTrip(c, 'stormfield').kit.loadout.filter(Boolean)).toHaveLength(MAX_SLOTS);
  });

  it('never has a keeper dimmed, at home or in the kit', () => {
    for (const h of c.homecomings) expect(h.dimmed, h.from).toEqual([]);
    for (const trip of c.trips) {
      for (const slot of trip.kit.loadout) expect(slot?.dimmed ?? false, trip.to).toBe(false);
    }
  });

  it('carries the staff at its top level into the finale', () => {
    expect(firstTrip(c, 'ringworks').kit.staffLevel).toBe(GEAR_DEFS.staff.length);
    expect(c.story.state.gear.staff).toBe(GEAR_DEFS.staff.length);
  });

  it('makes the bigger pack in time to carry it into the finale', () => {
    const kit = firstTrip(c, 'ringworks').kit;
    expect(kit.berries + kit.tonics).toBe(GEAR_DEFS.pack[GEAR_DEFS.pack.length - 1]!.value);
  });

  it('does not drown in berries: the store holds a few suppers, not a harvest', () => {
    for (const h of c.homecomings) expect(h.stock.berries, h.from).toBeLessThanOrEqual(110);
  });

  it('carries a kit that only grows, and never a blessing whose keeper is not home', () => {
    let last = c.trips[0]!.kit;
    expect(last).toMatchObject({ maxFlame: 100, staffLevel: 0, loadout: [] });
    c.trips.forEach((trip, i) => {
      const kit = trip.kit;
      expect(kit.maxFlame, trip.to).toBeGreaterThanOrEqual(last.maxFlame);
      expect(kit.staffLevel, trip.to).toBeGreaterThanOrEqual(last.staffLevel);
      expect(kit.loadout.length, trip.to).toBeGreaterThanOrEqual(last.loadout.length);
      expect(kit.loadout.length, trip.to).toBeLessThanOrEqual(MAX_SLOTS);
      const met = new Set<string>(KEEPERS.slice(0, i));
      const carried = kit.loadout.flatMap((slot) => (slot ? [slot.blessing] : []));
      expect(new Set(carried).size, trip.to).toBe(carried.length);
      for (const b of carried)
        expect(met.has(BLESSING_META[b].keeper), `${trip.to}: ${b}`).toBe(true);
      expect(kit.berries + kit.tonics, trip.to).toBeGreaterThan(0);
      last = kit;
    });
    // Greenwake teaches Gale Step with brambles: it must be in the first slot by then.
    expect(firstTrip(c, 'greenwake').kit.loadout[0]?.blessing).toBe('galeStep');
  });
});

describe('the road with the kit the hearth made (seeds 1–8, standard bot)', () => {
  it('never ends in a fall', () => {
    for (const c of ideal) {
      expect(c.story.falls, `seed ${c.seed}`).toBe(0);
      for (const trip of c.trips) expect(trip.won, `seed ${c.seed} ${trip.to}`).toBe(true);
    }
  });

  it.each(ROAD)('%s costs 35–70%% of the lantern before eating', (to) => {
    const lost = mean(ideal.map((c) => hurt(firstTrip(c, to))));
    expect(lost).toBeGreaterThanOrEqual(0.35);
    expect(lost).toBeLessThanOrEqual(0.7);
  });

  it('keeps the first glades gentle and the Cinder Steps glades honest', () => {
    const glade = (to: DestinationId, i: number) =>
      mean(
        ideal.map((c) => firstTrip(c, to).stages[i]!.damageTaken / firstTrip(c, to).kit.maxFlame),
      );
    // High Draught is the tutorial: its glades barely scratch, its Warden is the lesson.
    expect(glade('highDraught', 0)).toBeLessThanOrEqual(0.15);
    expect(glade('highDraught', 1)).toBeLessThanOrEqual(0.15);
    // Cinder Steps used to be walked through under Stone Skin without a mark.
    // The first glade's floor is 0.07 since the join of the cloak that arrives a level sooner
    // (craft-r7) with the longer road (road-r8a): 160 flame there, mean 0.077, 6 of 8 marked.
    expect(glade('cinderSteps', 0)).toBeGreaterThanOrEqual(0.07);
    expect(glade('cinderSteps', 1)).toBeGreaterThanOrEqual(0.08);
    for (const i of [0, 1]) {
      const marked = ideal.filter((c) => firstTrip(c, 'cinderSteps').stages[i]!.damageTaken > 0);
      expect(marked.length, `cinderSteps-${i + 1}`).toBeGreaterThanOrEqual(6);
    }
  });

  it('does not lean on the pack: food is for the bad day, not every day', () => {
    for (const to of ROAD) {
      const eaten = mean(
        ideal.map((c) => firstTrip(c, to).berriesEaten + firstTrip(c, to).tonicsEaten),
      );
      expect(eaten, to).toBeLessThanOrEqual(1.5);
    }
  });

  it('takes two to four minutes of fighting a road, and no region is shorter than the one before', () => {
    // Fighting seconds only (walking between glades and gathering are the scene's). Measured in
    // round 7 with the Warden duels (D-049): 146, 180, 180, 182, 214, 210 for the six regions and
    // 131 for the Ringworks, whose two stages make it the shortest road after the first.
    const seconds = (to: DestinationId) => mean(ideal.map((c) => firstTrip(c, to).seconds));
    for (const to of ROAD) {
      expect(seconds(to), to).toBeGreaterThanOrEqual(110);
      expect(seconds(to), to).toBeLessThanOrEqual(240);
    }
    for (let i = 1; i < REGIONS.length; i++) {
      const before = seconds(REGIONS[i - 1]!);
      // Fifteen seconds of slack: Stormfield and Cinder Steps are level by design, and Warden
      // quiet times (road-r6) moved them a few seconds apart. The Warden rebuild re-measures.
      expect(seconds(REGIONS[i]!), REGIONS[i]).toBeGreaterThanOrEqual(before - 15);
    }
  });
});

describe.each(SEEDS)('a neglectful player, seed %i', (seed) => {
  const c = neglectful[seed - 1]!;

  it('still wins every expedition and sees the ending', () => {
    expect(c.homecomings.map((h) => h.from)).toEqual(ROAD);
    for (const to of ROAD) {
      expect(
        c.trips.some((t) => t.to === to && t.won),
        to,
      ).toBe(true);
    }
    expect(c.progress.befriended).toEqual([...KEEPERS]);
    // A fall costs a day and the food eaten, never the game.
    expect(c.story.falls).toBe(c.trips.filter((t) => !t.won).length);
    expect(c.story.falls).toBeLessThanOrEqual(2);
  });

  it('pays for it: fewer slots, dimmed blessings, no gear past the opening\u2019s staff', () => {
    const end = at(c, 'ringworks');
    expect(end.slots).toBeLessThan(MAX_SLOTS);
    expect(end.dimmed.length).toBeGreaterThan(0);
    // The bound staff is a step of the opening (D-049.5), so every traveller has it; nothing
    // else is ever started.
    expect(firstTrip(c, 'ringworks').kit).toMatchObject({ maxFlame: 100, staffLevel: 1 });
    expect(end.gear).toEqual({ staff: 1, cloak: 0, pack: 0 });
    const idealEnd = at(ideal[seed - 1]!, 'ringworks');
    expect(end.rank).toBeLessThan(idealEnd.rank);
  });
});

describe('the campaign', () => {
  it('is deterministic: same seed, same game', () => {
    const again = playCampaign('ideal', 2);
    const brief = (c: Campaign) =>
      c.trips.map((t) => [t.to, t.won, t.light, t.damageTaken, t.stages.map((r) => r.final)]);
    expect(brief(again)).toEqual(brief(ideal[1]!));
    expect(brief(ideal[2]!)).not.toEqual(brief(ideal[1]!));
  });

  it('hands the combat suite the kits of seed 1', () => {
    const kits = campaignKits();
    for (const to of ROAD) expect(kits[to]).toEqual(firstTrip(ideal[0]!, to).kit);
  });
});
