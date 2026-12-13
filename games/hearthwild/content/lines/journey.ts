/**
 * Copy for the journey: the map, the homecoming page, the last page and the cover's "where you
 * are" (journey workstream). Only what `ui.ts`, `story.ts` and `hearth.ts` do not already say.
 *
 * `journeyLine(id, params)` fills `{keeper}`, `{blessing}`, `{building}`, `{place}` and
 * `{goods}` from ids, the way `hearthLine` does for the hearth's own report.
 */
import { BLESSINGS, BUILDINGS, type DestinationId, KEEPERS } from '../../rules/types';
import { BLESSING_NAMES, BUILDING_NAMES, goodsList, KEEPER_NAMES, type LineParams } from './hearth';
import { UI } from './ui';

export const JOURNEY = {
  // ── map ────────────────────────────────────────────────────────────────────────────────
  'journey.map.back': 'Back to the hearth',
  'journey.map.road': 'Stops on the road',
  'journey.map.state.freed': 'Freed. {keeper} is home.',
  'journey.map.state.next': 'The road leads here.',
  'journey.map.state.keeperWaits': 'The Warden is broken. {keeper} is still waiting.',
  'journey.map.state.locked': 'The road does not reach here yet. First free {place}.',
  // The map opened before the first day at the hearth is done (only a dev route gets here).
  'journey.map.state.lockedFirstDay':
    'The road does not open yet. First finish your first day at the hearth.',
  'journey.map.state.lockedRingworks':
    'The road does not reach here yet. First bring all six keepers home.',
  'journey.map.state.lastPage': 'The rings are broken. The last page is waiting.',
  'journey.map.state.ended': 'The book has been read to its end.',
  // What "Turn back the page" does, said before it is pressed.
  'journey.map.ended.turnBack':
    'Turn back the last page to choose again. Your hearth and its keepers stay as they are.',
  'journey.map.badge.read': 'Read',
  'journey.map.badge.freed': 'Freed',
  'journey.map.badge.next': 'Next',
  'journey.map.badge.locked': 'Not yet',
  'journey.map.badge.here': 'You are here',
  'journey.map.sub': '{element} · Held by Warden {warden}',
  'journey.map.sub.freed': '{element} · Warden {warden} is broken',
  'journey.map.sub.ringworks': 'The end of the road',
  'journey.map.keeper.waiting': '{keeper} is held here. Bring it home and it lends you {blessing}.',
  'journey.map.keeper.home': '{keeper} lends you {blessing}.',
  'journey.map.ringworks.who': 'The Ringwright, and six stolen rings.',
  'journey.map.stage': 'Next: stage {stage} of {total}, {ground}.',
  'journey.map.stage.again': 'Walk it again to gather goods and Light.',
  'journey.map.ground.glade': 'a glade',
  'journey.map.ground.warden': 'the Warden’s ground',
  'journey.map.ground.finale': 'the Ringwright',
  'journey.map.teach.highDraught':
    'You learn the sidestep, eating on the road, and your first Warden.',
  'journey.map.teach.greenwake': 'Brambles slow you. Gale Step crosses them. Flits come in swarms.',
  'journey.map.teach.lowFens': 'Standing water, and the Wick. Snuff its cold light first.',
  'journey.map.teach.shalefall': 'Brutes and plated Hollows. A shell has to be cracked.',
  'journey.map.teach.cinderSteps': 'Mixed packs. The ground burns where attacks land.',
  'journey.map.teach.stormfield': 'Mixed packs. Broken Hollows discharge.',
  'journey.map.teach.ringworks': 'Everything the road has taught you, then the Ringwright.',
  'journey.map.carry': 'You carry',
  'journey.map.carry.flame': 'Flame {flame}',
  'journey.map.carry.pack': 'Pack: {goods}',
  'journey.map.carry.packEmpty': 'Pack empty. Fill it at the store first.',
  'journey.map.carry.noBlessing': 'No blessing yet. The first keeper lends one.',
  // A slot with a blessing waiting for it at home: name the blessing.
  'journey.map.carry.emptySlot': 'An empty slot. Set {blessing} in it at the hearthstone.',
  'journey.map.carry.emptySlots': '{n} empty slots. Set blessings in them at the hearthstone.',
  // A slot with nothing to put in it yet: say what will fill it.
  'journey.map.carry.openSlot':
    'An open slot. The next keeper you bring home lends a blessing for it.',
  'journey.map.carry.openSlots':
    '{n} open slots. Each keeper you bring home lends a blessing for one.',
  'journey.map.carry.dimmed': '{blessing} {tier}, dimmed',
  'journey.map.carry.dimmedFrom': '{blessing} {tier}, dimmed from {full}',
  // Under "You carry" when a carried blessing is dimmed: why, what it costs, what undoes it.
  'journey.map.dimmed.hungry':
    '{blessing} is dimmed: {keeper} went hungry. It casts at tier {tier}, not {full}, until {keeper} eats.',
  'journey.map.dimmed.tired':
    '{blessing} is dimmed: {keeper} slept on the ground. It casts at tier {tier}, not {full}, until {keeper} sleeps in a nest.',
  'journey.map.dimmed.hungry.low':
    '{blessing} is dimmed: {keeper} went hungry. Tier I cannot go lower, so it costs nothing yet. It clears when {keeper} eats.',
  'journey.map.dimmed.tired.low':
    '{blessing} is dimmed: {keeper} slept on the ground. Tier I cannot go lower, so it costs nothing yet. It clears when {keeper} sleeps in a nest.',
  'journey.map.dimmed.many':
    '{n} blessings are dimmed: their keepers went hungry or slept on the ground. Each casts one tier lower (never below I) until its keeper is cared for.',
  'journey.map.carry.blessing': '{blessing} {tier}',
  // `{back}` and `{fell}` are today plus the days away (`awayDays`), as the hearth will show them.
  // A fall is not a quicker way home: it says what the fall costs.
  'journey.map.away':
    'It is Day {today}. You come home on Day {back}, or Day {fell} if you fall. A fall starts its stage again.',
  // Shown until the first keeper is home: the two words the road is about, once each.
  'journey.map.gloss':
    'A keeper is a creature that lives and works at your hearth. Its blessing is a power you call in a fight.',
  'journey.map.lastPage': 'Turn to the last page',
  'journey.map.pick': 'Pick a stop on the road',
  'journey.map.keys': 'Move along the road',
  // The same hint with a finger in use: no key to name.
  'journey.map.touch': 'Tap a stop on the road',

  // ── homecoming ─────────────────────────────────────────────────────────────────────────
  'journey.home.keeper': '{keeper} came home with you from {place}.',
  'journey.home.home': 'You are home from {place}.',
  'journey.home.fell': 'Your lantern guttered in {place}. You woke by the hearthstone.',
  'journey.home.retreat': 'You walked home early from {place}.',
  // Home from the Ringworks with the last page read: the story is finished, the play is not.
  'journey.home.ended': 'The book is read to its end. Your hearth goes on.',
  'journey.home.after':
    'The story is told. Tend the hearth as long as you like. The road sign can turn the last page back, to choose again.',
  'journey.home.brought.both': 'You carried in {goods} and {light} Light.',
  'journey.home.brought.goods': 'You carried in {goods}.',
  'journey.home.brought.light': 'You carried in {light} Light.',
  'journey.home.brought.nothing': 'You carried nothing in.',
  'journey.home.title.fell': 'You fell on the road',
  // The day numbers are the ones the hearth shows ("Day 6"); the report line below says how long.
  'journey.home.days': 'You left on Day {from}. It is the morning of Day {to}.',
  'journey.home.days.fell':
    'You left on Day {from} and woke on the morning of Day {to}. A fall ends the road a day early. You keep what you gathered.',
  'journey.home.kept': 'Everything you gathered came home with you.',
  'journey.home.resume':
    'Stages you cleared stay cleared. Stage {stage} of {total} starts again from its beginning.',
  'journey.home.resume.keeper': 'The Warden stays broken. {keeper} is still waiting in its meadow.',
  'journey.home.lightGloss':
    'Light comes from broken Hollows. It warms the hearth and raises your Hearth level.',
  'journey.home.firstKeeper':
    'A keeper lives and works at your hearth. A blessing is a power it lends you for the fight.',
  'journey.home.left': 'The store is full: {goods} did not fit.',
  'journey.home.while': 'While you were away',
  'journey.home.more': 'And {n} more like these. The keeper ledger at the hearth lists them all.',
  'journey.home.newKeeper': 'A new keeper at the hearth',
  'journey.home.blessing': '{blessing}: {blurb}.',
  'journey.home.slot': 'A blessing slot opened at the hearthstone.',
  'journey.home.rank': 'Hearth level {rank}',
  // Under the report's head: how warm the hearth is, and what on this road warmed it.
  'journey.home.warmth': 'Warmth {have} of {need} for Hearth level {next}.',
  'journey.home.warmth.top': 'Warmth {have}. The hearth is as warm as it gets.',
  'journey.home.warmth.light': 'The Light you carried in added {light}.',
  'journey.home.warmth.keeper': '{keeper} living here added {n}.',
  'journey.home.warmth.both':
    'The Light you carried in added {light}. {keeper} living here added {n}.',
  'journey.home.warmth.how': 'Light you carry home, keepers, buildings and gear raise it.',
  'journey.home.nextTitle': 'What to do next',

  'journey.next.slot': 'Set {blessing} in the empty slot at the hearthstone.',
  'journey.next.nest': '{keeper} needs a nest. Open your plans and set one down.',
  'journey.next.nestThenSlot':
    '{keeper} needs a nest first. Then set {blessing} at the hearthstone.',
  'journey.next.build': 'Put a keeper to building, so the {building} gets raised.',
  'journey.next.food': 'Bring in more berries. Supper comes first.',
  'journey.next.plan': 'Set down the {building} plan, so {keeper} has work.',
  'journey.next.haul': 'Carry the goods from the {building} to the store.',
  'journey.next.store': 'Build up the store, so more fits.',
  'journey.next.ore': 'Bring ore home for the forge.',
  'journey.next.light': 'Keep the {building} inside the warm light.',
  'journey.next.pack': 'Fill your pack at the store before you set out.',
  'journey.next.road': 'The road leads to {place}. Open the map when you are ready.',
  // After a walk home (or a fall) from the meadow: the Warden is broken and the keeper waits.
  'journey.next.keeperWaits': 'Open the map and set out for {place} to bring {keeper} home.',
  // Home from the Ringworks without choosing: the road leads nowhere new, only to the choice.
  'journey.next.lastPage': 'The last page is waiting. Open the map when you are ready to choose.',
  'journey.next.tend': 'Tend the hearth. It is yours.',

  // ── the last page ──────────────────────────────────────────────────────────────────────
  'journey.ending.mend.then': 'The Hollow wakes. The valley’s hearths light again.',
  'journey.ending.keep.then': 'Your lantern turns cold. You stand alone with seven rings.',
  'journey.ending.note': 'Your hearth is kept either way. You can turn back this page later.',
  'journey.ending.keys': 'Move to an answer',
  'journey.ending.choose': 'Choose it',
  'journey.ending.touch': 'Tap an answer',

  // ── the story reader's last button, by where the chapter leads ─────────────────────────
  'journey.story.home': 'Back to the hearth',
  'journey.ending.back': 'Not yet. Back to the hearth',

  // ── the cover ──────────────────────────────────────────────────────────────────────────
  'journey.title.where': 'Chapter {chapter} · {place}',
  'journey.title.keepers.none': 'No keeper home yet',
  'journey.title.keepers.one': 'One keeper home',
  'journey.title.keepers.many': '{count} keepers home',
  'journey.title.keepers.all': 'All six keepers home',
  'journey.title.ended.mend': 'The ring is mended',
  'journey.title.ended.keep': 'A seventh ring',
  'journey.title.lastPage': 'The last page',
  'journey.title.onRoad': 'On the road in {place}',
} as const;

export type JourneyLineId = keyof typeof JOURNEY;

const COUNT_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const ROMAN = ['', 'I', 'II', 'III'];

const has = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === 'string' && (list as readonly string[]).includes(v);

const isPlace = (v: unknown): v is DestinationId =>
  typeof v === 'string' && `ui.region.${v}.inline` in UI;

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
    case 'place': {
      const p = v ?? params.destination;
      return isPlace(p) ? UI[`ui.region.${p}.inline`] : String(p);
    }
    case 'count':
      return typeof v === 'number' ? (COUNT_WORDS[v] ?? String(v)) : String(v);
    case 'tier':
      return typeof v === 'number' ? (ROMAN[v] ?? String(v)) : String(v);
    default:
      return v === undefined ? `{${token}}` : String(v);
  }
}

/** Render a journey line. Unknown placeholders stay in braces so tests can catch them. */
export function journeyLine(id: JourneyLineId, params: LineParams = {}): string {
  const text = JOURNEY[id].replace(/\{(\w+)\}/g, (_, token: string) => resolve(token, params));
  // A sentence that starts with a place reads "The Low Fens", not "the Low Fens".
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const isJourneyLine = (id: string): id is JourneyLineId => id in JOURNEY;

/** Registry pickup (content/lines/index.ts globs for `LINES`). */
export const LINES: Record<string, string> = JOURNEY;
