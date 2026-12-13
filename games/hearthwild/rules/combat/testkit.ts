/** Shared helpers for the combat tests (not shipped: imported by `*.test.ts` only). */
import type { HollowKind } from '../../content/enemies';
import type { StageDef } from '../../content/regions';
import type { BlessingId, CarriedBlessing, DestinationId, ExpeditionKit, Tier } from '../types';
import { botInput, createBot } from './bot';
import { spawnHollow } from './core';
import { createCombat, NO_INPUT, stepCombat } from './sim';
import type { CombatEvent, CombatInput, CombatState, Hollow } from './types';

export const DT = 1 / 60;

/** An empty field whose one far-off encounter never wakes. */
export function arena(
  destination: DestinationId = 'highDraught',
  over: Partial<StageDef> = {},
): StageDef {
  return {
    id: 'test-1',
    destination,
    // Not the road's first glade: that one has gentler teaching rules of its own.
    index: 1,
    ground: 'glade',
    width: 3000,
    height: 1700,
    start: { x: 1000, y: 850 },
    exit: { x: 2900, y: 850 },
    obstacles: [],
    brambles: [],
    puddles: [],
    encounters: [{ x: 2990, y: 1690, radius: 1, waves: [[]] }],
    nodes: [],
    hints: [],
    maxAttackers: 4,
    restless: 1e9,
    ...over,
  };
}

export function carry(blessing: BlessingId, tier: Tier = 1, dimmed = false): CarriedBlessing {
  return { blessing, tier, dimmed };
}

export function kit(
  loadout: (CarriedBlessing | null)[] = [],
  over: Partial<ExpeditionKit> = {},
): ExpeditionKit {
  return { maxFlame: 100, staffLevel: 0, loadout, berries: 4, tonics: 0, ...over };
}

/** A quiet field with no regional twist. */
export function setup(
  loadout: (CarriedBlessing | null)[] = [],
  over: Partial<ExpeditionKit> = {},
): CombatState {
  const s = createCombat(arena(), kit(loadout, over), 7);
  s.twist = null;
  return s;
}

/** A Hollow that stands where it is put and never attacks (offsets from the traveller). */
export function dummy(
  s: CombatState,
  dx: number,
  dy = 0,
  kind: HollowKind = 'stalker',
  hp = 1000,
): Hollow {
  const h = spawnHollow(s, kind, s.traveller.x + dx, s.traveller.y + dy, 0);
  h.speed = 0;
  h.pause = 1e9;
  h.hp = hp;
  h.maxHp = hp;
  h.state = 'approach';
  return h;
}

/** A real Hollow, ready to attack as soon as it has risen. */
export function foe(s: CombatState, kind: HollowKind, dx: number, dy = 0): Hollow {
  const h = spawnHollow(s, kind, s.traveller.x + dx, s.traveller.y + dy, 0);
  h.pause = 0;
  return h;
}

export function input(over: Partial<CombatInput> = {}): CombatInput {
  return { ...NO_INPUT, ...over };
}

/** Step for `seconds`, collecting every event. `first` is used for the first step only. */
export function run(
  s: CombatState,
  seconds: number,
  held: Partial<CombatInput> = {},
  first: Partial<CombatInput> = {},
): CombatEvent[] {
  const out: CombatEvent[] = [];
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const inp = i === 0 ? input({ ...held, ...first }) : input(held);
    for (const e of stepCombat(s, inp, DT)) out.push(e);
  }
  return out;
}

/** Step until an event of this type appears (or `limit` seconds pass). Returns all events seen. */
export function runUntil(
  s: CombatState,
  type: CombatEvent['type'],
  limit = 20,
  held: Partial<CombatInput> = {},
): CombatEvent[] {
  const out: CombatEvent[] = [];
  const inp = input(held);
  for (let t = 0; t < limit; t += DT) {
    let found = false;
    for (const e of stepCombat(s, inp, DT)) {
      out.push(e);
      if (e.type === type) found = true;
    }
    if (found) return out;
  }
  throw new Error(`no ${type} event within ${limit}s`);
}

export function ofType<T extends CombatEvent['type']>(
  events: CombatEvent[],
  type: T,
): Extract<CombatEvent, { type: T }>[] {
  return events.filter((e) => e.type === type) as Extract<CombatEvent, { type: T }>[];
}

/** Play a stage with the bot, keeping every event and checking each telegraph as it appears. */
export function playWithBot(stage: StageDef, k: ExpeditionKit, seed: number, limit = 420) {
  const s = createCombat(stage, k, seed);
  const bot = createBot(seed);
  const events: CombatEvent[] = [];
  let shortestBasic = Number.POSITIVE_INFINITY;
  let shortestHeavy = Number.POSITIVE_INFINITY;
  let sawRingReturn = false;
  while (s.time < limit && s.status !== 'left' && s.status !== 'fell' && s.status !== 'choice') {
    for (const e of stepCombat(s, botInput(bot, s), 1 / 30)) events.push(e);
    if (s.status === 'ringReturn') sawRingReturn = true;
    for (const tg of s.telegraphs) {
      if (tg.heavy) shortestHeavy = Math.min(shortestHeavy, tg.duration);
      else shortestBasic = Math.min(shortestBasic, tg.duration);
    }
  }
  return { s, events, shortestBasic, shortestHeavy, sawRingReturn };
}
