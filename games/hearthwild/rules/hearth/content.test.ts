import { describe, expect, it } from 'vitest';
import { BUILDING_DEFS } from '../../content/buildings';
import { GEAR, GEAR_DEFS } from '../../content/gear';
import {
  GRID,
  HEARTH,
  HEARTHSTONE_CLEARING,
  RANK_AT,
  SLOT_RANKS,
  STORE_SPOT,
  WILD_NODES,
} from '../../content/hearth';
import { JOB_DEFS, KEEPER_DEFS, SKILL } from '../../content/keepers';
import {
  BLESSING_NAMES,
  BUILDING_NAMES,
  goodsList,
  HEARTH_LINES,
  type HearthLineId,
  hearthLine,
  JOB_NAMES,
  KEEPER_NAMES,
  PLAN_BLURBS,
  RESOURCE_NAMES,
} from '../../content/lines/hearth';
import { regionLoot } from '../../content/regions';
import {
  BLESSINGS,
  BUILDINGS,
  JOBS,
  JOBS_OF_KEEPER,
  KEEPERS,
  MAX_SLOTS,
  REGIONS,
  RESOURCES,
} from '../types';
import { createHearth, slotsFor } from './core';

describe('hearth content', () => {
  it('has a definition and a name for every keeper, job, building and resource', () => {
    for (const k of KEEPERS) {
      expect(KEEPER_DEFS[k].appetite).toBeGreaterThan(0);
      expect(KEEPER_NAMES[k]).toBeTruthy();
    }
    for (const j of JOBS) {
      expect(JOB_DEFS[j].need).toBeGreaterThan(0);
      expect(JOB_NAMES[j]).toBeTruthy();
    }
    for (const b of BUILDINGS) {
      expect(BUILDING_DEFS[b].w).toBeGreaterThan(0);
      expect(BUILDING_NAMES[b]).toBeTruthy();
      expect(PLAN_BLURBS[b]).toBeTruthy();
    }
    for (const r of RESOURCES) expect(RESOURCE_NAMES[r]).toHaveLength(2);
    for (const b of BLESSINGS) expect(BLESSING_NAMES[b]).toBeTruthy();
  });

  it('gives every job that needs a worksite a building some keeper unlocks', () => {
    const unlocked = new Set(KEEPERS.flatMap((k) => KEEPER_DEFS[k].unlocks));
    for (const k of KEEPERS) {
      for (const job of JOBS_OF_KEEPER[k]) {
        const site = JOB_DEFS[job].site;
        if (site) expect(unlocked.has(site), `${job} at ${site}`).toBe(true);
      }
    }
    // Every building is reachable: from a keeper, from rank, or standing from the start.
    for (const b of BUILDINGS) {
      const reachable =
        b === 'nest' ||
        b === 'storeShelf' ||
        unlocked.has(b) ||
        BUILDING_DEFS[b].unlockRank !== undefined;
      expect(reachable, b).toBe(true);
    }
  });

  it('has a level multiplier for every level a building can reach', () => {
    for (const b of BUILDINGS) {
      const def = BUILDING_DEFS[b];
      expect(def.levelMult.length).toBe(def.upgrades.length + 1);
      for (const up of def.upgrades) {
        expect(up.rank).toBeLessThanOrEqual(RANK_AT.length);
        expect(up.effort).toBeGreaterThan(0);
      }
      for (const rank of def.rankFor) expect(rank).toBeLessThanOrEqual(RANK_AT.length);
    }
  });

  it('has rising rank thresholds and slot ranks that end at four slots', () => {
    for (let i = 1; i < RANK_AT.length; i++) expect(RANK_AT[i]).toBeGreaterThan(RANK_AT[i - 1]!);
    expect(SLOT_RANKS).toEqual([2, 4, 6]);
    expect(slotsFor(0, 8)).toBe(0);
    expect(slotsFor(1, 1)).toBe(1);
    expect(slotsFor(1, 2)).toBe(2);
    expect(slotsFor(3, 3)).toBe(2);
    expect(slotsFor(3, 4)).toBe(3);
    expect(slotsFor(6, 5)).toBe(3);
    expect(slotsFor(6, 6)).toBe(MAX_SLOTS);
    expect(slotsFor(6, 8)).toBe(MAX_SLOTS);
  });

  it('orders the day: dusk, night, the Hollow, then dawn', () => {
    expect(HEARTH.duskAt).toBeLessThan(HEARTH.nightAt);
    expect(HEARTH.nightAt).toBeLessThan(HEARTH.hollowAt);
    expect(HEARTH.hollowAt).toBeLessThan(HEARTH.hollowGoneAt);
    expect(HEARTH.hollowGoneAt).toBeLessThan(1);
    expect(HEARTH.daySeconds % HEARTH.tickSeconds).toBe(0);
    expect(SKILL.tier2).toBeLessThan(SKILL.tier3);
  });

  it('keeps wild nodes on the grid, off the hearthstone and the store, ids in order', () => {
    const state = createHearth(1);
    WILD_NODES.forEach((n, i) => {
      expect(n.id).toBe(i);
      expect(n.x).toBeGreaterThanOrEqual(GRID.minX);
      expect(n.x).toBeLessThanOrEqual(GRID.maxX);
      expect(n.y).toBeGreaterThanOrEqual(GRID.minY);
      expect(n.y).toBeLessThanOrEqual(GRID.maxY);
      const c = HEARTHSTONE_CLEARING;
      const inClearing = n.x >= c.x && n.x < c.x + c.w && n.y >= c.y && n.y < c.y + c.h;
      expect(inClearing).toBe(false);
      const onStore =
        n.x >= STORE_SPOT.x &&
        n.x < STORE_SPOT.x + 2 &&
        n.y >= STORE_SPOT.y &&
        n.y < STORE_SPOT.y + 2;
      expect(onStore).toBe(false);
    });
    expect(state.nodes).toHaveLength(WILD_NODES.length);
  });

  it('prices everything in goods the road and the hearth can supply by then', () => {
    // What exists once each region is cleared: its loot, plus what keepers home by then make.
    const makes: Record<string, readonly string[]> = {
      twigjack: ['wood'],
      tumblemoss: ['berries', 'fibre'],
      pailican: ['tonics'],
      grubble: ['stone', 'ore'],
      kilnback: ['ingots'],
      glimmoth: [],
    };
    const known = new Set<string>(['berries', 'wood', 'stone', 'fibre']); // the meadow's own nodes
    const knownAfter: Set<string>[] = [];
    REGIONS.forEach((region, i) => {
      for (const res of Object.keys(regionLoot(region))) known.add(res);
      for (const res of makes[KEEPERS[i]!]!) known.add(res);
      knownAfter.push(new Set(known));
    });
    KEEPERS.forEach((keeper, i) => {
      for (const plan of KEEPER_DEFS[keeper].unlocks) {
        for (const res of Object.keys(BUILDING_DEFS[plan].cost)) {
          expect(knownAfter[i]!.has(res), `${plan} needs ${res} when ${keeper} arrives`).toBe(true);
        }
      }
    });
    // Gear: the first step of each piece is buyable as soon as its maker is home; later
    // steps may wait on a later keeper's goods, but never on something nobody makes.
    for (const gear of GEAR) {
      GEAR_DEFS[gear].forEach((step, level) => {
        // A step nobody is needed for (the first staff) is made in the opening, before any
        // road: it may cost only what grows at the hearth itself.
        if (!step.maker) {
          expect(level, `${gear} ${level + 1} has no maker`).toBe(0);
          for (const res of Object.keys(step.cost)) {
            expect(['berries', 'wood', 'stone', 'fibre'], `${gear} 1 needs ${res}`).toContain(res);
          }
          return;
        }
        const i = level === 0 ? KEEPERS.indexOf(step.maker) : KEEPERS.length - 1;
        for (const res of Object.keys(step.cost)) {
          expect(knownAfter[i]!.has(res), `${gear} ${level + 1} needs ${res}`).toBe(true);
        }
      });
    }
  });

  it("lets the first keeper's building be bought with the first region's loot alone", () => {
    const loot = regionLoot('highDraught');
    for (const [res, n] of Object.entries(BUILDING_DEFS.sawmill.cost)) {
      expect(loot[res as keyof typeof loot] ?? 0).toBeGreaterThanOrEqual(n);
    }
  });
});

describe('hearth lines', () => {
  const sample = {
    keeper: 'kilnback',
    blessing: 'kilnBreath',
    building: 'forge',
    job: 'smelting',
    gear: 'staff',
    days: 2,
    nights: 2,
    tier: 2,
    rank: 3,
    slots: 2,
    level: 2,
    wood: 3,
    ore: 1,
    n: 4,
    day: 5,
  };

  it('renders every line with no token left over', () => {
    for (const id of Object.keys(HEARTH_LINES) as HearthLineId[]) {
      const text = hearthLine(id, sample);
      expect(text, id).not.toMatch(/[{}]/);
      expect(text, id).not.toMatch(/undefined|NaN/);
      expect(text.length, id).toBeGreaterThan(0);
    }
  });

  it('uses the real names, never ids', () => {
    expect(hearthLine('home.hungry', sample)).toContain('Kilnback');
    expect(hearthLine('home.hungry', sample)).toContain('Kiln Breath');
    expect(hearthLine('home.built', { building: 'gardenBed' })).toMatch(/garden bed/i);
  });

  it('lists goods in plain words, singular and plural', () => {
    expect(goodsList({ wood: 12 })).toBe('12 wood');
    expect(goodsList({ berries: 1, ingots: 2 })).toMatch(/^1 berry and 2 ingots$/);
    expect(goodsList({ berries: 3, wood: 2, tonics: 1 })).toMatch(/, .* and /);
    expect(goodsList({ keeper: 'twigjack' })).toBe('nothing');
  });

  it('keeps every line short and free of jargon', () => {
    for (const [id, text] of Object.entries(HEARTH_LINES)) {
      expect(text.length, id).toBeLessThanOrEqual(120);
      expect(text, id).not.toMatch(/\b(buff|debuff|DPS|XP|cooldown|RNG)\b/i);
      expect(text, id).not.toMatch(/—/);
    }
  });
});
