/**
 * Story copy (contract C7, story-audio): the prologue, the chapter page before each region, the
 * pages where the story turns after a homecoming, the Wardens' and the Ringwright's own words,
 * the Ringworks approach, both endings (D-008) and the credits.
 *
 * `STORY` is the flat id → text map the shell's `line(id, params)` reads. `STORY_SEQUENCES`
 * arranges those ids into picture-book pages, each with the id of the painted plate it sits
 * under (`PLATE_IDS`; the art workstream maps them to painters).
 *
 * Voice: second person, present tense, short plain sentences, the pitch's own nouns. Kind,
 * never cute. The Wardens and the Ringwright are sad, not evil. Nobody dies (D-007).
 */
import type { RegionId } from '../../rules/types';

export const STORY = {
  // ------------------------------------------------------------------ prologue (3 pages)
  'story.prologue.1.title': 'The Ringwright',
  'story.prologue.1.a':
    'Every creature carries an ember of one element. An ember shared freely is a blessing.',
  'story.prologue.1.b': 'Someone has learned to tear the ember out and forge it into a ring.',
  'story.prologue.1.c':
    'He is the Ringwright. He wears six stolen rings, and six Wardens hold the six regions for him.',

  'story.prologue.2.title': 'The Hollows',
  'story.prologue.2.a':
    'A creature without its ember does not die. It forgets warmth, and it hunts for it.',
  'story.prologue.2.b':
    'What is left is a Hollow. An empty husk, with a cold light where its heart was.',

  'story.prologue.3.title': 'The old hearthstone',
  'story.prologue.3.a':
    'You keep an old hearthstone. It stood dark for a generation. Tonight it burns again, with a flame you carried home.',
  'story.prologue.3.b':
    'Your lantern holds that flame. It is your weapon, and it is how a blessing reaches you far from home.',
  'story.prologue.3.rule': 'Warm light is home. Cold light is harm.',

  // ------------------------------------------------------------------ the three parts
  'story.part.1': 'Part one · learning to keep a hearth',
  'story.part.2': 'Part two · what a ring costs',
  'story.part.3': 'Part three · mending',
  'story.part.last': 'The last page',

  // ------------------------------------------------------------------ chapter pages (before each region)
  'story.chapter.highDraught.title': 'The High Draught',
  'story.chapter.highDraught.sub': 'Wind · Warden Gale',
  'story.chapter.highDraught.a':
    'The wind up here once carried seeds and birdsong. Now it only pushes.',
  'story.chapter.highDraught.b':
    'Warden Gale wears the first stolen ring. Break it, and the high meadows wake.',

  'story.chapter.greenwake.title': 'The Greenwake',
  'story.chapter.greenwake.sub': 'Leaf · Warden Briar',
  'story.chapter.greenwake.a': 'Nothing grows here now but thorns. Warden Briar keeps them sharp.',
  'story.chapter.greenwake.b':
    'Somewhere under the brambles, something small is asleep in a flowerbed.',

  'story.chapter.lowFens.title': 'The Low Fens',
  'story.chapter.lowFens.sub': 'Water · Warden Sluice',
  'story.chapter.lowFens.a': 'The water stands still and cold. Warden Sluice holds the gates shut.',
  'story.chapter.lowFens.b':
    'Watch the Hollows here. They move like something you have seen before.',

  'story.chapter.shalefall.title': 'Shalefall',
  'story.chapter.shalefall.sub': 'Stone · Warden Cairn',
  'story.chapter.shalefall.a': 'The cliffs are quiet. No one quarries here any more.',
  'story.chapter.shalefall.b':
    'Warden Cairn stands behind a shell of stone, and behind a Hollow that was once a friend.',

  'story.chapter.cinderSteps.title': 'The Cinder Steps',
  'story.chapter.cinderSteps.sub': 'Fire · Warden Ashmother',
  'story.chapter.cinderSteps.a':
    'The kilns on the steps went cold long ago. The fires here now burn without warmth.',
  'story.chapter.cinderSteps.b':
    'Warden Ashmother tends them. She has waited a long time for someone to come.',

  'story.chapter.stormfield.title': 'Stormfield',
  'story.chapter.stormfield.sub': 'Spark · Warden Glass',
  'story.chapter.stormfield.a':
    'The sky never settles here. Warden Glass strings cold light between her Hollows like wire.',
  'story.chapter.stormfield.b': 'Break the chain. One last keeper is waiting to come home.',

  // ------------------------------------------------------------------ where the story turns (after a homecoming)
  'story.turn.greenwake.title': 'A hearth that keeps itself',
  'story.turn.greenwake.a':
    'Two keepers sleep at your hearth. The garden grows without a word from you.',
  'story.turn.greenwake.b':
    'You know how to keep a hearth now. Further down the road, you learn what a ring costs.',

  'story.turn.lowFens.title': 'They were companions',
  'story.turn.lowFens.a':
    "Warden Sluice said it plainly. Every Hollow was once a keeper's companion.",
  'story.turn.lowFens.b':
    'The Hollow that guards each Warden is their own. You watch Pailican fill its bill, and you think about that.',

  'story.turn.shalefall.title': 'It hesitated',
  'story.turn.shalefall.a':
    "Warden Cairn's Hollow flinched before it struck you. Something in it still remembers.",
  'story.turn.shalefall.b': 'If a Hollow can remember, perhaps a Hollow can be mended.',

  'story.turn.cinderSteps.title': 'A ring returned',
  'story.turn.cinderSteps.a':
    "You gave the broken ring back to Ashmother's Hollow, and it woke. It knew her.",
  'story.turn.cinderSteps.b': 'An ember taken can be given back.',

  'story.turn.stormfield.title': 'The mending bench',
  'story.turn.stormfield.a':
    'Glimmoth lights the lamps, and the bench by the forge is ready. Bring a Hollow home with its ember and it becomes a keeper again.',
  'story.turn.stormfield.b': 'Six keepers, six blessings. Only the Ringworks is left.',

  // ------------------------------------------------------------------ the Wardens' own words (said in-scene)
  'story.warden.highDraught.before':
    'Turn back, traveller. The wind does not carry anyone home any more.',
  'story.warden.highDraught.after': 'I only wanted it to stay. Take the ring. Let the wind go.',
  'story.warden.greenwake.before': 'Everything I grew, I lost. A ring does not wilt.',
  'story.warden.greenwake.after': 'It was so green here once. Go on. See if it comes back.',
  'story.warden.lowFens.before':
    "You break them as if they were nothing. Every Hollow was a keeper's companion. This one was mine.",
  'story.warden.lowFens.after':
    'It used to fill its bill at this river. I could not bear to watch it grow old.',
  'story.warden.shalefall.before': 'Stone does not leave. That is all I ever asked of it.',
  'story.warden.shalefall.after': 'You saw it too. It did not want to strike you.',
  'story.warden.cinderSteps.before':
    'I kept these kilns for forty winters. He promised me the fire would never go out.',
  'story.warden.cinderSteps.after':
    'The ring is broken. Give it back to my old friend, if it will take it.',
  'story.warden.stormfield.before': 'Come no closer. If the chain breaks, I am alone out here.',
  'story.warden.stormfield.after':
    'It is quiet. I had forgotten quiet. Take the little one home. It likes anything metal.',

  // ------------------------------------------------------------------ the Ringworks
  'story.ringworks.1.title': 'The Ringworks',
  'story.ringworks.1.a':
    'Six rings have turned from cold to warm behind you. The road ends at a forge that gives no heat.',
  'story.ringworks.1.b': 'Your keepers stay home. Only their warmth comes with you.',
  'story.ringworks.2.title': 'The Ringwright',
  'story.ringworks.2.a':
    'He was once the best keeper in the valley. When his oldest companion died, every blessing it had lent him died too.',
  'story.ringworks.2.b':
    'He swore never to depend on a living thing again. He learned to keep the ember without the creature.',
  'story.ringworks.2.c': 'Six blessings against six stolen rings.',

  'story.ringwright.before':
    'You carry six borrowed things, traveller. Every one of them will leave you. Mine cannot.',
  'story.ringwright.middle': 'Do you know what it is to watch the light go out of a friend?',
  'story.ringwright.after': 'I kept its ember so that I would never lose it. I lost it anyway.',

  // ------------------------------------------------------------------ the last page: the choice (D-008)
  'story.ending.choice.a':
    'The rings are broken. In your hand is the ember of his oldest companion.',
  'story.ending.choice.b':
    'Its Hollow stands in front of you, and waits. What you do with the ember is the ending.',
  'story.ending.choice.mend.label': 'Mend it',
  'story.ending.choice.mend.blurb': 'Give the ember back to the Hollow.',
  'story.ending.choice.keep.label': 'Keep it',
  'story.ending.choice.keep.blurb': 'Wear the ember as a seventh ring.',

  // The warm ending.
  'story.ending.warm.1.title': 'The Hollow wakes',
  'story.ending.warm.1.a':
    'You hold out the ember. The cold light goes out, and something warm opens its eyes.',
  'story.ending.warm.1.b': 'The Ringwright says its name. He weeps.',
  'story.ending.warm.2.title': 'The valley',
  'story.ending.warm.2.a': 'One by one, the old hearthstones of the valley light.',
  'story.ending.warm.2.b':
    'Hollows come in from the dark and sit down by the fires. There is a mending bench at every one.',
  'story.ending.warm.3.title': 'And home again',
  'story.ending.warm.3.a': 'You walk the road back the way you came. Every ring you pass is warm.',
  'story.ending.warm.3.b':
    'Six keepers are waiting. Kilnback has kept the forge going. That is the whole book, read in a circle.',

  // The cold ending: one quiet page.
  'story.ending.cold.title': 'A seventh ring',
  'story.ending.cold.a': 'You close your hand. The ember cools into a ring, and the ring fits.',
  'story.ending.cold.b':
    'Your lantern burns the colour of frost. Nothing you carry can leave you now. Nothing is lent to you either.',
  'story.ending.cold.turnBack': 'Turn back the page',

  // ------------------------------------------------------------------ credits
  'story.credits.title': 'Hearthwild',
  'story.credits.byline': 'A picture book by the hearth',
  'story.credits.engine': 'Built on the ThunderClap engine',
  'story.credits.craft': 'Every picture and every sound in this book is made by its own code.',
  'story.credits.thanks': 'Thank you for keeping the hearth.',
  'story.credits.after': 'The hearth does not wait. Go home and tend it.',
} as const;

export type StoryLineId = keyof typeof STORY;

/**
 * Every `{param}` used by a story line, and what to pass. Story text takes none today: the
 * names are written out so each page reads as a sentence someone wrote. The test keeps this
 * honest if that changes.
 */
export const STORY_PARAMS: Partial<Record<StoryLineId, Readonly<Record<string, string>>>> = {};

// ---------------------------------------------------------------------- plates

/**
 * The painted plates the story pages assume (art/journey map these to painters). The first
 * eleven are the pitch's own plates, by chapter; the rest are new compositions in that style.
 */
export const PLATE_IDS = [
  /** Pitch ch. 1: the Ringwright among Hollows, six stolen rings chained above him. */
  'ringwright',
  /** A single Hollow: a dark husk in a cold wood, frost light where its heart was. */
  'hollow',
  /** Pitch ch. 2: dusk at the hearthstone, the traveller with the lantern, a Hollow at the edge. */
  'hearthDusk',
  /** Pitch ch. 4: keepers at work around the hearthstone at dusk. */
  'hearthAtWork',
  /** Pitch ch. 10: the parchment map, the dashed road, a lantern travelling along it. */
  'road',
  /** One per region: its painted backdrop in the blight palette, the Warden small and frost-lit. */
  'region.highDraught',
  'region.greenwake',
  'region.lowFens',
  'region.shalefall',
  'region.cinderSteps',
  'region.stormfield',
  /** A Warden kneeling beside their own stilled Hollow (used for the Low Fens and Shalefall turns). */
  'wardenAndHollow',
  /** A Hollow warming as a cracked ring is held out to it (the Cinder Steps turn). */
  'ringReturned',
  /** The mending bench by the forge at night, lamps lit, Glimmoth above (the Stormfield turn). */
  'mendingBench',
  /** The Ringworks: a cold forge at the end of the road, six rings turned warm behind. */
  'ringworks',
  /** The last page: the traveller holding an ember out, the old Hollow in front, the Ringwright kneeling. */
  'lastPage',
  /** Warm ending: the Hollow awake and warm, the Ringwright beside it. */
  'endingWake',
  /** Warm ending: the valley at night, hearthstones lighting one by one. */
  'endingValley',
  /** Warm ending and credits: your hearth, six keepers, the traveller coming up the road. */
  'homeAgain',
  /** Cold ending: the traveller alone, the lantern frost, seven rings. */
  'endingCold',
] as const;
export type PlateId = (typeof PLATE_IDS)[number];

// ---------------------------------------------------------------------- pages

/** One page of the book: a plate, an optional part heading and title, and its sentences. */
export interface StoryPage {
  plate: PlateId;
  /** Small heading above the title ("Part two · what a ring costs"). */
  kicker?: StoryLineId;
  title?: StoryLineId;
  /** Shown under the title in small type ("Wind · Warden Gale"). */
  sub?: StoryLineId;
  /** Body sentences, in order; reveal them one at a time. */
  body: readonly StoryLineId[];
  /** A closing line set apart from the body (the one rule, "Six blessings against…"). */
  closing?: StoryLineId;
}

function chapter(region: RegionId, kicker?: StoryLineId): readonly StoryPage[] {
  return [
    {
      plate: `region.${region}`,
      kicker,
      title: `story.chapter.${region}.title`,
      sub: `story.chapter.${region}.sub`,
      body: [`story.chapter.${region}.a`, `story.chapter.${region}.b`],
    },
  ];
}

/** Every run of pages the game shows, by name. Each is skippable; none carries a rule. */
export const STORY_SEQUENCES = {
  prologue: [
    {
      plate: 'ringwright',
      title: 'story.prologue.1.title',
      body: ['story.prologue.1.a', 'story.prologue.1.b', 'story.prologue.1.c'],
    },
    {
      plate: 'hollow',
      title: 'story.prologue.2.title',
      body: ['story.prologue.2.a', 'story.prologue.2.b'],
    },
    {
      plate: 'hearthDusk',
      title: 'story.prologue.3.title',
      body: ['story.prologue.3.a', 'story.prologue.3.b'],
      closing: 'story.prologue.3.rule',
    },
  ],

  // Before each region (the part heading sits on the first chapter of each part).
  'chapter.highDraught': chapter('highDraught', 'story.part.1'),
  'chapter.greenwake': chapter('greenwake'),
  'chapter.lowFens': chapter('lowFens', 'story.part.2'),
  'chapter.shalefall': chapter('shalefall'),
  'chapter.cinderSteps': chapter('cinderSteps', 'story.part.3'),
  'chapter.stormfield': chapter('stormfield'),

  // After a homecoming, where the story turns. The High Draught has none: that homecoming
  // belongs to the nest and the first blessing.
  'turn.greenwake': [
    {
      plate: 'hearthAtWork',
      title: 'story.turn.greenwake.title',
      body: ['story.turn.greenwake.a', 'story.turn.greenwake.b'],
    },
  ],
  'turn.lowFens': [
    {
      plate: 'wardenAndHollow',
      title: 'story.turn.lowFens.title',
      body: ['story.turn.lowFens.a', 'story.turn.lowFens.b'],
    },
  ],
  'turn.shalefall': [
    {
      plate: 'wardenAndHollow',
      title: 'story.turn.shalefall.title',
      body: ['story.turn.shalefall.a', 'story.turn.shalefall.b'],
    },
  ],
  'turn.cinderSteps': [
    {
      plate: 'ringReturned',
      title: 'story.turn.cinderSteps.title',
      body: ['story.turn.cinderSteps.a', 'story.turn.cinderSteps.b'],
    },
  ],
  'turn.stormfield': [
    {
      plate: 'mendingBench',
      title: 'story.turn.stormfield.title',
      body: ['story.turn.stormfield.a', 'story.turn.stormfield.b'],
    },
  ],

  ringworks: [
    {
      plate: 'road',
      kicker: 'story.part.last',
      title: 'story.ringworks.1.title',
      body: ['story.ringworks.1.a', 'story.ringworks.1.b'],
    },
    {
      plate: 'ringworks',
      title: 'story.ringworks.2.title',
      body: ['story.ringworks.2.a', 'story.ringworks.2.b'],
      closing: 'story.ringworks.2.c',
    },
  ],

  // The page the choice is made on (the two labels and blurbs are `story.ending.choice.*`).
  endingChoice: [
    {
      plate: 'lastPage',
      kicker: 'story.part.last',
      body: ['story.ending.choice.a', 'story.ending.choice.b'],
    },
  ],
  endingWarm: [
    {
      plate: 'endingWake',
      title: 'story.ending.warm.1.title',
      body: ['story.ending.warm.1.a', 'story.ending.warm.1.b'],
    },
    {
      plate: 'endingValley',
      title: 'story.ending.warm.2.title',
      body: ['story.ending.warm.2.a', 'story.ending.warm.2.b'],
    },
    {
      plate: 'homeAgain',
      title: 'story.ending.warm.3.title',
      body: ['story.ending.warm.3.a', 'story.ending.warm.3.b'],
    },
  ],
  endingCold: [
    {
      plate: 'endingCold',
      title: 'story.ending.cold.title',
      body: ['story.ending.cold.a', 'story.ending.cold.b'],
    },
  ],
  credits: [
    {
      plate: 'homeAgain',
      title: 'story.credits.title',
      sub: 'story.credits.byline',
      body: ['story.credits.engine', 'story.credits.craft', 'story.credits.thanks'],
      closing: 'story.credits.after',
    },
  ],
} as const satisfies Record<string, readonly StoryPage[]>;

export type StorySequenceId = keyof typeof STORY_SEQUENCES;

/** The chapter page shown before a region. */
export function chapterSequence(region: RegionId): StorySequenceId {
  return `chapter.${region}`;
}

/** The page shown after that region's homecoming, or null where the story does not turn. */
export function turnSequence(region: RegionId): StorySequenceId | null {
  const id = `turn.${region}`;
  return id in STORY_SEQUENCES ? (id as StorySequenceId) : null;
}

/** What a Warden says before the fight and after their ring breaks. */
export function wardenLines(region: RegionId): { before: StoryLineId; after: StoryLineId } {
  return { before: `story.warden.${region}.before`, after: `story.warden.${region}.after` };
}

// ------------------------------------------------------------- shell pickup

/** Registry pickup (content/lines/index.ts globs for `LINES`). */
export const LINES: Record<string, string> = STORY;

/** A page as the story reader takes it: the page plus a stable id for tests and the DOM. */
export type ReaderPage = StoryPage & { id: string };

const readerPages = (name: string, pages: readonly StoryPage[]): ReaderPage[] =>
  pages.map((p, i) => ({ ...p, id: `${name}.${i + 1}` }));

/**
 * Every sequence by name for the story reader (`scenes/story/pages.ts`), plus the two names the
 * flow uses for the endings: `mend` (warm) and `keep` (cold).
 */
export const STORY_PAGES: Record<string, ReaderPage[]> = {
  ...Object.fromEntries(
    Object.entries(STORY_SEQUENCES).map(([name, pages]) => [name, readerPages(name, pages)]),
  ),
  mend: readerPages('mend', STORY_SEQUENCES.endingWarm),
  keep: readerPages('keep', STORY_SEQUENCES.endingCold),
};
