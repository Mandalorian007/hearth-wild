/**
 * Nothing is shown before it works (D-054). The rules decide what exists at the hearth; this
 * is the one answer the scenes ask before they draw a control, a counter, a slot or a key hint.
 * A thing that is not shown yet is not drawn at all (no greyed-out promise), and the scene
 * greets it with a `showMoment` the first time the answer turns true.
 *
 * Pure, and safe to call every frame: one table lookup and a few reads, no allocation.
 */

import { GEAR_DEFS } from '../../content/gear';
import { GEAR, type GearId, MAX_SLOTS, RESOURCES, type ResourceId } from '../types';
import { supperNeed } from './actions';
import { keeperOf } from './core';
import type { HearthState } from './types';

export type ShownThing =
  /** A good's counter, in the store and anywhere else it is counted (the tonics row). */
  | `goods:${ResourceId}`
  /** The Plans button and page. */
  | 'plans'
  /** The Ledger button and page. */
  | 'ledger'
  /** Blessing slot n on the bar, from 0. */
  | `slot:${number}`
  /** The pack chip at home ("For the road: n of m"). */
  | 'pack'
  /** The key hint for a bite at home. */
  | 'bite'
  /** A gear row. */
  | `gear:${GearId}`;

type Rule = (state: HearthState) => boolean;

const anyoneHome: Rule = (state) => state.keepers.length > 0;
const heldFood: Rule = (state) => state.seen.includes('berries') || state.seen.includes('tonics');

/** There is something a bite at home may eat: a tonic, or a berry that is not supper. */
const canBite: Rule = (state) =>
  state.stock.tonics + state.pack.tonics > 0 ||
  state.stock.berries + state.pack.berries > supperNeed(state);

/** A gear row is shown once it has been made or is being made, or its next maker is home. */
function gearRule(gear: GearId): Rule {
  return (state) => {
    const level = state.gear[gear];
    if (level > 0) return true;
    for (let i = 0; i < state.gearQueue.length; i++) {
      if (state.gearQueue[i]!.gear === gear) return true;
    }
    const next = GEAR_DEFS[gear][level];
    if (!next) return false;
    if (next.maker !== null) return keeperOf(state, next.maker) !== null;
    // A piece nobody makes (the first staff, bound by the traveller's own hands): once the
    // store has held each good it costs.
    for (const res in next.cost) if (!state.seen.includes(res as ResourceId)) return false;
    return true;
  };
}

const RULES = new Map<string, Rule>([
  ['plans', anyoneHome],
  ['ledger', anyoneHome],
  ['pack', heldFood],
  ['bite', canBite],
]);
// A good is counted once the store has ever held it: tonics appear with the first tonic brewed.
for (const res of RESOURCES) RULES.set(`goods:${res}`, (state) => state.seen.includes(res));
// A slot is shown when the hearth has opened it and a keeper is home to bless it.
for (let i = 0; i < MAX_SLOTS; i++) {
  RULES.set(`slot:${i}`, (state) => i < state.slots && state.keepers.length > 0);
}
for (const gear of GEAR) RULES.set(`gear:${gear}`, gearRule(gear));

/** Every thing `shown` answers for, in a fixed order (tests and dev tools walk it). */
export const SHOWN_THINGS: readonly ShownThing[] = [...RULES.keys()] as ShownThing[];

/** Should the scene draw this thing yet? False for anything the rules do not know. */
export function shown(state: HearthState, thing: ShownThing): boolean {
  const rule = RULES.get(thing);
  return rule ? rule(state) : false;
}
