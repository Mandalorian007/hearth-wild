/** Helpers shared by the hearth tests. Not used by the game. */
import { HEARTH_LINES, hearthLine } from '../../content/lines/hearth';
import { type BuildingId, type KeeperId, RESOURCES, type ResourceId, type Stock } from '../types';
import { addKeeper, addLoot, haulByHand, helpBuild, placePlan, planCost } from './actions';
import { planShortfall } from './advice';
import { createHearth, DAY, nestOf, takeOut, zeroStock } from './core';
import { suggestSpot } from './selectors';
import { drainEvents, stepHearth } from './sim';
import type { BuildingState, HearthEvent, HearthState, HomecomingReport } from './types';

/** A hearth with these keepers home and this in the store, events drained. */
export function home(
  keepers: readonly KeeperId[] = [],
  stock: Partial<Stock> = {},
  seed = 1,
): HearthState {
  const state = createHearth(seed);
  addLoot(state, stock);
  for (const k of keepers) addKeeper(state, k);
  drainEvents(state);
  return state;
}

/** Pay for, place and fully raise a building (resources are conjured, rank limits lifted). */
export function build(state: HearthState, kind: BuildingId, at?: { x: number; y: number }) {
  if (!state.plans.includes(kind)) state.plans.push(kind);
  addLoot(state, planCost(state, kind));
  const spot = at ?? suggestSpot(state, kind);
  if (!spot) throw new Error(`no room for ${kind}`);
  const rank = state.rank;
  state.rank = 99;
  const res = placePlan(state, kind, spot.x, spot.y);
  state.rank = rank;
  if (!res.ok) throw new Error(`could not place ${kind}: ${res.reason}`);
  helpBuild(state, res.uid, 9999);
  return state.buildings.find((b) => b.uid === res.uid) as BuildingState;
}

/** Give every keeper a nest and mark them rested, as after a good night. */
export function nestAll(state: HearthState): void {
  for (const k of state.keepers) {
    if (!nestOf(state, k.id)) build(state, 'nest');
    k.rested = true;
  }
}

/** Step whole seconds, returning every event. */
export function run(state: HearthState, seconds: number): HearthEvent[] {
  const events: HearthEvent[] = [];
  for (let i = 0; i < seconds; i++) stepHearth(state, 1, events);
  return events;
}

/** Step until the clock reads `fraction` of a day (the next time it does). */
export function runTo(state: HearthState, fraction: number): HearthEvent[] {
  const target = Math.round(DAY * fraction) % DAY;
  const events: HearthEvent[] = [];
  do stepHearth(state, 1, events);
  while (state.time !== target);
  return events;
}

export function days(state: HearthState, n: number): HearthEvent[] {
  return run(state, n * DAY);
}

/** Carry everything in by hand and empty the store of one resource, so work never backs up. */
export function clear(state: HearthState, res: ResourceId): void {
  for (const b of state.buildings) while (haulByHand(state, b.uid).ok) {}
  takeOut(state, res, state.stock[res]);
  drainEvents(state);
}

/** Everything waiting at worksites, by resource. */
export function waitingAll(state: HearthState): Stock {
  const w = zeroStock();
  for (const b of state.buildings) for (const res of RESOURCES) w[res] += b.waiting[res];
  return w;
}

/**
 * The books: nothing is ever negative, the store holds exactly what went in minus what
 * came out, and worksites hold exactly what was made minus what was carried off or snuffed
 * (goods on a hauler's back count as carried off). Returns a list of problems (empty = fine).
 */
export function auditBooks(state: HearthState): string[] {
  const problems: string[] = [];
  const waiting = waitingAll(state);
  const t = state.tally;
  for (const res of RESOURCES) {
    if (state.stock[res] < 0) problems.push(`${res} stock is ${state.stock[res]}`);
    if (!Number.isInteger(state.stock[res])) problems.push(`${res} stock is not whole`);
    if (state.stock[res] !== t.into[res] - t.out[res]) problems.push(`${res} store books off`);
    if (waiting[res] !== t.made[res] - t.taken[res] - t.snuffed[res]) {
      problems.push(`${res} worksite books off`);
    }
  }
  for (const b of state.buildings) {
    for (const res of RESOURCES) if (b.waiting[res] < 0) problems.push(`${b.kind} ${res} < 0`);
    if (b.charge < 0) problems.push('dynamo charge < 0');
  }
  for (const n of state.nodes) if (n.amount < 0 || n.amount > n.max) problems.push('node off');
  if (state.pack.berries < 0 || state.pack.tonics < 0) problems.push('pack < 0');
  return problems;
}

function countEvents(events: readonly HearthEvent[], type: HearthEvent['type']): number {
  return events.filter((e) => e.type === type).length;
}

/**
 * Check a homecoming report says only true things: its numbers match the difference
 * between the store before and after, and every line is backed by events or by the state
 * of the hearth right now. Returns a list of problems (empty = truthful).
 */
export function auditReport(report: HomecomingReport, before: Stock, state: HearthState): string[] {
  const problems: string[] = [];
  const say = (p: string) => problems.push(p);
  const ev = report.events;
  for (const res of RESOURCES) {
    if (report.delta[res] !== state.stock[res] - before[res]) say(`delta.${res} is wrong`);
  }
  if (report.toDay !== state.day) say('toDay is wrong');
  const n = (id: string) => report.lines.filter((l) => l.id === id).length;
  const headline = report.lines[0];
  if (!headline) return ['no lines'];
  const anyGain = RESOURCES.some((res) => report.delta[res] > 0);
  const anyLoss = RESOURCES.some((res) => report.delta[res] < 0);
  const prefix = report.kind === 'away' ? 'home.away' : 'home.rest';
  if (headline.id !== `${prefix}.${anyGain ? 'gained' : 'quiet'}`) say('wrong headline');
  if (report.kind === 'away' && headline.params.days !== report.toDay - report.fromDay) {
    say('days is wrong');
  }
  for (const res of RESOURCES) {
    const gained = headline.params[res] ?? 0;
    if (gained !== Math.max(0, report.delta[res])) say(`headline ${res} is wrong`);
  }
  const used = report.lines.find((l) => l.id === 'home.used');
  if (Boolean(used) !== anyLoss) say('used line presence is wrong');
  if (used) {
    for (const res of RESOURCES) {
      if ((used.params[res] ?? 0) !== Math.max(0, -report.delta[res])) say(`used ${res} wrong`);
    }
  }
  if (n('home.built') !== countEvents(ev, 'built')) say('built lines do not match events');
  if (n('home.upgraded') !== countEvents(ev, 'upgraded')) say('upgraded lines do not match');
  if (n('home.rank') !== countEvents(ev, 'rankRose')) say('rank lines do not match');
  if (n('home.slot') !== countEvents(ev, 'slotOpened')) say('slot lines do not match');
  if (n('home.tier2') + n('home.tier3') !== countEvents(ev, 'tierRose')) say('tier lines off');
  const gearLines = report.lines.filter((l) => l.id.startsWith('home.gear.')).length;
  if (gearLines !== countEvents(ev, 'gearFinished')) say('gear lines do not match');

  for (const line of report.lines) {
    const p = line.params;
    const keeper = state.keepers.find((k) => k.id === p.keeper);
    switch (line.id) {
      case 'home.hungry':
        if (!keeper || keeper.fed) say(`${p.keeper} is said to be hungry but is fed`);
        if (
          p.nights !== ev.filter((e) => e.type === 'wentHungry' && e.keeper === p.keeper).length
        ) {
          say('hungry nights wrong');
        }
        break;
      case 'home.hungryFed':
        if (!keeper?.fed) say(`${p.keeper} is said to have eaten since but is hungry`);
        break;
      case 'home.tired':
        if (!keeper || keeper.rested || nestOf(state, keeper.id)) say(`${p.keeper} is not tired`);
        break;
      case 'home.unbuilt':
        if (!state.buildings.some((b) => b.kind === p.building && !b.built)) say('unbuilt wrong');
        break;
      case 'home.idle.noBuilding':
      case 'home.idle.noBuilding.short': {
        const kind = p.building as BuildingId;
        if (state.buildings.some((b) => b.kind === kind)) {
          say(`${kind} is said to be missing but is set down`);
        }
        // "Set it down" only when the store can pay; otherwise exactly what it lacks.
        const short = planShortfall(state, kind);
        if (line.id === 'home.idle.noBuilding') {
          if (short) say(`${kind} is advised but the store cannot pay for it`);
        } else {
          if (!short) say(`${kind} is said to be short but the store can pay`);
          for (const res of RESOURCES) {
            if ((p[res] ?? 0) !== (short?.[res] ?? 0)) say(`${kind} shortfall of ${res} wrong`);
          }
        }
        break;
      }
      case 'home.waiting': {
        const waiting = zeroStock();
        for (const b of state.buildings) {
          if (b.kind === p.building) for (const res of RESOURCES) waiting[res] += b.waiting[res];
        }
        for (const res of RESOURCES) if ((p[res] ?? 0) !== waiting[res]) say('waiting wrong');
        break;
      }
      case 'home.hollow.snuffed': {
        const lost = zeroStock();
        for (const e of ev) {
          if (e.type !== 'hollow' || e.outcome !== 'snuffed' || e.kind !== p.building) continue;
          for (const res of RESOURCES) lost[res] += e.lost[res] ?? 0;
        }
        for (const res of RESOURCES) if ((p[res] ?? 0) !== lost[res]) say('snuffed wrong');
        break;
      }
      case 'home.hollow.light':
      case 'home.hollow.lamps':
      case 'home.hollow.watch': {
        const outcome = line.id.slice('home.hollow.'.length);
        const nights = ev.filter((e) => e.type === 'hollow' && e.outcome === outcome).length;
        if (p.nights !== nights) say(`${line.id} nights wrong`);
        break;
      }
      case 'home.lampsDark.charge':
      case 'home.lampsDark.hungry': {
        const reason = line.id.slice('home.lampsDark.'.length);
        const nights = ev.filter((e) => e.type === 'lampsDark' && e.reason === reason).length;
        if (p.nights !== nights) say(`${line.id} nights wrong`);
        break;
      }
      case 'home.allWell':
        if (state.keepers.some((k) => !k.fed || !k.rested)) say('all is not well');
        if (report.lines.some((l) => l.tone === 'care')) say('allWell beside a care line');
        break;
      case 'home.nobody':
        if (state.keepers.length > 0) say('somebody is home');
        break;
      default:
        break;
    }
    if (!(line.id in HEARTH_LINES)) say(`unknown line ${line.id}`);
    const text = hearthLine(line.id, p);
    if (/[{}]|undefined|NaN/.test(text)) say(`line does not render: ${text}`);
  }
  // Nothing bad is left unsaid.
  for (const k of state.keepers) {
    const wentHungry = ev.some((e) => e.type === 'wentHungry' && e.keeper === k.id);
    if (
      !k.fed &&
      wentHungry &&
      !report.lines.some((l) => l.id === 'home.hungry' && l.params.keeper === k.id)
    ) {
      say(`${k.id} is hungry and the report does not say so`);
    }
  }
  if (
    ev.some((e) => e.type === 'hollow' && e.outcome === 'snuffed') &&
    n('home.hollow.snuffed') === 0
  ) {
    say('goods were snuffed and the report does not say so');
  }
  return problems;
}
