/**
 * Hearth copy (rules-hearth): the homecoming report, the ledger, plan and gear names, and the
 * reasons an action is refused. Plain typed maps; `content/lines/index.ts` (another owner)
 * may fold them into `line(id, params)`. `hearthLine` below renders one with its params.
 *
 * Templates use `{name}` placeholders. Params are ids and numbers, never sentences:
 *   {keeper} {blessing} {building} {job} {gear}  → display names from the maps below
 *   {Building}                                   → the same, capitalised
 *   {craft}                                      → what the keeper named by `keeper` is good at
 *   {goods}                                      → every resource-keyed param, as "38 berries, 21 stone and 6 ingots"
 *   {Days} {nights}                              → "Two days", "a night" / "two nights"
 *   anything else                                → the param as given
 */
import {
  BLESSINGS,
  type BlessingId,
  BUILDINGS,
  type BuildingId,
  JOBS,
  type JobId,
  KEEPERS,
  type KeeperId,
  RESOURCES,
  type ResourceId,
} from '../../rules/types';

export type LineParams = Record<string, string | number>;

export const KEEPER_NAMES: Record<KeeperId, string> = {
  twigjack: 'Twigjack',
  tumblemoss: 'Tumblemoss',
  pailican: 'Pailican',
  grubble: 'Grubble',
  kilnback: 'Kilnback',
  glimmoth: 'Glimmoth',
};

export const BLESSING_NAMES: Record<BlessingId, string> = {
  galeStep: 'Gale Step',
  rootSnare: 'Root Snare',
  tideWall: 'Tide Wall',
  stoneSkin: 'Stone Skin',
  kilnBreath: 'Kiln Breath',
  chainSpark: 'Chain Spark',
};

/** Lower case, as they read mid-sentence. */
export const BUILDING_NAMES: Record<BuildingId, string> = {
  nest: 'nest',
  storeShelf: 'store',
  gardenBed: 'garden bed',
  sawmill: 'sawmill',
  still: 'still',
  quarry: 'quarry',
  forge: 'forge',
  dynamo: 'dynamo',
  mendingBench: 'mending bench',
  trough: 'trough',
};

/** One line under each plan in the build list: what it is for. */
export const PLAN_BLURBS: Record<BuildingId, string> = {
  nest: 'A bed for one keeper. A keeper with a nest wakes rested.',
  storeShelf: 'More room in the store, and a bigger pack can be stitched.',
  gardenBed: 'Tumblemoss plants berries here. Pailican can water it.',
  sawmill: 'Twigjack cuts wood here. Its bench binds your staff.',
  still: 'Pailican brews tonics here from berries.',
  quarry: 'Grubble cuts stone and ore here.',
  forge: 'Kilnback smelts ore into ingots here overnight, and tempers your staff.',
  dynamo: 'Glimmoth charges it by day. At dusk it lights the lamps around everything you built.',
  mendingBench: 'Each dawn it makes a dimmed blessing whole again.',
  trough: 'Keepers eat better here and learn their work faster.',
};

export const JOB_NAMES: Record<JobId, string> = {
  hauling: 'Hauling',
  lumber: 'Lumber',
  planting: 'Planting',
  gathering: 'Gathering',
  watering: 'Watering',
  brewing: 'Brewing',
  quarrying: 'Quarrying',
  building: 'Building',
  smelting: 'Smelting',
  kindling: 'Kindling',
  charging: 'Charging',
  nightWatch: 'Night watch',
};

/** [one, many]. */
export const RESOURCE_NAMES: Record<ResourceId, readonly [string, string]> = {
  berries: ['berry', 'berries'],
  wood: ['wood', 'wood'],
  stone: ['stone', 'stone'],
  fibre: ['fibre', 'fibre'],
  ore: ['ore', 'ore'],
  ingots: ['ingot', 'ingots'],
  tonics: ['tonic', 'tonics'],
};

/** Stock chip labels. */
export const RESOURCE_LABELS: Record<ResourceId, string> = {
  berries: 'Berries',
  wood: 'Wood',
  stone: 'Stone',
  fibre: 'Fibre',
  ore: 'Ore',
  ingots: 'Ingots',
  tonics: 'Tonics',
};

/** What each keeper grows skilled at (for the tier lines). */
export const KEEPER_CRAFT: Record<KeeperId, string> = {
  twigjack: 'the hauling paths',
  tumblemoss: 'the garden',
  pailican: 'the watering',
  grubble: 'the quarry',
  kilnback: 'the forge',
  glimmoth: 'the dynamo',
};

/** Gear names by level, index 0 is what you set out with. Keys match `GearId` in content/gear.ts. */
export const GEAR_NAMES = {
  staff: ['Untempered staff', 'Bound staff', 'Forge-lit staff I', 'Forge-lit staff II'],
  cloak: ['No cloak', 'Travelling cloak', 'Mosswoven cloak I', 'Mosswoven cloak II'],
  pack: ['Small pack', 'Roomy pack', 'Deep pack'],
} as const;

export const HEARTH_LINES = {
  // ── When you come home ─────────────────────────────────────────────────────────────
  'home.away.gained': '{Days} away. The store gained {goods}.',
  'home.away.quiet': '{Days} away. The store gained nothing.',
  'home.rest.gained': 'Morning. Overnight the store gained {goods}.',
  'home.rest.quiet': 'Morning. The store gained nothing overnight.',
  'home.used': 'Supper and work took {goods} more than came in.',
  'home.built': 'The {building} is raised.',
  'home.upgraded': 'The {building} was built up to level {level}.',
  'home.unbuilt': 'The {building} is not finished. Nobody was free to raise it.',
  'home.gear.staff1': '{keeper} finished binding your staff.',
  'home.gear.staff2': '{keeper} finished tempering your staff.',
  'home.gear.staff3': '{keeper} finished tempering your staff again.',
  'home.gear.cloak1': '{keeper} finished your travelling cloak.',
  'home.gear.cloak2': '{keeper} finished weaving moss into your cloak.',
  'home.gear.cloak3': '{keeper} finished a second weave of moss in your cloak.',
  'home.gear.pack1': '{keeper} finished stitching a roomier pack.',
  'home.gear.pack2': '{keeper} finished stitching a deep pack.',
  'home.tier2': '{blessing} rose to Tier II. {keeper} has grown skilled at {craft}.',
  'home.tier3': '{blessing} rose to Tier III. {keeper} has mastered {craft}.',
  'home.rank': 'The hearth grew warmer. It is Hearth level {rank} now.',
  'home.slot': 'A blessing slot opened at the hearthstone.',
  'home.hungry':
    '{keeper} went hungry for {nights}. {blessing} is a little dimmer until it has eaten.',
  'home.hungryMended':
    '{keeper} went hungry for {nights}. The mending bench kept {blessing} whole.',
  'home.tiredMended': '{keeper} slept on the ground. The mending bench kept {blessing} whole.',
  'home.hungryFed': '{keeper} went hungry for {nights}, and has eaten since.',
  'home.tired':
    '{keeper} has no nest and slept on the ground. {blessing} is a little dimmer until it has one.',
  'home.idle.noBuilding':
    '{keeper} had little to do. Set down the {building} plan and it will get to work.',
  'home.idle.noBuilding.short':
    '{keeper} had little to do. Its {building} plan needs {goods} more in the store.',
  'home.idle.siteFull':
    'The {building} filled up, so {keeper} stopped. Its goods need carrying to the store.',
  'home.idle.storeFull': '{keeper} had little to do. The store is full, so nothing more fits.',
  'home.idle.nothing': '{keeper} had nothing to do.',
  'home.lacks.ore': '{keeper} ran out of ore to smelt.',
  'home.lacks.berries': '{keeper} had too few berries to brew.',
  'home.waiting': 'Nobody hauled from the {building}: {goods} still waiting there.',
  'home.lampsDark.charge': 'The dynamo ran flat, so the lamps stayed dark.',
  'home.lampsDark.hungry': 'Glimmoth went hungry, so the lamps stayed dark.',
  'home.hollow.light': 'A Hollow tested the light after dark and turned back.',
  'home.hollow.lamps': 'A Hollow tested the lamps after dark and turned back.',
  'home.hollow.watch': 'A Hollow came after dark. Glimmoth kept watch and it turned back.',
  'home.hollow.snuffed':
    'A Hollow reached the {building}, outside the warm light, and snuffed {goods} waiting there.',
  'home.hollow.prowled':
    'A Hollow walked around the {building}, outside the warm light. Nothing was waiting there to lose.',
  'home.allWell': 'Everyone is fed and rested.',
  'home.nobody': 'No keeper lives here yet. The hearthstone kept its own light.',

  // ── The ledger: doing ──────────────────────────────────────────────────────────────
  'doing.hauling': 'Hauling to the store',
  'doing.foraging': 'Fetching loose wood and stone',
  'doing.lumber': 'Cutting wood, sawmill',
  'doing.planting': 'Planting, garden bed',
  'doing.gathering': 'Gathering around the hearth',
  'doing.watering': 'Watering, garden bed',
  'doing.brewing': 'Brewing, still',
  'doing.quarrying': 'Quarrying, quarry',
  'doing.building': 'Raising the {building}',
  'doing.smelting': 'Smelting, forge',
  'doing.kindling': 'Kindling the hearth',
  'doing.charging': 'Charging the dynamo',
  'doing.nightWatch': 'Keeping night watch',
  'doing.raising': 'Raising the {building}',
  'doing.crafting': 'Making your {gear}',
  'doing.supper': 'Eating supper',
  'doing.sleeping': 'Asleep in its nest',
  'doing.sleepingRough': 'Asleep on the ground',
  'doing.idle': 'Waiting by the hearthstone',

  // ── The ledger: state ──────────────────────────────────────────────────────────────
  'state.content': 'Content',
  'state.working': 'Working',
  'state.hungry': 'Hungry',
  'state.tired': 'Tired',
  'state.needsOre': 'Needs ore',
  'state.needsBerries': 'Needs berries',
  'state.siteFull': 'Site full',
  'state.idle': 'Idle: nothing to do',
  'state.waiting': 'Waiting for a {building}',
  'state.foraging': 'Foraging until it has a {building}',

  // ── The ledger: what would fix it ──────────────────────────────────────────────────
  'fix.food': 'Keep berries in the store. It eats at dusk.',
  'fix.nest': 'Build it a nest.',
  'fix.ore': 'Bring ore from the blight, or let Grubble quarry.',
  'fix.berries': 'Keep more berries in the store.',
  'fix.haul': 'Carry its goods to the store by hand, or set Twigjack to hauling.',
  'fix.plan': 'Set down the {building} plan.',
  'fix.planShort': 'The {building} plan needs {goods} more in the store.',
  'fix.raise': 'The {building} is not raised yet. Lend it a hand.',
  'fix.unpin': 'Pinned to {job}. Set it back to Auto.',
  'fix.storeFull': 'The store is full. Build up the store.',

  // ── The ledger: pin ────────────────────────────────────────────────────────────────
  'pin.auto': 'Auto',

  // ── Why an action is refused ───────────────────────────────────────────────────────
  'no.cost': 'Not enough in the store.',
  'no.locked': 'You cannot build that yet.',
  'no.rank': 'Needs Hearth level {rank}.',
  'no.limit': 'You have as many of those as the hearth can keep.',
  'no.nestLimit': 'Every keeper has a nest.',
  'no.bounds': 'That is too far from the hearth.',
  'no.blocked': 'Something is in the way.',
  'no.hearthstone': 'Leave room around the hearthstone.',
  'no.road': 'Keep the road clear.',
  'no.unknown': 'There is nothing there.',
  'no.notBuilt': 'It is not raised yet.',
  'no.alreadyBuilt': 'It is already raised.',
  'no.maxLevel': 'It is as fine as it can be.',
  'no.busy': 'That is already being worked on.',
  'no.notHome': '{keeper} does not live at your hearth yet.',
  'no.alreadyHome': '{keeper} already lives here.',
  'no.notItsJob': 'That is not work {keeper} can do.',
  'no.duplicate': 'You can carry each blessing once.',
  'no.slots': 'That slot is not open yet.',
  'no.needsBuilding': 'Needs the {building}.',
  'no.needsBuildingLevel': 'Build up the {building} first.',
  'no.nothingToGather': 'Nothing left here. It grows back.',
  'no.nothingToHaul': 'Nothing is waiting here.',
  'no.storeEmpty': 'There is no food in the store.',
  'no.supperStocked': 'Supper is in the store already.',
  'no.packNoBerries': 'Your pack has no berries.',

  // ── New since your last visit ──────────────────────────────────────────────────────
  'new.plan': 'New plan: {building}.',
  'new.slot': 'A blessing slot opened at the hearthstone.',
  'new.rank': 'Hearth level {rank}.',
  'new.tier': '{blessing} is Tier {tier} now.',
  'new.upgrades': 'Some buildings can be built up further.',

  // ── Chips ──────────────────────────────────────────────────────────────────────────
  'chip.rank': 'Hearth level {rank}',
  'chip.day': 'Day',
  'chip.dusk': 'Dusk',
  'chip.night': 'Night',
  'chip.plan': '{Building} · {goods}',
  'chip.planFree': '{Building} · free',
} as const satisfies Record<string, string>;

export type HearthLineId = keyof typeof HEARTH_LINES;

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const ROMAN = ['', 'I', 'II', 'III'];

function capitalise(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function countWord(n: number): string {
  return COUNT_WORDS[n] ?? String(n);
}

function has<T extends string>(list: readonly T[], v: unknown): v is T {
  return typeof v === 'string' && (list as readonly string[]).includes(v);
}

/** "38 berries, 21 stone and 6 ingots" from the resource-keyed params, in store order. */
export function goodsList(params: LineParams): string {
  const parts: string[] = [];
  for (const res of RESOURCES) {
    const n = params[res];
    if (typeof n !== 'number' || n === 0) continue;
    parts.push(`${n} ${RESOURCE_NAMES[res][n === 1 ? 0 : 1]}`);
  }
  if (parts.length === 0) return 'nothing';
  if (parts.length === 1) return parts[0]!;
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

function resolve(token: string, params: LineParams): string {
  const v = params[token];
  switch (token) {
    case 'goods':
      return goodsList(params);
    case 'keeper':
      return has(KEEPERS, v) ? KEEPER_NAMES[v] : String(v);
    case 'blessing':
      return has(BLESSINGS, v) ? BLESSING_NAMES[v] : String(v);
    case 'building':
      return has(BUILDINGS, v) ? BUILDING_NAMES[v] : String(v);
    case 'Building': {
      const b = params.building;
      return capitalise(has(BUILDINGS, b) ? BUILDING_NAMES[b] : String(b));
    }
    case 'job':
      return has(JOBS, v) ? JOB_NAMES[v].toLowerCase() : String(v);
    case 'craft': {
      const k = params.keeper;
      return has(KEEPERS, k) ? KEEPER_CRAFT[k] : String(k);
    }
    case 'gear': {
      const names = (GEAR_NAMES as Record<string, readonly string[]>)[String(v)];
      const level = typeof params.level === 'number' ? params.level : 0;
      return (names?.[level] ?? String(v)).toLowerCase().replace(/ i+$/, '');
    }
    case 'Days': {
      const n = typeof params.days === 'number' ? params.days : 0;
      return `${capitalise(countWord(n))} ${n === 1 ? 'day' : 'days'}`;
    }
    case 'nights': {
      const n = typeof v === 'number' ? v : 1;
      return n === 1 ? 'a night' : `${countWord(n)} nights`;
    }
    case 'tier':
      return typeof v === 'number' ? (ROMAN[v] ?? String(v)) : String(v);
    default:
      return v === undefined ? `{${token}}` : String(v);
  }
}

/** Render one hearth line. Unknown placeholders are left in braces so tests can catch them. */
export function hearthLine(id: HearthLineId, params: LineParams = {}): string {
  return HEARTH_LINES[id].replace(/\{(\w+)\}/g, (_, token: string) => resolve(token, params));
}

/** Registry pickup (content/lines/index.ts globs for `LINES`). */
export const LINES: Record<string, string> = HEARTH_LINES;
