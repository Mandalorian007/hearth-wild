/**
 * The menu's words (docs/design/menus.md, D-059): the frame, the tabs, the upgrade row, the
 * "Ready now" line and each page. Plain words, sentence case, short. A line under a row does not
 * end in a full stop; a note does.
 *
 * One word for one thing, everywhere: a "level" (hearth, building, gear), "Start it" for the
 * button that pays and begins, "Set it down" for a new building, "Not yet" where neither works.
 *
 * Parameters: {name}, {keeper}, {building}, {place} and {res} are display names; {n}, {now},
 * {next}, {have}, {need}, {level} and {count} are numbers; {when} is one of `menu.when.*`;
 * {where} is one of `menu.where.*`; {list} is names joined with commas.
 */
import type { ResourceId } from '../../rules/types';

export const MENU_LINES = {
  // ---- the frame ----
  'menu.button': 'Menu',
  'menu.title': 'Your book',
  'menu.close': 'Close',
  'menu.hint.page.keys': 'next page',
  'menu.hint.page.pad': 'page',
  'menu.hint.close': 'close',
  'menu.pages': 'Pages',

  // ---- the tabs ----
  'menu.tab.gear': 'Gear',
  'menu.tab.hearth': 'Hearth',
  'menu.tab.keepers': 'Keepers',
  'menu.tab.plans': 'Plans',
  'menu.tab.howto': 'How to play',
  'menu.tab.settings': 'Settings',
  /** What a screen reader hears for a tab with a count on it. */
  'menu.tab.ready': '{tab}, {count} ready',
  'menu.newPage': 'A new page in your book: {page}',

  // ---- "Ready now" ----
  'menu.ready.one': 'Ready now: {name}',
  'menu.ready.more': 'Ready now: {name}, and {count} more',
  'menu.nearest': 'Nearest: {name}, {n} more {res}',

  // ---- the upgrade row: what it gives ----
  'menu.gives.strike': 'Strike hits for {next} (now {now})',
  'menu.gives.flame': 'Flame {next} (now {now})',
  'menu.gives.pack': 'Holds {next} (now {now})',
  'menu.gives.store': 'Holds {next} of each good (now {now})',
  'menu.gives.makes': 'Makes {next} {res} a day (now {now})',
  'menu.gives.lamps': 'Lights the lamps {next} nights (now {now})',
  'menu.gives.slot': 'Carry {next} at once',
  'menu.gives.mastery': 'Better at {craft}',
  'menu.gives.nest': '{keeper} rests and works',
  /** A step being made says only what it will be. */
  'menu.gives.strike.making': 'Strike will hit for {next}',
  'menu.gives.flame.making': 'Flame will be {next}',
  'menu.gives.pack.making': 'Will hold {next}',
  'menu.gives.store.making': 'Will hold {next} of each good',
  'menu.gives.makes.making': 'Will make {next} {res} a day',
  'menu.gives.lamps.making': 'Will light the lamps {next} nights',

  // ---- the upgrade row: names ----
  'menu.name.building': '{Building}, level {level}',
  'menu.name.nest': 'Nest for {keeper}',
  'menu.name.hearth': 'Hearth level {level}',
  'menu.name.slot.2': 'A second blessing',
  'menu.name.slot.3': 'A third blessing',
  'menu.name.slot.4': 'A fourth blessing',
  'menu.name.mastery': '{keeper}, mastery {level}',

  // ---- the upgrade row: costs ----
  'menu.costs': 'Costs',
  'menu.have': '{have} of {need}',
  /** What a screen reader hears for one cost chip. */
  'menu.cost.enough': '{res}: {have} of {need}, enough',
  'menu.cost.short': '{res}: {have} of {need}, not enough yet',

  // ---- the upgrade row: its one line ----
  'menu.made.bench': "Made at the {place}'s workbench. Ready {when}",
  'menu.made.keeper': '{keeper} makes it. Ready {when}',
  'menu.built.keeper': '{keeper} builds it. Done {when}',
  'menu.built.free': 'Whoever is free builds it. Done {when}',
  'menu.making.keeper': '{keeper} is on it. Ready {when}',
  'menu.making.bench': 'The bench is working. Ready {when}',
  'menu.making.building': '{keeper} is building it. Done {when}',
  'menu.making.waiting': 'Waiting for a free keeper',
  'menu.short': '{n} more {res}. {where}',
  'menu.locked.rank': 'Needs hearth level {level}. Warmth {have} of {need}',
  'menu.locked.rankOnly': 'Needs hearth level {level}',
  'menu.locked.place': 'Needs the {place} at level {level}. Look at the {place}',
  'menu.earned.hearth': 'Warmth {have} of {need}. Each keeper at home and each building adds to it',
  'menu.earned.slot': 'Hearth level {have} of {need}. The hearth opens it as it grows',
  'menu.earned.mastery': 'Days of good work fill it. A fed, rested keeper learns faster',

  'menu.when.minute1': 'in about 1 minute',
  'menu.when.minute2': 'in about 2 minutes',
  'menu.when.nightfall': 'by nightfall',
  'menu.when.morning': 'by morning',
  'menu.when.tomorrow': 'tomorrow',
  'menu.when.home': 'when you come home',

  'menu.where.wood': 'Wood comes from trees in the meadow and from the sawmill',
  'menu.where.fibre': "Fibre grows as reeds at the meadow's edge",
  'menu.where.berries': 'Berries grow on bushes and in the garden bed',
  'menu.where.stone': 'Stone lies loose in the meadow and comes from the quarry',
  'menu.where.ore': 'Ore comes from the quarry',
  'menu.where.ingots': 'Ingots are smelted from ore at the forge',
  'menu.where.tonics': 'Tonics are brewed from berries at the still',

  // ---- the upgrade row: its one button ----
  'menu.start': 'Start it',
  'menu.setDown': 'Set it down',
  'menu.notYet': 'Not yet',
  /** What a screen reader hears, so each button says which row it is. */
  'menu.start.named': 'Start it: {name}',
  'menu.setDown.named': 'Set it down: {name}',
  'menu.started': 'Started: {name}.',

  // ---- what a hearth level opens ----
  'menu.opens': 'Opens: {list}',
  'menu.opens.better': 'a better {building}',
  'menu.opens.plan': 'a {building}',
  'menu.opens.another': 'another {building}',
  'menu.opens.slot.2': 'a second blessing',
  'menu.opens.slot.3': 'a third blessing',
  'menu.opens.slot.4': 'a fourth blessing',

  // ---- Gear ----
  'menu.gear.wear': 'You wear',
  'menu.gear.make': 'Can be made',
  'menu.gear.now.staff': 'Strike hits for {n}',
  'menu.gear.now.cloak': 'Flame {n}',
  'menu.gear.now.pack': 'Holds {n}',
  'menu.gear.pack.name': 'Pack',
  'menu.gear.road': 'For the road: {have} of {need}',
  'menu.gear.inIt': 'In it:',
  'menu.gear.blessings': 'Blessings carried',
  'menu.gear.blessings.none': 'No blessing carried yet. Keepers lend them.',
  'menu.gear.flame': 'Flame is how much harm you can take.',
  'menu.gear.try': 'Try it all on the straw Hollow by the road south. Nothing is spent at home.',
  'menu.gear.none': 'Nothing more can be made yet. New keepers bring new things to make.',
  'menu.gear.best': 'As good as it gets',
  'menu.gear.beingMade': 'Being made at home',
  'menu.gear.walkHome': 'Walk home to the hearth',

  // ---- Hearth ----
  'menu.hearth.level': 'Hearth level {level}',
  'menu.hearth.top': 'The hearth burns as bright as it can.',
  'menu.hearth.warmth': 'Warmth {have} of {need}',
  'menu.hearth.warmth.how':
    'Each keeper at home, each building and each piece of gear adds warmth.',
  'menu.hearth.carried': 'Blessings you carry',
  'menu.hearth.carried.none': 'You carry no blessing yet.',
  'menu.hearth.from': 'from {keeper}',
  'menu.hearth.waiting': 'Waiting here',
  'menu.hearth.carry': 'Carry',
  'menu.hearth.setDown': 'Set down',
  'menu.hearth.carry.named': 'Carry {name}',
  'menu.hearth.setDown.named': 'Set down {name}',
  'menu.hearth.room.1': 'You can carry 1.',
  'menu.hearth.room': 'You can carry {n}.',
  'menu.hearth.room.next.2': 'A second at hearth level {level}.',
  'menu.hearth.room.next.3': 'A third at hearth level {level}.',
  'menu.hearth.room.next.4': 'A fourth at hearth level {level}.',
  'menu.hearth.rest': 'Rest until morning',

  // ---- Keepers ----
  'menu.keepers.note': "Each row opens that keeper's place.",
  'menu.keepers.mastery': 'Mastery {level}',

  // ---- Plans ----
  'menu.plans.build': 'Can be built',
  'menu.plans.better': 'Can be made better',
  'menu.plans.goingUp': 'Going up',
  'menu.plans.none': 'Nothing to build yet. New keepers bring new plans.',

  // ---- How to play ----
  'menu.howto.rule': 'The rule',
  'menu.howto.rule.text': 'Warm light is home. Cold light is harm.',
  'menu.howto.hearth': 'At the hearth',
  'menu.howto.hearth.text':
    'Look at a place to see who works there and what it needs. Keepers do the work. Goods go straight to the store.',
  'menu.howto.road': 'On the road',
  'menu.howto.road.text':
    'Strike the Hollow and step aside from their cold light. Eat to mend your flame. What you find comes home with you.',
  'menu.howto.controls': 'Controls',
  'menu.howto.move': 'Walk',
  'menu.howto.look': 'Look at a place',
  'menu.howto.book': 'Open this book',
  'menu.howto.strike': 'Strike',
  'menu.howto.step': 'Step aside',
  'menu.howto.eat': 'Eat',
  'menu.howto.blessing': 'Use a blessing',

  // ---- Settings ----
  'menu.settings.sound': 'Sound',
  'menu.settings.comfort': 'Comfort',
  'menu.settings.touch': 'Touch',
  'menu.settings.story': 'The story',
  'menu.settings.closeBook': 'Close the book',
  'menu.settings.closeBook.note': 'Back to the title. Your story is kept.',
  'menu.settings.closeBook.title': 'Close the book?',
  'menu.settings.closeBook.body': 'You go back to the title. Your story is kept as it is now.',
  'menu.settings.closeBook.yes': 'Close the book',
  'menu.settings.closeBook.no': 'Keep reading',
  'menu.settings.readEnding': 'Read the ending again',
  'menu.settings.readEnding.note': 'The pages of the ending you chose.',
  'menu.settings.reset': 'Reset story',
  'menu.settings.reset.note': 'Start again from the first page.',
} as const;

export type MenuLineId = keyof typeof MENU_LINES;

export const whereLine = (res: ResourceId): MenuLineId => `menu.where.${res}`;

export const LINES: Record<string, string> = MENU_LINES;
