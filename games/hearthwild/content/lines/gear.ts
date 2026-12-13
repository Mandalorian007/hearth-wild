/**
 * Gear and the bench (craft-r7): the prompts at a bench, the words for when a piece will be
 * ready, the gear panel, and what the chip says about gear. Plain words, sentence case, short.
 * Chips and prompts do not end in a full stop; notes do.
 *
 * Parameters: {gear} is a piece's name as the panel shows it ("Bound staff"); {piece} is the
 * same in running text ("bound staff"); {keeper} and {building} are display names; {when} is one
 * of the `gear.when.*` words; {n} and {was} are numbers the player can feel.
 */
import type { GearId, ResourceId } from '../../rules/types';

export const GEAR_LINES = {
  // ---- at a bench ----
  'gear.prompt.start': 'Hold {key} to make your {piece}',
  'gear.prompt.look': 'Press {key} to see your gear',
  'gear.hint.cost': 'It takes {goods}. The bench works on without you',
  /** A piece's name before what is said of it, where the line stands alone. */
  'gear.named': '{gear}: {text}',

  // ---- when it will be ready: never seconds ----
  'gear.when.minute1': 'in about 1 minute',
  'gear.when.minute2': 'in about 2 minutes',
  'gear.when.nightfall': 'by nightfall',
  'gear.when.morning': 'by morning',
  'gear.when.tomorrow': 'tomorrow',
  'gear.when.home': 'when you come home',
  'gear.making.keeper': '{keeper} is on it. Ready {when}',
  'gear.making.bench': 'The bench is working. Ready {when}',
  /** The line that is always on screen while a piece is being made. */
  'gear.chip.making': '{gear}: ready {when}',

  // ---- the gear panel ----
  'gear.panel.title': 'Your gear',
  'gear.panel.lead': 'Start a piece and leave it. The bench works while you are away.',
  'gear.panel.wearing': 'What you carry',
  'gear.now.staff': 'Strike hits for {n}',
  'gear.now.cloak': 'Flame {n}',
  'gear.now.pack': 'Pack holds {n}',
  'gear.was': ', was {was}',
  'gear.level': 'Level {n} of {max}',
  'gear.start': 'Start it',
  'gear.made.at': 'Made at the {building}',
  'gear.state.short': 'Find {goods}',
  'gear.state.more': '{n} more {res}',
  'gear.state.bench': 'Made at a {building}. Set one down from your plans',
  'gear.state.benchLevel': 'Made at the {building} once it is level {n}',
  'gear.state.maker': '{keeper} makes this. Befriend it on the road to {region}',
  'gear.state.best': 'As good as it gets',

  // ---- where a good comes from, said when a piece is short of it ----
  'gear.where.wood': 'Wood comes from trees in the meadow, the sawmill and the road',
  'gear.where.fibre': "Fibre grows as reeds at the meadow's edge, and on the road",
  'gear.where.berries': 'Berries grow on bushes and in the garden bed',
  'gear.where.stone': 'Stone lies loose in the meadow and comes from the quarry',
  'gear.where.ore': 'Ore comes from the quarry',
  'gear.where.ingots': 'Kilnback smelts ingots from ore at the forge',
  'gear.where.tonics': 'Pailican brews tonics from berries at the still',

  // ---- the chip ----
  'gear.objective.wood': 'Gather wood for your staff',
  'gear.objective.bind': 'Bind your staff at the workbench',
  'gear.objective.start': 'Start your {piece} at the {building}',
  'gear.bench': 'workbench',
  'gear.objective.road': 'Set out: your {piece} will be ready when you come home',
  'gear.objective.roadFor': 'Set out: roads bring home {res} for your {piece}',
  'gear.objective.freedFor': 'Short of {res} for your {piece}. Walk a freed road again',
  'gear.objective.restFor': 'Short of {res} for your {piece}. Rest: more grows by morning',
  'gear.objective.waitsOn.ingots': 'Your {piece} waits on ingots. Kilnback smelts them',
  'gear.objective.waitsOn.tonics': 'Your {piece} waits on tonics. Pailican brews them',
  'gear.objective.waitsOn.berries': 'Your {piece} waits on berries. The garden bed grows them',
  'gear.objective.allDone': 'Your gear is as fine as it gets. The hearth is yours',

  // ---- the moment a piece is handed over, and the other things won at home ----
  'gear.note.first': 'The bench made this while you were away. Start a piece and leave it.',
  'moment.building.new': 'A new place at your hearth',
  'moment.building.level': 'Level {n}',
  'moment.keeper.home': 'Lives at your hearth now',
  'moment.keeper.lends': 'Lends {blessing}',
  'moment.keeper.plan': 'It brought a plan. Open Plans to set it down.',
  'moment.keeper.gear': 'It can make your {gear}.',
  'moment.tonic.title': 'Tonics',
  'moment.tonic.what':
    '{keeper} brewed the first tonic. A tonic mends more flame than a berry, and your strikes land harder.',
  'moment.tonic.how':
    'The road sign packs them. Out there, {key} drinks one when your flame is low.',
  'moment.pack.title': 'Food for the road',
  'moment.pack.what': 'The road sign packs what supper does not need',
  'moment.key.eat': 'Eat',
  'moment.aKeeper': 'A keeper',
  'moment.blessing.tier': 'Tier {n}',
} as const;

export type GearLineId = keyof typeof GEAR_LINES;

/** The "now" line of each piece, by the number the player feels. */
export const GEAR_NOW: Record<GearId, GearLineId> = {
  staff: 'gear.now.staff',
  cloak: 'gear.now.cloak',
  pack: 'gear.now.pack',
};

/** Where each good comes from. */
export const GEAR_WHERE: Record<ResourceId, GearLineId> = {
  berries: 'gear.where.berries',
  wood: 'gear.where.wood',
  stone: 'gear.where.stone',
  fibre: 'gear.where.fibre',
  ore: 'gear.where.ore',
  ingots: 'gear.where.ingots',
  tonics: 'gear.where.tonics',
};

/** Registry pickup (content/lines/index.ts globs for `LINES`). */
export const LINES: Record<string, string> = GEAR_LINES;
