/**
 * Teaching copy (contract C7, story-audio): every objective chip and prompt in the beat sheet
 * (game-design §6), the short notes that explain what just happened, and the how-to-play page.
 *
 * Written for someone who has read nothing: one idea each, the verb first, the pitch's nouns.
 *
 * - `tutorial.objective.*` is the chip at the top of the screen: the goal, never the button.
 *   At most `CHIP_MAX` characters.
 * - `tutorial.prompt.*` appears beside the thing it is about, at the moment it is needed. A
 *   prompt names exactly one button, written `{key}`; `TUTORIAL_KEYS` says which action's
 *   glyph to put there (the glyph follows the last-used device). At most `PROMPT_MAX`.
 * - `tutorial.note.*` is one sentence shown once, after the player has done the thing.
 * - `tutorial.howto.*` is the how-to-play page.
 */

/** Longest objective chip, in characters. */
export const CHIP_MAX = 60;
/** Longest prompt or note, in characters. */
export const PROMPT_MAX = 90;

export const TUTORIAL = {
  // ------------------------------------------------------------------ a hearth at dusk
  'tutorial.objective.carryFlame': 'Carry your flame to the hearthstone',
  'tutorial.prompt.move': 'Walk with {key}',
  'tutorial.note.gold': 'Gold light marks what is yours. Follow it.',

  'tutorial.objective.lightHearthstone': 'Light the hearthstone',
  'tutorial.prompt.lightHearthstone': 'Hold {key} to light the hearthstone',
  'tutorial.note.hearthLit': 'The hearthstone holds a circle of warm light. This is home.',

  'tutorial.objective.pickBerries': 'Pick berries. They heal you in the blight',
  'tutorial.prompt.gather': 'Press {key} to pick berries. Hold to keep picking',
  'tutorial.progress.count': '{have} of {need}',

  'tutorial.objective.strikeHollow': 'Something cold is at the edge. Strike it',
  'tutorial.prompt.strike': 'Strike with {key}',
  'tutorial.note.frost': 'Cold light is harm. That is a Hollow.',
  'tutorial.note.lightReturned': 'A Hollow you break gives back the light it took.',

  'tutorial.objective.takeRoad': 'Take the road to {region}',
  'tutorial.prompt.roadSign': 'Press {key} to read the road sign',
  'tutorial.prompt.chooseRoad': 'Press {key} to set out',

  // ------------------------------------------------------------------ the High Draught
  'tutorial.objective.breakHollows': 'Break the Hollows',
  'tutorial.prompt.sidestep': 'Frost on the ground shows where a blow lands. Step clear with {key}',
  'tutorial.note.telegraph': 'When the frost fills, the blow lands. Be somewhere else.',
  'tutorial.prompt.eat': 'Flame low. Eat a berry with {key}',
  'tutorial.note.flame': 'Your flame is your lantern. Its warm circle shrinks as it burns low.',
  'tutorial.note.flits': 'Flits come in threes. One swing can catch them all.',
  'tutorial.objective.followPath': 'Follow the gold path on',
  'tutorial.note.stageClear': 'The blight lifts. The way on is open.',

  'tutorial.objective.breakWarden': "Break Warden {warden}'s ring",
  'tutorial.note.warden': 'A Warden is a keeper who took a ring. Break the ring, not the keeper.',
  'tutorial.note.wardenGuard': 'The frost bar is the ring. Every strike wears it down.',

  'tutorial.note.fall': 'The lantern gutters. You wake at your hearthstone at dawn.',

  // ------------------------------------------------------------------ making a friend
  'tutorial.objective.offerBerry': 'Offer {keeper} a berry and wait',
  'tutorial.prompt.offerBerry': 'Hold {key} to offer a berry',
  'tutorial.prompt.letGo': 'It startled. Let go and wait a breath',
  'tutorial.prompt.holdAgain': 'It is calm again. Hold {key}',
  'tutorial.note.trustRing': 'The ring of trust closes while it is calm. There is no hurry.',
  'tutorial.note.befriended': '{keeper} follows you home.',

  // ------------------------------------------------------------------ home with Twigjack
  'tutorial.objective.openPlans': '{keeper} needs a nest. Open your plans',
  'tutorial.prompt.openPlans': 'Press {key} to open your plans',
  'tutorial.objective.placePlan': 'Set the {building} down where it fits',
  'tutorial.prompt.placePlan': 'Press {key} to set the plan down',
  'tutorial.objective.raisePlan': 'Help raise the {building}',
  'tutorial.prompt.helpBuild': 'Hold {key} to help build',
  'tutorial.note.built': 'Whoever is free comes to build. You can help or leave them to it.',

  'tutorial.objective.chooseBlessing': 'Choose your blessing at the hearthstone',
  'tutorial.prompt.hearthstone': 'Press {key} to open the hearthstone',
  'tutorial.objective.carryBlessing': 'Carry {blessing} in your open slot',
  'tutorial.note.blessing':
    'A blessing is a power you call in a fight. Each keeper lends one. Choose here.',

  'tutorial.objective.fillPack': 'Fill your pack at the store',
  'tutorial.prompt.store': 'Press {key} to open the store',
  'tutorial.note.haulage': 'Twigjack hauls goods to the store now. You no longer have to.',

  // ------------------------------------------------------------------ the Greenwake and home
  'tutorial.prompt.blessing': 'Call {blessing} with {key}',
  'tutorial.note.blessingReady': 'The ring refills, then the blessing is ready again.',
  'tutorial.note.echo': 'The keepers stay home. Only their warmth comes with you.',

  'tutorial.objective.readHomecoming': 'Read what happened while you were away',
  'tutorial.note.homecoming': 'The hearth does not wait for you. Each line here has a cause.',
  'tutorial.objective.openLedger': 'Open the hearth ledger',
  'tutorial.prompt.ledger': 'Press {key} to open the ledger',
  'tutorial.note.ledger': 'One row for each keeper. What it is doing, and what it needs.',
  'tutorial.note.care': 'A keeper that is fed, rested and busy lends a stronger blessing.',
  'tutorial.note.dimmed': 'A hungry or tired keeper lends a dimmer blessing until it is cared for.',

  // ------------------------------------------------------------------ the Low Fens and home
  'tutorial.note.wick': 'A cold wick shields the Hollows near it. Snuff the cold light first.',
  'tutorial.prompt.tonic': 'Drink a tonic with {key}',
  'tutorial.note.tonic': 'A tonic mends more flame than a berry, and your strikes land harder.',
  'tutorial.note.pin': 'Pin a keeper to one job in the ledger, or leave it to choose.',
  'tutorial.note.watering': 'Watered beds grow twice as fast.',

  // ------------------------------------------------------------------ Shalefall and home
  'tutorial.note.brute': 'A full three swings staggers a Brute.',
  'tutorial.note.hesitates': 'Its Hollow flinched. It did not want to strike you.',
  'tutorial.note.dusk':
    'Dusk, then night. Most work stops. Rest at the hearthstone to skip to morning.',
  'tutorial.note.slotOpened': 'Your hearth has risen. Another blessing slot is open.',
  'tutorial.note.stone': 'Grubble cuts stone and ore. Stone buildings can go up now.',

  // ------------------------------------------------------------------ the Cinder Steps and home
  'tutorial.objective.returnRing': 'Give the broken ring back to the Hollow',
  'tutorial.prompt.returnRing': 'Hold {key} to give the ring back',
  'tutorial.note.ringReturned': 'It wakes. An ember taken can be given back.',
  'tutorial.objective.temperStaff': 'Ask Kilnback to temper your staff',
  'tutorial.prompt.forge': 'Press {key} to open the forge',
  'tutorial.note.forge': 'Kilnback smelts through the night. Tempering takes ingots and time.',

  // ------------------------------------------------------------------ Stormfield and home
  'tutorial.note.chain': 'Cold light runs between her Hollows. Break one to break the chain.',
  'tutorial.note.lamps':
    'Lamps keep Hollows out after dark. Keep Glimmoth fed and the dynamo full.',
  'tutorial.note.mending': 'The mending bench is ready. A Hollow with its ember can come home.',

  // ------------------------------------------------------------------ the Ringworks and the last page
  'tutorial.objective.ringworks': 'Six blessings against six stolen rings',
  'tutorial.objective.breakRing': "Break the Ringwright's {element} ring",
  'tutorial.objective.lastRings': 'Break the last of his rings',
  'tutorial.objective.choose': 'Choose what to do with the ember',
  'tutorial.prompt.mend': 'Hold {key} to mend it',
  'tutorial.prompt.keep': 'Hold {key} to keep it',

  // ------------------------------------------------------------------ how to play
  'tutorial.howto.title': 'How to play',
  'tutorial.howto.rule': 'Warm light is home. Cold light is harm.',
  'tutorial.howto.ruleGold': 'Gold is yours. Walk to it, use it, stand in it.',
  'tutorial.howto.ruleFrost': 'Frost hurts. Step out of it before it fills.',
  'tutorial.howto.controls': 'Controls',
  'tutorial.howto.move': 'Walk',
  'tutorial.howto.strike': 'Strike with the lantern',
  'tutorial.howto.sidestep': 'Step aside',
  'tutorial.howto.blessings': 'Call a blessing',
  'tutorial.howto.interact': 'Use, or hold to offer',
  'tutorial.howto.eat': 'Eat from your pack',
  'tutorial.howto.ledger': 'Hearth ledger, at home',
  'tutorial.howto.build': 'Plans, at home',
  'tutorial.howto.pause': 'Pause, or go back',
  'tutorial.howto.loop': 'The book, read in a circle',
  'tutorial.howto.loop.1': 'Break the blight. Fight alone and free a region.',
  'tutorial.howto.loop.2': 'Befriend. Coax the creature you freed into coming home.',
  'tutorial.howto.loop.3': 'Tend the hearth. Their work becomes gear, buildings and blessings.',
  'tutorial.howto.loop.4': 'Choose your blessings. Then go a little further.',
  'tutorial.howto.fall': 'If your flame goes out you wake at home. Nothing is lost but the day.',
  'tutorial.howto.close': 'Back to the book',
} as const;

export type TutorialLineId = keyof typeof TUTORIAL;

/** The actions a prompt can name. The shell maps each to its glyph for the device in use. */
export type TutorialAction =
  | 'move'
  | 'interact'
  | 'strike'
  | 'sidestep'
  | 'eat'
  | 'blessing'
  | 'ledger'
  | 'build'
  | 'confirm'
  | 'pause';

/**
 * For every line with a `{key}`: the action whose glyph goes there. `blessing` means the key
 * of the slot the blessing sits in (pass the slot's glyph).
 */
export const TUTORIAL_KEYS = {
  'tutorial.prompt.move': 'move',
  'tutorial.prompt.lightHearthstone': 'interact',
  'tutorial.prompt.gather': 'interact',
  'tutorial.prompt.strike': 'strike',
  'tutorial.prompt.roadSign': 'interact',
  'tutorial.prompt.chooseRoad': 'confirm',
  'tutorial.prompt.sidestep': 'sidestep',
  'tutorial.prompt.eat': 'eat',
  'tutorial.prompt.offerBerry': 'interact',
  'tutorial.prompt.holdAgain': 'interact',
  'tutorial.prompt.openPlans': 'build',
  'tutorial.prompt.placePlan': 'confirm',
  'tutorial.prompt.helpBuild': 'interact',
  'tutorial.prompt.hearthstone': 'interact',
  'tutorial.prompt.store': 'interact',
  'tutorial.prompt.blessing': 'blessing',
  'tutorial.prompt.ledger': 'ledger',
  'tutorial.prompt.tonic': 'eat',
  'tutorial.prompt.returnRing': 'interact',
  'tutorial.prompt.forge': 'interact',
  'tutorial.prompt.mend': 'interact',
  'tutorial.prompt.keep': 'interact',
} as const satisfies Partial<Record<TutorialLineId, TutorialAction>>;

/** The how-to-play page's control rows, in order: label line and the action whose glyph it shows. */
export const HOWTO_CONTROLS: readonly { line: TutorialLineId; action: TutorialAction }[] = [
  { line: 'tutorial.howto.move', action: 'move' },
  { line: 'tutorial.howto.strike', action: 'strike' },
  { line: 'tutorial.howto.sidestep', action: 'sidestep' },
  { line: 'tutorial.howto.blessings', action: 'blessing' },
  { line: 'tutorial.howto.interact', action: 'interact' },
  { line: 'tutorial.howto.eat', action: 'eat' },
  { line: 'tutorial.howto.ledger', action: 'ledger' },
  { line: 'tutorial.howto.build', action: 'build' },
  { line: 'tutorial.howto.pause', action: 'pause' },
];

/** Every `{param}` other than `{key}`, and what to pass. */
export const TUTORIAL_PARAMS: Partial<Record<TutorialLineId, Readonly<Record<string, string>>>> = {
  'tutorial.progress.count': { have: 'how many so far', need: 'how many are wanted' },
  'tutorial.objective.takeRoad': { region: 'region name with its article ("the High Draught")' },
  'tutorial.objective.breakWarden': { warden: 'Warden name ("Gale")' },
  'tutorial.objective.offerBerry': { keeper: 'keeper name' },
  'tutorial.note.befriended': { keeper: 'keeper name' },
  'tutorial.objective.openPlans': { keeper: 'keeper name' },
  'tutorial.objective.placePlan': { building: 'building name, lower case ("nest")' },
  'tutorial.objective.raisePlan': { building: 'building name, lower case ("nest")' },
  'tutorial.objective.carryBlessing': { blessing: 'blessing name' },
  'tutorial.prompt.blessing': { blessing: 'blessing name' },
  'tutorial.objective.breakRing': { element: 'element name, lower case ("wind")' },
};

/** Registry pickup (content/lines/index.ts globs for `LINES`). */
export const LINES: Record<string, string> = TUTORIAL;
