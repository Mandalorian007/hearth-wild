import { describe, expect, it } from 'vitest';
import { BLESSINGS, ELEMENTS, KEEPERS, REGIONS } from '../../rules/types';
import {
  chapterSequence,
  PLATE_IDS,
  STORY,
  STORY_PARAMS,
  STORY_SEQUENCES,
  type StoryLineId,
  type StoryPage,
  turnSequence,
  wardenLines,
} from './story';
import {
  CHIP_MAX,
  HOWTO_CONTROLS,
  PROMPT_MAX,
  TUTORIAL,
  TUTORIAL_KEYS,
  TUTORIAL_PARAMS,
} from './tutorial';
import {
  blessingBlurb,
  blessingName,
  elementName,
  fmt,
  keeperBlurb,
  keeperJoins,
  keeperName,
  keeperWork,
  paramsOf,
  regionBlurb,
  regionInline,
  regionName,
  tierName,
  UI,
  UI_PARAMS,
  wardenName,
} from './ui';

type Lines = Readonly<Record<string, string>>;
type ParamDocs = Readonly<Record<string, Readonly<Record<string, string>> | undefined>>;

const MODULES: { name: string; lines: Lines; params: ParamDocs; prefix: string }[] = [
  { name: 'story', lines: STORY, params: STORY_PARAMS, prefix: 'story.' },
  { name: 'tutorial', lines: TUTORIAL, params: TUTORIAL_PARAMS, prefix: 'tutorial.' },
  { name: 'ui', lines: UI, params: UI_PARAMS, prefix: 'ui.' },
];
const ALL: [string, string][] = MODULES.flatMap((m) => Object.entries(m.lines));

/** Words a game manual would use and the pitch never does. */
const JARGON = [
  'HP',
  'health',
  'cooldown',
  'buff',
  'debuff',
  'nerf',
  'aggro',
  'DPS',
  'XP',
  'mana',
  'stamina',
  'spawn',
  'respawn',
  'mob',
  'AoE',
  'crit',
  'loot',
  'hitbox',
  'NPC',
  'HUD',
  'UI',
  'game over',
  'kill',
  'killed',
  'dead',
  'enemy',
  'enemies',
  'damage',
  'invulnerable',
];

/** Names that keep their capital anywhere in a sentence. */
const PROPER = new Set([
  'Hearthwild',
  'ThunderClap',
  'WebGPU',
  'Chrome',
  'Edge',
  'Safari',
  // keepers
  'Twigjack',
  'Tumblemoss',
  'Pailican',
  'Grubble',
  'Kilnback',
  'Glimmoth',
  // blessings
  'Gale',
  'Step',
  'Root',
  'Snare',
  'Tide',
  'Wall',
  'Stone',
  'Skin',
  'Kiln',
  'Breath',
  'Chain',
  'Spark',
  // places
  'High',
  'Draught',
  'Greenwake',
  'Low',
  'Fens',
  'Shalefall',
  'Cinder',
  'Steps',
  'Stormfield',
  'Ringworks',
  // the cast
  'Warden',
  'Wardens',
  'Hollow',
  'Hollows',
  'Ringwright',
  'Briar',
  'Sluice',
  'Cairn',
  'Ashmother',
  'Glass',
  'Flits',
  'Brute',
  // the pitch's own chips
  'Lv',
  'Tier',
  'I',
  'II',
  'III',
]);

/** Lines that are a word dropped into another sentence, so they start lower case. */
const isInline = (id: string) => id.endsWith('.inline') || id.startsWith('ui.ledger.comfort.');

function sentenceCaseProblems(text: string): string[] {
  const out: string[] = [];
  // Split into sentences: a capital is expected after . ? … : and the pitch's middle dot.
  const words = text.split(/\s+/);
  let startOfSentence = true;
  for (const raw of words) {
    const word = raw.replace(/^[("'“]+/, '').replace(/[)"'”.,?…:;]+$/, '');
    const bare = word.replace(/'s$/, '');
    if (bare.length > 0 && !bare.startsWith('{')) {
      const upperFirst = /^[A-Z]/.test(bare);
      if (!startOfSentence && upperFirst && !PROPER.has(bare)) out.push(`capital: "${raw}"`);
      if (/^[A-Z]{2,}$/.test(bare) && !PROPER.has(bare)) out.push(`all caps: "${raw}"`);
    }
    startOfSentence = /[.?…:·]["'”)]?$/.test(raw) || raw === '·';
  }
  return out;
}

describe('story, tutorial and ui copy', () => {
  it('has no empty, padded or doubled-space lines, and ids carry their module prefix', () => {
    for (const m of MODULES) {
      expect(Object.keys(m.lines).length).toBeGreaterThan(20);
      for (const [id, text] of Object.entries(m.lines)) {
        expect(id.startsWith(m.prefix), id).toBe(true);
        expect(text.length, id).toBeGreaterThan(0);
        expect(text, id).toBe(text.trim());
        expect(text.includes('  '), id).toBe(false);
      }
    }
  });

  it('documents every {param}, and documents none that is not used', () => {
    for (const m of MODULES) {
      for (const [id, text] of Object.entries(m.lines)) {
        const used = paramsOf(text)
          .filter((p) => !(m.name === 'tutorial' && p === 'key'))
          .sort();
        const documented = Object.keys(m.params[id] ?? {}).sort();
        expect(documented, `${id} params`).toEqual(used);
      }
      for (const id of Object.keys(m.params)) expect(id in m.lines, id).toBe(true);
    }
  });

  it('names the action behind every {key} in a tutorial line', () => {
    const withKey = Object.entries(TUTORIAL)
      .filter(([, text]) => text.includes('{key}'))
      .map(([id]) => id)
      .sort();
    expect(Object.keys(TUTORIAL_KEYS).sort()).toEqual(withKey);
    // One button per prompt.
    for (const id of withKey) {
      expect(TUTORIAL[id as keyof typeof TUTORIAL].match(/\{key\}/g)!.length, id).toBe(1);
    }
  });

  it('uses no jargon', () => {
    for (const [id, text] of ALL) {
      for (const word of JARGON) {
        const re = new RegExp(`\\b${word}\\b`, word === word.toUpperCase() ? '' : 'i');
        expect(re.test(text), `${id}: "${word}" in "${text}"`).toBe(false);
      }
    }
  });

  it('is sentence case, never shouts, and never exclaims', () => {
    for (const [id, text] of ALL) {
      expect(sentenceCaseProblems(text), `${id}: "${text}"`).toEqual([]);
      expect(text.includes('!'), id).toBe(false);
      if (!isInline(id) && !text.startsWith('{')) {
        expect(/^["“]?[A-Z0-9]/.test(text), `${id} starts with a capital: "${text}"`).toBe(true);
      }
    }
  });

  it('keeps chips, prompts and notes short, and chips and prompts are not full sentences', () => {
    for (const [id, text] of Object.entries(TUTORIAL)) {
      if (id.startsWith('tutorial.objective.')) {
        expect(text.length, `${id} (${text.length})`).toBeLessThanOrEqual(CHIP_MAX);
        expect(text.endsWith('.'), id).toBe(false);
      } else if (id.startsWith('tutorial.prompt.')) {
        expect(text.length, `${id} (${text.length})`).toBeLessThanOrEqual(PROMPT_MAX);
        expect(text.endsWith('.'), id).toBe(false);
      } else if (id.startsWith('tutorial.note.')) {
        expect(text.length, `${id} (${text.length})`).toBeLessThanOrEqual(PROMPT_MAX);
        expect(text.endsWith('.'), id).toBe(true);
      } else {
        expect(text.length, id).toBeLessThanOrEqual(PROMPT_MAX);
      }
    }
    // Chips in the heads-up display and every button label stay chip-sized too.
    for (const [id, text] of Object.entries(UI)) {
      if (id.startsWith('ui.hud.') || id.startsWith('ui.common.')) {
        expect(text.length, id).toBeLessThanOrEqual(40);
      }
    }
  });

  it('keeps story sentences short enough to read at a glance', () => {
    for (const [id, text] of Object.entries(STORY)) {
      expect(text.length, `${id} (${text.length})`).toBeLessThanOrEqual(140);
      for (const sentence of text.split(/(?<=[.?…])\s+/)) {
        expect(sentence.split(/\s+/).length, `${id}: "${sentence}"`).toBeLessThanOrEqual(24);
      }
    }
  });

  it('carries the pitch word for word where the pitch gives the words', () => {
    expect(STORY['story.prologue.3.rule']).toBe('Warm light is home. Cold light is harm.');
    expect(TUTORIAL['tutorial.howto.rule']).toBe(STORY['story.prologue.3.rule']);
    expect(UI['ui.homecoming.title']).toBe('When you come home');
    expect(TUTORIAL['tutorial.prompt.offerBerry']).toBe('Hold {key} to offer a berry');
    expect(TUTORIAL['tutorial.objective.ringworks']).toBe('Six blessings against six stolen rings');
    expect(UI['ui.keeper.grubble.blurb']).toBe(
      'Digs with shovel claws and hoards shiny pebbles under its bed.',
    );
    expect(UI['ui.blessing.kilnBreath.blurb']).toBe('A sweep of flame');
    expect(UI['ui.hud.hearthRank']).toBe('Hearth level {rank}');
    expect(STORY['story.part.2']).toBe('Part two · what a ring costs');
    expect(fmt(TUTORIAL['tutorial.objective.takeRoad'], { region: 'the High Draught' })).toBe(
      'Take the road to the High Draught',
    );
  });
});

describe('story pages', () => {
  const sequences = Object.entries(STORY_SEQUENCES) as [string, readonly StoryPage[]][];

  it('has a three-page prologue that ends on the one rule', () => {
    expect(STORY_SEQUENCES.prologue).toHaveLength(3);
    expect(STORY_SEQUENCES.prologue[2].closing).toBe('story.prologue.3.rule');
  });

  it('references only real lines and plates, with at most three sentences a page', () => {
    for (const [name, pages] of sequences) {
      expect(pages.length, name).toBeGreaterThan(0);
      for (const page of pages) {
        expect(PLATE_IDS).toContain(page.plate);
        const ids = [page.kicker, page.title, page.sub, ...page.body, page.closing].filter(
          (id): id is StoryLineId => id !== undefined,
        );
        for (const id of ids) expect(STORY[id], `${name}: ${id}`).toBeTruthy();
        expect(page.body.length, name).toBeGreaterThan(0);
        expect(page.body.length, name).toBeLessThanOrEqual(3);
      }
    }
  });

  it('uses every plate and every story line', () => {
    const plates = new Set(sequences.flatMap(([, pages]) => pages.map((p) => p.plate)));
    expect([...plates].sort()).toEqual([...PLATE_IDS].sort());
    expect(new Set(PLATE_IDS).size).toBe(PLATE_IDS.length);

    const onPages = new Set(
      sequences.flatMap(([, pages]) =>
        pages.flatMap((p) => [p.kicker, p.title, p.sub, ...p.body, p.closing]),
      ),
    );
    // Said or shown in-scene rather than on a page.
    const inScene = (id: string) =>
      id.startsWith('story.warden.') ||
      id.startsWith('story.ringwright.') ||
      id.startsWith('story.ending.choice.') ||
      id === 'story.ending.cold.turnBack';
    for (const id of Object.keys(STORY)) {
      expect(onPages.has(id as StoryLineId) || inScene(id), `${id} is unused`).toBe(true);
    }
  });

  it('has a chapter page and Warden lines for every region, and the turns of the three parts', () => {
    for (const region of REGIONS) {
      const pages: readonly StoryPage[] = STORY_SEQUENCES[chapterSequence(region)];
      expect(pages[0]!.plate).toBe(`region.${region}`);
      const w = wardenLines(region);
      expect(STORY[w.before]).toBeTruthy();
      expect(STORY[w.after]).toBeTruthy();
    }
    expect(turnSequence('highDraught')).toBeNull();
    for (const region of REGIONS.slice(1)) expect(turnSequence(region)).toBe(`turn.${region}`);
    // The part headings open on regions 1, 3 and 5 (pitch ch. 10).
    const kicker = (r: (typeof REGIONS)[number]) =>
      (STORY_SEQUENCES[chapterSequence(r)] as readonly StoryPage[])[0]!.kicker;
    expect(REGIONS.map(kicker)).toEqual([
      'story.part.1',
      undefined,
      'story.part.2',
      undefined,
      'story.part.3',
      undefined,
    ]);
  });

  it('gives both endings and credits with no personal names', () => {
    expect(STORY_SEQUENCES.endingWarm.length).toBeGreaterThanOrEqual(2);
    expect(STORY_SEQUENCES.endingCold).toHaveLength(1);
    expect(STORY['story.credits.engine']).toContain('ThunderClap');
    expect(STORY['story.credits.byline']).toBe('A picture book by the hearth');
  });
});

describe('typed lookups and fmt', () => {
  it('resolves a line for every keeper, blessing, element, region and tier', () => {
    const ids = [
      ...KEEPERS.flatMap((k) => [keeperName(k), keeperBlurb(k), keeperWork(k), keeperJoins(k)]),
      ...BLESSINGS.flatMap((b) => [blessingName(b), blessingBlurb(b)]),
      ...ELEMENTS.map(elementName),
      ...[...REGIONS, 'ringworks' as const].flatMap((r) => [
        regionName(r),
        regionInline(r),
        regionBlurb(r),
        wardenName(r),
      ]),
      ...([1, 2, 3] as const).map(tierName),
    ];
    for (const id of ids) expect(UI[id], id).toBeTruthy();
  });

  it('says which blessing each keeper lends on its naming plate', () => {
    const lends: Record<string, string> = {
      twigjack: 'Gale Step',
      tumblemoss: 'Root Snare',
      pailican: 'Tide Wall',
      grubble: 'Stone Skin',
      kilnback: 'Kiln Breath',
      glimmoth: 'Chain Spark',
    };
    for (const k of KEEPERS) {
      expect(UI[keeperJoins(k)]).toContain(lends[k]);
      expect(UI[keeperJoins(k)]).toContain(UI[keeperName(k)]);
    }
  });

  it('lists a control row for each how-to-play action', () => {
    expect(HOWTO_CONTROLS.length).toBe(9);
    for (const row of HOWTO_CONTROLS) expect(TUTORIAL[row.line]).toBeTruthy();
  });

  it('fills params and leaves a missing one visible', () => {
    expect(fmt('Hearth level {rank}', { rank: 4 })).toBe('Hearth level 4');
    expect(fmt('{have} of {need}', { have: 2, need: 6 })).toBe('2 of 6');
    expect(fmt('Hold {key} to light', {})).toBe('Hold {key} to light');
    expect(fmt('No params')).toBe('No params');
    expect(paramsOf('{a} and {b} and {a}')).toEqual(['a', 'b']);
  });
});
