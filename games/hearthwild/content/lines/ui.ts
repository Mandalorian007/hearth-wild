/**
 * Interface copy (contract C7, story-audio): menus, settings, panel labels, the heads-up
 * chips, and the names and blurbs of the book's cast (keepers, blessings, elements, regions,
 * Wardens) taken from the pitch (ch. 5 and ch. 10).
 *
 * Plain words, sentence case, short. No word the pitch does not use: the flame is a flame,
 * not a number; a blessing is "ready", it has no timer name.
 *
 * Not here (owned by other line modules): the ledger's job and state words, resource and
 * building names and homecoming report sentences (`hearth.ts`), and Hollow names and combat
 * events (`combat.ts`).
 */
import type { BlessingId, ElementId, KeeperId, RegionId } from '../../rules/types';

export const UI = {
  // ------------------------------------------------------------------ title
  'ui.title.name': 'Hearthwild',
  'ui.title.tagline': 'A picture book by the hearth',
  'ui.title.new': 'New story',
  'ui.title.continue': 'Continue',
  'ui.title.continue.where': 'Chapter {chapter} · {place}',
  'ui.title.howto': 'How to play',
  'ui.title.settings': 'Settings',
  'ui.title.turnBack': 'Turn back the page',
  'ui.title.edition': 'Edition {edition}',
  'ui.title.newConfirm.title': 'Begin a new story?',
  'ui.title.newConfirm.body': 'Your hearth and everything in it will be put away for good.',
  'ui.title.newConfirm.yes': 'Begin again',
  'ui.title.newConfirm.no': 'Keep my hearth',
  'ui.title.noGpu.title': 'This book needs WebGPU',
  'ui.title.noGpu.body':
    'Your browser cannot draw these pages yet. Try a current desktop Chrome, Edge or Safari.',

  // ------------------------------------------------------------------ common buttons
  'ui.common.back': 'Back',
  'ui.common.close': 'Close',
  'ui.common.next': 'Turn the page',
  'ui.common.skip': 'Skip',
  'ui.common.done': 'Done',
  'ui.common.yes': 'Yes',
  'ui.common.no': 'No',
  'ui.common.hold': 'Hold {key}',
  'ui.common.press': 'Press {key}',
  'ui.common.saved': 'Saved',

  // ------------------------------------------------------------------ pause and settings
  'ui.pause.title': 'The book is closed for a moment',
  'ui.pause.resume': 'Back to the book',
  'ui.pause.howto': 'How to play',
  'ui.pause.settings': 'Settings',
  'ui.pause.toHearth': 'Walk home to the hearth',
  'ui.pause.toHearth.confirm': 'Leave the blight and walk home? Cleared stages stay cleared.',
  'ui.pause.toTitle': 'Close the book',

  'ui.settings.title': 'Settings',
  'ui.settings.sound': 'Sound',
  'ui.settings.volume.master': 'Everything',
  'ui.settings.volume.music': 'Music',
  'ui.settings.volume.sfx': 'Sounds',
  'ui.settings.volume.ui': 'Page and menu sounds',
  'ui.settings.mute': 'Mute',
  'ui.settings.display': 'Page',
  'ui.settings.textScale': 'Text size',
  'ui.settings.textScale.small': 'Small',
  'ui.settings.textScale.normal': 'Normal',
  'ui.settings.textScale.large': 'Large',
  'ui.settings.reducedMotion': 'Less motion',
  'ui.settings.reducedMotion.hint': 'Stills the wobbling ink and softens page turns.',
  'ui.settings.screenShake': 'Screen shake',
  'ui.settings.on': 'On',
  'ui.settings.off': 'Off',
  'ui.settings.story': 'Story',
  'ui.settings.reset': 'Reset story',
  'ui.settings.reset.confirm.title': 'Reset the whole story?',
  'ui.settings.reset.confirm.body':
    'Your hearth, your keepers and every page you have read will be gone. This cannot be undone.',
  'ui.settings.reset.confirm.yes': 'Reset story',
  'ui.settings.reset.confirm.no': 'Keep my story',

  // ------------------------------------------------------------------ heads-up chips
  'ui.hud.flame': 'Flame',
  'ui.hud.light': 'Light',
  'ui.hud.pack': 'Pack',
  'ui.hud.packEmpty': 'Pack empty',
  'ui.hud.wardenRing': "Warden {warden}'s ring",
  'ui.hud.ringwrightRing': "The Ringwright's rings",
  'ui.hud.blessingsCarried': '{count} blessings carried',
  'ui.hud.blessingCarried': 'One blessing carried',
  'ui.hud.blessingReady': 'Ready',
  'ui.hud.blessingDimmed': 'Dimmed',
  'ui.hud.hearthRank': 'Hearth level {rank}',
  'ui.hud.day': 'Day',
  'ui.hud.dusk': 'Dusk',
  'ui.hud.night': 'Night',
  'ui.hud.dawn': 'Dawn',
  'ui.hud.dayCount': 'Day {day}',

  'ui.fall.title': 'The lantern gutters…',
  'ui.fall.body':
    'You wake at your hearthstone at dawn. Stages you finished stay cleared. This one starts again.',
  'ui.stage.cleared': 'The blight lifts',
  'ui.stage.wardenBroken': 'The ring breaks',
  'ui.stage.regionFreed': '{region} wakes',

  // ------------------------------------------------------------------ hearth: things you can use
  'ui.hearth.hearthstone': 'Hearthstone',
  'ui.hearth.store': 'Store',
  'ui.hearth.forge': 'Forge',
  'ui.hearth.workbench': 'Workbench',
  'ui.hearth.roadSign': 'Road sign',
  'ui.hearth.mendingBench': 'Mending bench',
  'ui.hearth.berryBush': 'Berry bush',
  'ui.hearth.deadwood': 'Deadwood',
  'ui.hearth.looseStone': 'Loose stone',

  // ------------------------------------------------------------------ hearthstone panel (blessings)
  'ui.hearthstone.title': 'The hearthstone',
  'ui.hearthstone.lead': 'Choose which blessings you carry. You can only choose here.',
  'ui.hearthstone.carried': 'Carried',
  'ui.hearthstone.bench': 'On the bench',
  'ui.hearthstone.benchEmpty': 'Every blessing you have is carried.',
  'ui.hearthstone.slot': 'Slot {slot}',
  'ui.hearthstone.slotEmpty': 'Empty. Choose a blessing from the bench.',
  'ui.hearthstone.unopened': 'Unopened',
  'ui.hearthstone.opensAt': 'Hearth level {rank}',
  'ui.hearthstone.opensWithKeeper': 'Opens when a keeper comes home',
  'ui.hearthstone.lentBy': '{keeper} · Tier {tier}',
  'ui.hearthstone.dimmed': 'Dimmed until {keeper} is cared for',
  'ui.hearthstone.carry': 'Carry',
  'ui.hearthstone.setDown': 'Set down',
  'ui.hearthstone.rest': 'Rest until morning',
  'ui.hearthstone.rest.hint': 'The keepers eat, sleep and wake. Your flame is full again.',
  'ui.hearthstone.gear': 'Gear from the hearth',

  // ------------------------------------------------------------------ plans panel (build)
  'ui.plans.title': 'Plans',
  'ui.plans.lead': 'Set a plan down wherever it fits. Whoever is free comes to raise it.',
  'ui.plans.cost': 'Needs',
  'ui.plans.have': '{have} of {need}',
  'ui.plans.place': 'Set it down',
  'ui.plans.cancel': 'Put the plan away',
  'ui.plans.fits': 'It fits here',
  'ui.plans.noFit': 'It does not fit here',
  'ui.plans.short': 'Not enough in the store yet',
  'ui.plans.empty': 'No plans yet. A new keeper brings a new plan.',
  'ui.plans.new': 'New',
  'ui.plans.upgrade': 'Make it better',
  'ui.plans.raising': 'Going up',

  // ------------------------------------------------------------------ ledger panel
  'ui.ledger.title': 'The hearth ledger',
  'ui.ledger.summary': '{keepers} keepers · food {food} · comfort {comfort}',
  'ui.ledger.summaryOne': 'One keeper · food {food} · comfort {comfort}',
  'ui.ledger.head.keeper': 'Keeper',
  'ui.ledger.head.doing': 'Doing',
  'ui.ledger.head.state': 'State',
  'ui.ledger.head.blessing': 'Blessing',
  'ui.ledger.head.job': 'Work',
  'ui.ledger.pin.auto': 'Chooses its own work',
  'ui.ledger.pin.pinned': 'Pinned to {job}',
  'ui.ledger.pin.change': 'Change work',
  'ui.ledger.comfort.good': 'good',
  'ui.ledger.comfort.fair': 'fair',
  'ui.ledger.comfort.poor': 'poor',
  'ui.ledger.empty': 'No keepers yet. Break a Warden and make a friend.',
  'ui.ledger.fix': 'What would help',

  // ------------------------------------------------------------------ store and pack
  'ui.store.title': 'The store',
  'ui.store.lead': 'Everything the keepers have carried home.',
  'ui.store.stock': 'In the store',
  'ui.store.pack': 'Your pack',
  'ui.store.packRoom': '{count} of {max}',
  'ui.store.take': 'Pack one',
  'ui.store.putBack': 'Put one back',
  'ui.store.fill': 'Fill the pack',
  'ui.store.packFull': 'Your pack is full',
  'ui.store.none': 'None in the store',

  // ------------------------------------------------------------------ forge and workbench
  'ui.forge.title': 'The forge',
  'ui.forge.workbenchTitle': 'The workbench',
  'ui.forge.lead': 'Ask for better gear. A keeper finishes it in time.',
  'ui.forge.staff': 'Lantern staff',
  'ui.forge.cloak': 'Cloak',
  'ui.forge.pack': 'Pack',
  'ui.forge.now': 'Now',
  'ui.forge.next': 'Next',
  'ui.forge.ask': 'Ask for it',
  'ui.forge.working': 'Being made',
  'ui.forge.best': 'As good as it gets',
  'ui.forge.needsForge': 'Needs a forge',
  'ui.forge.staff.effect': 'Your strikes land harder',
  'ui.forge.cloak.effect': 'Your lantern holds more flame',
  'ui.forge.pack.effect': 'You carry more food',

  // ------------------------------------------------------------------ map
  'ui.map.title': 'The road to the Ringwright',
  'ui.map.hearth': 'Your hearth',
  'ui.map.ringworks': 'The Ringworks',
  'ui.map.ringworks.blurb': 'The Ringwright, and six stolen rings.',
  'ui.map.setOut': 'Set out',
  'ui.map.goHome': 'Stay home',
  'ui.map.heldBy': 'Held by Warden {warden}',
  'ui.map.freed': 'Freed',
  'ui.map.notYet': 'The road does not reach here yet',
  'ui.map.next': 'The road leads here',
  'ui.map.stage': 'Stage {stage} of 3',
  'ui.map.packEmpty': 'Your pack is empty. Fill it at the store first?',

  // ------------------------------------------------------------------ homecoming report
  'ui.homecoming.title': 'When you come home',
  'ui.homecoming.close': 'Back to the hearth',
  'ui.homecoming.quiet': 'A quiet stretch. Nothing to tell.',

  // ------------------------------------------------------------------ befriending
  'ui.befriend.trust': 'Trust',
  'ui.befriend.calm': 'Calm',
  'ui.befriend.startled': 'Startled',
  'ui.befriend.walkHome': 'Walk home together',

  // ------------------------------------------------------------------ elements
  'ui.element.wind': 'Wind',
  'ui.element.leaf': 'Leaf',
  'ui.element.water': 'Water',
  'ui.element.stone': 'Stone',
  'ui.element.fire': 'Fire',
  'ui.element.spark': 'Spark',

  // ------------------------------------------------------------------ keepers (pitch ch. 5)
  'ui.keeper.twigjack.name': 'Twigjack',
  'ui.keeper.twigjack.blurb':
    'Skittish and quick. Carries timber on its back and never takes the same path twice.',
  'ui.keeper.twigjack.work': 'Hauling, lumber',
  'ui.keeper.twigjack.joins':
    'Twigjack will haul for the hearth, and cut wood once it has a sawmill. It lends you Gale Step.',

  'ui.keeper.tumblemoss.name': 'Tumblemoss',
  'ui.keeper.tumblemoss.blurb':
    'Naps in flowerbeds. The sprout on its head blooms when it is happy.',
  'ui.keeper.tumblemoss.work': 'Planting, gathering',
  'ui.keeper.tumblemoss.joins':
    'Tumblemoss will gather berries, and plant once it has a garden bed. It lends you Root Snare.',

  'ui.keeper.pailican.name': 'Pailican',
  'ui.keeper.pailican.blurb':
    'Scoops the river into its bill and empties it over whatever looks thirsty.',
  'ui.keeper.pailican.work': 'Watering, brewing',
  'ui.keeper.pailican.joins':
    'Pailican will water the garden bed, and brew once it has a still. It lends you Tide Wall.',

  'ui.keeper.grubble.name': 'Grubble',
  'ui.keeper.grubble.blurb': 'Digs with shovel claws and hoards shiny pebbles under its bed.',
  'ui.keeper.grubble.work': 'Quarrying, building',
  'ui.keeper.grubble.joins':
    'Grubble will raise your plans, and quarry once it has a quarry. It lends you Stone Skin.',

  'ui.keeper.kilnback.name': 'Kilnback',
  'ui.keeper.kilnback.blurb':
    'Slow and stubborn, with a working kiln for a shell. Keeps the hearth warm in winter.',
  'ui.keeper.kilnback.work': 'Smelting, kindling',
  'ui.keeper.kilnback.joins':
    'Kilnback will kindle the hearth, and smelt once it has a forge. It lends you Kiln Breath.',

  'ui.keeper.glimmoth.name': 'Glimmoth',
  'ui.keeper.glimmoth.blurb':
    'Drawn to anything metal. Its lantern tail charges the dynamo and the lamps.',
  'ui.keeper.glimmoth.work': 'Charging, night watch',
  'ui.keeper.glimmoth.joins':
    'Glimmoth will keep night watch, and charge the dynamo once it is built. It lends you Chain Spark.',

  // ------------------------------------------------------------------ blessings (pitch ch. 5)
  'ui.blessing.galeStep.name': 'Gale Step',
  'ui.blessing.galeStep.blurb': 'A fast dash',
  'ui.blessing.rootSnare.name': 'Root Snare',
  'ui.blessing.rootSnare.blurb': 'Holds Hollows in place',
  'ui.blessing.tideWall.name': 'Tide Wall',
  'ui.blessing.tideWall.blurb': 'Knocks back and soaks',
  'ui.blessing.stoneSkin.name': 'Stone Skin',
  'ui.blessing.stoneSkin.blurb': 'Absorbs the next hit',
  'ui.blessing.kilnBreath.name': 'Kiln Breath',
  'ui.blessing.kilnBreath.blurb': 'A sweep of flame',
  'ui.blessing.chainSpark.name': 'Chain Spark',
  'ui.blessing.chainSpark.blurb': 'Jumps between Hollows',

  'ui.tier.1': 'Tier I',
  'ui.tier.2': 'Tier II',
  'ui.tier.3': 'Tier III',

  // ------------------------------------------------------------------ regions (pitch ch. 10)
  // `.name` stands alone (a title, a map label); `.inline` sits inside a sentence.
  'ui.region.highDraught.name': 'The High Draught',
  'ui.region.highDraught.inline': 'the High Draught',
  'ui.region.highDraught.blurb': 'The hearth gains haulage. Goods move without you.',
  'ui.region.greenwake.name': 'The Greenwake',
  'ui.region.greenwake.inline': 'the Greenwake',
  'ui.region.greenwake.blurb': 'The hearth gains a garden, and its first food chain.',
  'ui.region.lowFens.name': 'The Low Fens',
  'ui.region.lowFens.inline': 'the Low Fens',
  'ui.region.lowFens.blurb': 'Crops grow twice as fast, and tonics can be brewed.',
  'ui.region.shalefall.name': 'Shalefall',
  'ui.region.shalefall.inline': 'Shalefall',
  'ui.region.shalefall.blurb': 'The hearth gains a quarry, stone buildings and a third blessing.',
  'ui.region.cinderSteps.name': 'The Cinder Steps',
  'ui.region.cinderSteps.inline': 'the Cinder Steps',
  'ui.region.cinderSteps.blurb': 'The hearth gains a forge, and smelting through the night.',
  'ui.region.stormfield.name': 'Stormfield',
  'ui.region.stormfield.inline': 'Stormfield',
  'ui.region.stormfield.blurb': 'The hearth gains power, lamps and a mending bench.',
  'ui.region.ringworks.name': 'The Ringworks',
  'ui.region.ringworks.inline': 'the Ringworks',
  'ui.region.ringworks.blurb': 'Six blessings against six stolen rings.',

  // ------------------------------------------------------------------ Wardens
  'ui.warden.highDraught': 'Gale',
  'ui.warden.greenwake': 'Briar',
  'ui.warden.lowFens': 'Sluice',
  'ui.warden.shalefall': 'Cairn',
  'ui.warden.cinderSteps': 'Ashmother',
  'ui.warden.stormfield': 'Glass',
  'ui.warden.ringworks': 'The Ringwright',
} as const;

export type UiLineId = keyof typeof UI;

/** Every `{param}` used by a UI line, and what to pass. */
export const UI_PARAMS: Partial<Record<UiLineId, Readonly<Record<string, string>>>> = {
  'ui.title.continue.where': { chapter: 'chapter number', place: 'region name, or "Your hearth"' },
  'ui.common.hold': { key: 'key glyph' },
  'ui.common.press': { key: 'key glyph' },
  'ui.hud.wardenRing': { warden: 'Warden name ("Gale")' },
  'ui.hud.blessingsCarried': { count: 'number carried, as a word or digit (two or more)' },
  'ui.hud.hearthRank': { rank: 'hearth rank number' },
  'ui.hud.dayCount': { day: 'day number' },
  'ui.stage.regionFreed': { region: 'region name (`.name`)' },
  'ui.hearthstone.slot': { slot: 'slot number, 1 to 4' },
  'ui.hearthstone.opensAt': { rank: 'hearth rank that opens the slot' },
  'ui.hearthstone.lentBy': { keeper: 'keeper name', tier: 'I, II or III' },
  'ui.hearthstone.dimmed': { keeper: 'keeper name' },
  'ui.plans.have': { have: 'amount in the store', need: 'amount the plan needs' },
  'ui.ledger.summary': {
    keepers: 'number of keepers (two or more)',
    food: 'berries in the store',
    comfort: 'one of the `ui.ledger.comfort.*` words',
  },
  'ui.ledger.summaryOne': {
    food: 'berries in the store',
    comfort: 'one of the `ui.ledger.comfort.*` words',
  },
  'ui.ledger.pin.pinned': { job: 'job name, lower case' },
  'ui.store.packRoom': { count: 'items in the pack', max: 'pack size' },
  'ui.map.heldBy': { warden: 'Warden name ("Gale")' },
  'ui.map.stage': { stage: 'stage number, 1 to 3' },
  'ui.title.edition': { edition: 'the version and short commit, as "v0.1.0 · 9e8653a"' },
};

// ---------------------------------------------------------------------- typed lookups

export const keeperName = (id: KeeperId): UiLineId => `ui.keeper.${id}.name`;
export const keeperBlurb = (id: KeeperId): UiLineId => `ui.keeper.${id}.blurb`;
export const keeperWork = (id: KeeperId): UiLineId => `ui.keeper.${id}.work`;
/** The naming plate shown when a keeper is befriended. */
export const keeperJoins = (id: KeeperId): UiLineId => `ui.keeper.${id}.joins`;
export const blessingName = (id: BlessingId): UiLineId => `ui.blessing.${id}.name`;
export const blessingBlurb = (id: BlessingId): UiLineId => `ui.blessing.${id}.blurb`;
export const elementName = (id: ElementId): UiLineId => `ui.element.${id}`;
export const regionName = (id: RegionId | 'ringworks'): UiLineId => `ui.region.${id}.name`;
export const regionInline = (id: RegionId | 'ringworks'): UiLineId => `ui.region.${id}.inline`;
export const regionBlurb = (id: RegionId | 'ringworks'): UiLineId => `ui.region.${id}.blurb`;
export const wardenName = (id: RegionId | 'ringworks'): UiLineId => `ui.warden.${id}`;
export const tierName = (tier: 1 | 2 | 3): UiLineId => `ui.tier.${tier}`;

// ---------------------------------------------------------------------- formatting

/** The `{param}` names in a line, in order of first appearance. */
export function paramsOf(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\{(\w+)\}/g)) if (!out.includes(m[1]!)) out.push(m[1]!);
  return out;
}

/**
 * Fill a line's `{params}`. A missing param is left as written (`{key}`), so a slip shows on
 * screen instead of printing "undefined". The shell's `line(id, params)` can use this as is.
 */
export function fmt(text: string, params?: Readonly<Record<string, string | number>>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole,
  );
}

/** Registry pickup (content/lines/index.ts globs for `LINES`). */
export const LINES: Record<string, string> = UI;
