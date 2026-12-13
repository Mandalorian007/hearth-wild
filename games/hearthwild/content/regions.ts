/**
 * Stage data for the road (game-design §3): three stages per region (two glades and the
 * Warden's ground) and two for the Ringworks (the yard and the Ringwright).
 * Also the kit a traveller is expected to carry at each point of the story, which is what
 * the headless bot proves every stage against.
 */
import type { DestinationId, ExpeditionKit, RegionId, ResourceId } from '../rules/types';
import { REGIONS } from '../rules/types';
import type { HollowKind } from './enemies';
import type { WardenId } from './wardens';

export interface CircleDef {
  x: number;
  y: number;
  r: number;
}

/** An axis-aligned strip of brambles: slows the traveller to a crawl; a dash clears it. */
export interface BrambleDef {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpawnDef {
  kind: HollowKind;
  /** Offset from the encounter centre. */
  dx: number;
  dy: number;
}

export interface EncounterDef {
  x: number;
  y: number;
  /** The Hollows rise when the traveller comes this close (or when they come hunting). */
  radius: number;
  /** Each wave rises when the one before is broken. */
  waves: readonly (readonly SpawnDef[])[];
  /** The Warden who stands here with their companion Hollow, if any. */
  warden?: WardenId;
}

export interface NodeDef {
  x: number;
  y: number;
  resource: ResourceId;
  amount: number;
}

/** A one-time prompt shown when the traveller first comes near. */
export interface HintDef {
  x: number;
  y: number;
  radius: number;
  /** Line id in `content/lines/combat.ts`. */
  id: string;
}

export interface StageDef {
  /** `<destination>-<n>`, n from 1. */
  id: string;
  destination: DestinationId;
  /** 0-based position in the destination's stage list. */
  index: number;
  ground: 'glade' | 'warden' | 'finale';
  width: number;
  height: number;
  start: { x: number; y: number };
  /** Where the way on opens once the stage is cleared. */
  exit: { x: number; y: number };
  obstacles: readonly CircleDef[];
  brambles: readonly BrambleDef[];
  puddles: readonly CircleDef[];
  encounters: readonly EncounterDef[];
  nodes: readonly NodeDef[];
  hints: readonly HintDef[];
  /** Most Hollows that may wind up an attack at once. */
  maxAttackers: number;
  /** Seconds of quiet before the next pack comes hunting for the lantern's warmth. */
  restless: number;
}

// ---- compact authoring helpers (pure, deterministic; run once at module load) ----

const KIND_OF: Record<string, HollowKind> = {
  s: 'stalker',
  f: 'flit',
  p: 'spitter',
  b: 'brute',
  w: 'wick',
};
const RING_OF: Record<HollowKind, number> = {
  stalker: 190,
  flit: 130,
  spitter: 320,
  brute: 170,
  wick: 40,
};

/** `'s s f'` → spawns fanned out on the far side of the encounter centre. */
function wave(spec: string): SpawnDef[] {
  const kinds = spec.split(' ').map((c) => KIND_OF[c]!);
  const fan = kinds.filter((k) => k !== 'wick').length;
  let i = 0;
  return kinds.map((kind) => {
    if (kind === 'wick') return { kind, dx: RING_OF.wick, dy: 0 };
    const a = fan === 1 ? 0 : -1.4 + (2.8 * i) / (fan - 1);
    i += 1;
    const r = RING_OF[kind];
    return { kind, dx: Math.round(Math.cos(a) * r), dy: Math.round(Math.sin(a) * r) };
  });
}

function enc(x: number, y: number, ...waves: string[]): EncounterDef {
  return { x, y, radius: 470, waves: waves.map(wave) };
}

function wardenEnc(x: number, y: number, warden: WardenId): EncounterDef {
  return { x, y, radius: 560, waves: [[]], warden };
}

/** Small deterministic scatter for rocks and nodes (not the game RNG: this is authoring). */
function scatter(
  seed: number,
  count: number,
  width: number,
  height: number,
  keepOut: readonly CircleDef[],
  size: readonly [number, number],
): CircleDef[] {
  let s = (seed * 2654435761) >>> 0;
  const rnd = () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
  const out: CircleDef[] = [];
  for (let tries = 0; out.length < count && tries < 400; tries++) {
    const r = Math.round(size[0] + (size[1] - size[0]) * rnd());
    const x = Math.round(160 + (width - 320) * rnd());
    const y = Math.round(160 + (height - 320) * rnd());
    const clash = [...keepOut, ...out].some((c) => Math.hypot(c.x - x, c.y - y) < c.r + r + 70);
    if (!clash) out.push({ x, y, r });
  }
  return out;
}

interface StageSpec {
  ground?: StageDef['ground'];
  width?: number;
  height?: number;
  encounters: EncounterDef[];
  /** Two resources: the first is the main one the next building needs. */
  loot: readonly [ResourceId, ResourceId] | null;
  brambles?: BrambleDef[];
  puddles?: CircleDef[];
  hints?: HintDef[];
  maxAttackers: number;
  rocks?: number;
}

let stageSeed = 1;

function stage(destination: DestinationId, index: number, spec: StageSpec): StageDef {
  const width = spec.width ?? 3000;
  const height = spec.height ?? 1700;
  const seed = stageSeed++;
  const start = { x: 220, y: Math.round(height / 2) };
  const exit = { x: width - 180, y: Math.round(height / 2) };
  const brambles = spec.brambles ?? [];
  const puddles = spec.puddles ?? [];
  const keepOut: CircleDef[] = [
    { ...start, r: 240 },
    { ...exit, r: 200 },
    ...spec.encounters.map((e) => ({ x: e.x, y: e.y, r: e.warden ? 520 : 400 })),
    ...brambles.map((b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2, r: Math.max(b.w, b.h) / 2 })),
    ...puddles,
  ];
  const obstacles = scatter(seed * 7 + 1, spec.rocks ?? 7, width, height, keepOut, [46, 88]);
  const nodes: NodeDef[] = spec.loot
    ? scatter(seed * 13 + 5, 4, width, height, [...keepOut, ...obstacles], [30, 30]).map(
        (c, i) => ({
          x: c.x,
          y: c.y,
          resource: spec.loot![i < 3 ? 0 : 1],
          amount: 2,
        }),
      )
    : [];
  return {
    id: `${destination}-${index + 1}`,
    destination,
    index,
    ground: spec.ground ?? 'glade',
    width,
    height,
    start,
    exit,
    obstacles,
    brambles,
    puddles,
    encounters: spec.encounters,
    nodes,
    hints: spec.hints ?? [],
    maxAttackers: spec.maxAttackers,
    restless: 22,
  };
}

function wardenStage(
  destination: DestinationId,
  index: number,
  warden: WardenId,
  guards: string,
  spec: Partial<StageSpec> & { loot: StageSpec['loot']; maxAttackers: number },
): StageDef {
  return stage(destination, index, {
    ground: 'warden',
    width: 2600,
    height: 1600,
    rocks: 4,
    ...spec,
    encounters: [enc(820, 800, guards), wardenEnc(1800, 800, warden)],
  });
}

/**
 * What the nodes of each region give: the material the *next* hearth building needs, so its
 * cost is reachable before the keeper that produces it has come home (game-design §5).
 */
export const REGION_LOOT: Record<RegionId, readonly [ResourceId, ResourceId]> = {
  highDraught: ['wood', 'stone'], // nest, sawmill
  greenwake: ['fibre', 'wood'], // garden bed
  lowFens: ['wood', 'stone'], // still
  shalefall: ['stone', 'fibre'], // quarry
  cinderSteps: ['ore', 'stone'], // forge
  stormfield: ['ore', 'wood'], // dynamo, lamps
};

export const STAGES: Record<DestinationId, readonly StageDef[]> = {
  // 1. Wind. Teaches telegraphs and the sidestep, then eating and Flits, then a Warden.
  highDraught: [
    stage('highDraught', 0, {
      loot: REGION_LOOT.highDraught,
      maxAttackers: 1,
      encounters: [enc(900, 850, 's'), enc(1700, 700, 's s', 's'), enc(2450, 900, 's s', 's s')],
      hints: [{ x: 900, y: 850, radius: 520, id: 'hint.sidestep' }],
    }),
    stage('highDraught', 1, {
      loot: REGION_LOOT.highDraught,
      maxAttackers: 3,
      encounters: [
        enc(880, 760, 'f f f', 'f f'),
        enc(1650, 950, 's s', 's f f'),
        enc(2400, 800, 'f f f s', 's s', 's f f f'),
      ],
      hints: [
        { x: 880, y: 760, radius: 520, id: 'hint.flits' },
        { x: 1650, y: 950, radius: 520, id: 'hint.eat' },
      ],
    }),
    wardenStage('highDraught', 2, 'gale', 's f f f', {
      loot: REGION_LOOT.highDraught,
      maxAttackers: 3,
      hints: [{ x: 1800, y: 800, radius: 640, id: 'hint.warden' }],
    }),
  ],
  // 2. Leaf. A bramble strip only Gale Step crosses quickly; Flit swarms; Spitters.
  greenwake: [
    stage('greenwake', 0, {
      loot: REGION_LOOT.greenwake,
      maxAttackers: 3,
      brambles: [{ x: 1180, y: 0, w: 380, h: 1700 }],
      encounters: [
        enc(760, 850, 'f f f', 'f f f'),
        enc(1960, 800, 'p s', 's s'),
        enc(2560, 900, 'f f f p', 's s', 'p p s'),
      ],
      hints: [{ x: 1100, y: 850, radius: 900, id: 'hint.bramble' }],
    }),
    stage('greenwake', 1, {
      loot: REGION_LOOT.greenwake,
      maxAttackers: 3,
      brambles: [{ x: 1900, y: 500, w: 300, h: 700 }],
      encounters: [
        enc(850, 900, 's s p', 's p'),
        enc(1600, 700, 'f f f', 'f f f s'),
        enc(2500, 850, 'p p s s', 's s f f f'),
      ],
      hints: [{ x: 850, y: 900, radius: 520, id: 'hint.spitter' }],
    }),
    wardenStage('greenwake', 2, 'briar', 'p s s', {
      loot: REGION_LOOT.greenwake,
      maxAttackers: 3,
    }),
  ],
  // 3. Water. Standing puddles; the Wick ("snuff the cold light").
  lowFens: [
    stage('lowFens', 0, {
      loot: REGION_LOOT.lowFens,
      maxAttackers: 3,
      puddles: [
        { x: 1300, y: 600, r: 150 },
        { x: 2050, y: 1050, r: 170 },
      ],
      encounters: [
        enc(900, 850, 'w s s', 's s'),
        enc(1700, 800, 'f f f p', 's p'),
        enc(2480, 850, 'w p s s', 's s f f f'),
      ],
      hints: [{ x: 900, y: 850, radius: 520, id: 'hint.wick' }],
    }),
    stage('lowFens', 1, {
      loot: REGION_LOOT.lowFens,
      maxAttackers: 3,
      puddles: [
        { x: 1250, y: 1000, r: 160 },
        { x: 2000, y: 600, r: 150 },
      ],
      encounters: [
        enc(880, 780, 'w p p', 's s'),
        enc(1650, 900, 's s s', 'p p f f f'),
        enc(2450, 820, 'w f f f', 's s p', 'w s s'),
      ],
    }),
    wardenStage('lowFens', 2, 'sluice', 'w s s p', {
      loot: REGION_LOOT.lowFens,
      maxAttackers: 3,
      puddles: [
        { x: 1500, y: 450, r: 150 },
        { x: 1550, y: 1180, r: 150 },
        { x: 2200, y: 800, r: 130 },
      ],
    }),
  ],
  // 4. Stone. The Brute; plated Hollows; a shell to crack.
  shalefall: [
    stage('shalefall', 0, {
      loot: REGION_LOOT.shalefall,
      maxAttackers: 3,
      encounters: [
        enc(900, 850, 'b', 's s'),
        enc(1700, 750, 'b f f f', 's p'),
        enc(2450, 900, 's s p', 'b', 'b f f f'),
      ],
      hints: [{ x: 900, y: 850, radius: 520, id: 'hint.brute' }],
    }),
    stage('shalefall', 1, {
      loot: REGION_LOOT.shalefall,
      maxAttackers: 3,
      encounters: [
        enc(880, 800, 'b p', 's s p'),
        enc(1650, 920, 'w s s f f f', 'b'),
        enc(2450, 800, 'b s s', 'b p p'),
      ],
    }),
    wardenStage('shalefall', 2, 'cairn', 'w b', {
      loot: REGION_LOOT.shalefall,
      maxAttackers: 3,
      hints: [{ x: 1800, y: 800, radius: 640, id: 'hint.shell' }],
    }),
  ],
  // 5. Fire. Mixed packs; ground that burns where attacks land.
  cinderSteps: [
    stage('cinderSteps', 0, {
      loot: REGION_LOOT.cinderSteps,
      maxAttackers: 3,
      encounters: [
        enc(900, 820, 's s p p', 'b'),
        enc(1700, 900, 'b f f f', 's s p'),
        enc(2480, 800, 'w b p', 's s s f f f'),
      ],
    }),
    stage('cinderSteps', 1, {
      loot: REGION_LOOT.cinderSteps,
      maxAttackers: 4,
      encounters: [
        enc(880, 880, 'f f f s s', 'p p s'),
        enc(1650, 760, 'w p p s', 'b s'),
        enc(2450, 880, 'b s s', 'f f f p', 'b p'),
      ],
    }),
    wardenStage('cinderSteps', 2, 'ashmother', 'b p p', {
      loot: REGION_LOOT.cinderSteps,
      maxAttackers: 3,
    }),
  ],
  // 6. Spark. Mixed packs; broken Hollows discharge.
  stormfield: [
    stage('stormfield', 0, {
      loot: REGION_LOOT.stormfield,
      maxAttackers: 4,
      encounters: [
        enc(900, 850, 'f f f s s', 'p p s'),
        enc(1700, 780, 'b p p', 's s s'),
        enc(2480, 880, 'w s s s', 'f f f p', 'b s s'),
      ],
    }),
    stage('stormfield', 1, {
      loot: REGION_LOOT.stormfield,
      maxAttackers: 4,
      encounters: [
        enc(880, 800, 'b b', 's s p p'),
        enc(1650, 900, 'w p p f f f', 'b s s'),
        enc(2450, 800, 's s s p', 'b f f f', 'w b p p'),
      ],
    }),
    wardenStage('stormfield', 2, 'glass', 'w s s p p', {
      loot: REGION_LOOT.stormfield,
      maxAttackers: 3,
      hints: [{ x: 1800, y: 800, radius: 640, id: 'hint.chain' }],
    }),
  ],
  // The last page: the yard, then the Ringwright.
  ringworks: [
    stage('ringworks', 0, {
      loot: null,
      maxAttackers: 4,
      encounters: [
        enc(900, 850, 'b s s f f f', 'p p s s'),
        enc(1700, 800, 'w p p s s', 'b b'),
        enc(2480, 850, 'b b', 'f f f p p', 'w s s s b'),
      ],
    }),
    stage('ringworks', 1, {
      ground: 'finale',
      width: 2200,
      height: 1500,
      rocks: 0,
      loot: null,
      maxAttackers: 3,
      encounters: [wardenEnc(1250, 750, 'ringwright')],
    }),
  ],
};

/** Every stage in road order. */
export const ALL_STAGES: readonly StageDef[] = [...REGIONS, 'ringworks' as const].flatMap(
  (d) => STAGES[d],
);

export function stageById(id: string): StageDef | undefined {
  return ALL_STAGES.find((s) => s.id === id);
}

/**
 * The kit a traveller is expected to carry at each point of the story (a sensible, not a
 * perfect, hearth). The bot must win every stage with exactly this; a better hearth only helps.
 */
export const EXPECTED_KIT: Record<DestinationId, ExpeditionKit> = {
  // No keeper yet: the lantern, the sidestep and a pack of berries.
  highDraught: { maxFlame: 100, staffLevel: 0, loadout: [], berries: 4, tonics: 0 },
  // Twigjack is home: one slot.
  greenwake: {
    maxFlame: 100,
    staffLevel: 0,
    loadout: [{ blessing: 'galeStep', tier: 1, dimmed: false }],
    berries: 4,
    tonics: 0,
  },
  // Rank 2: two slots; a bound staff.
  lowFens: {
    maxFlame: 100,
    staffLevel: 1,
    loadout: [
      { blessing: 'galeStep', tier: 1, dimmed: false },
      { blessing: 'rootSnare', tier: 1, dimmed: false },
    ],
    berries: 4,
    tonics: 0,
  },
  // Pailican is home: tonics, a mosswoven cloak, Gale Step at tier II.
  shalefall: {
    maxFlame: 120,
    staffLevel: 1,
    loadout: [
      { blessing: 'galeStep', tier: 2, dimmed: false },
      { blessing: 'tideWall', tier: 1, dimmed: false },
    ],
    berries: 4,
    tonics: 2,
  },
  // Rank 4: three slots.
  cinderSteps: {
    maxFlame: 120,
    staffLevel: 1,
    loadout: [
      { blessing: 'galeStep', tier: 2, dimmed: false },
      { blessing: 'tideWall', tier: 1, dimmed: false },
      { blessing: 'stoneSkin', tier: 1, dimmed: false },
    ],
    berries: 4,
    tonics: 2,
  },
  // The forge is lit: a forge-lit staff, Kiln Breath.
  stormfield: {
    maxFlame: 140,
    staffLevel: 2,
    loadout: [
      { blessing: 'galeStep', tier: 2, dimmed: false },
      { blessing: 'tideWall', tier: 2, dimmed: false },
      { blessing: 'kilnBreath', tier: 1, dimmed: false },
    ],
    berries: 4,
    tonics: 2,
  },
  // Rank 6: four slots, the early keepers near mastery.
  ringworks: {
    maxFlame: 160,
    staffLevel: 3,
    loadout: [
      { blessing: 'galeStep', tier: 3, dimmed: false },
      { blessing: 'tideWall', tier: 2, dimmed: false },
      { blessing: 'kilnBreath', tier: 2, dimmed: false },
      { blessing: 'chainSpark', tier: 1, dimmed: false },
    ],
    berries: 5,
    tonics: 3,
  },
};
