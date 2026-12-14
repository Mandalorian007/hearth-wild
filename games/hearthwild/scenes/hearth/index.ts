/**
 * The hearth (hearth-scene): home, played. The traveller walks the meadow, lights the
 * hearthstone, picks and carries by hand, sets plans down and helps raise them, greets the
 * keepers, chooses blessings and gear, rests, and takes the road. `rules/hearth` is the truth;
 * this scene steps it in real time, draws it through `ctx.art.stage`, and saves it through
 * `ctx.flow.saveHearth`.
 *
 * Gold marks what can be used; the one prompt on screen is for the nearest such thing. The
 * objective chip always says what to do next (`guide.ts`), with a gold trail leading there.
 */
import type { Camera, Frame } from '@thunderclap-engine/engine/render';
import { AMBIENT, BED_POSE, effects, type SpriteOpts, type Stage } from '../../art';
import { BUILDING_DEFS } from '../../content/buildings';
import { HOLLOW_DEFS } from '../../content/enemies';
import { HEARTH } from '../../content/hearth';
import { line } from '../../content/lines';
import {
  BLESSING_NAMES,
  BUILDING_NAMES,
  GEAR_NAMES,
  goodsList,
  hearthLine,
  KEEPER_NAMES,
  RESOURCE_NAMES,
} from '../../content/lines/hearth';
import { regionInline } from '../../content/lines/ui';
import type { GameCtx, GameScene } from '../../game/ctx';
import type { SceneParams } from '../../game/flow';
import type { CombatEvent, CombatInput } from '../../rules/combat';
import {
  dropGatherHold,
  type GatherHold,
  newGatherHold,
  stepGatherHold,
} from '../../rules/gather-hold';
import {
  addKeeper,
  addLight,
  type BuildingState,
  buildingOf,
  callNight,
  canPlace,
  cellsGained,
  chooseTask,
  createHearth,
  createPractice,
  dayFraction,
  dismissNight,
  drainEvents,
  eatFromStore,
  effortOf,
  figureOf,
  gatherByHand,
  type HearthEvent,
  type HearthState,
  type HollowOutcome,
  helpBuild,
  isCold,
  type LedgerRow,
  ledgerRows,
  levelThatLights,
  moveBuilding,
  nearestLitSpot,
  nightOf,
  PRACTICE_OFFSET,
  type Practice,
  packCapacity,
  packForRoad,
  phaseOf,
  placePlan,
  planCost,
  refitPractice,
  restUntilMorning,
  roadPack,
  STAND_SECONDS,
  setFigure,
  shown,
  siteHelpers,
  siteSecondsLeft,
  stepHearth,
  stepPractice,
  stockChips,
  supperNeed,
  underWork,
  unpack,
  warmthProgress,
} from '../../rules/hearth';
import { figureInReach } from '../../rules/hearth/practice';
import { kitAtHome } from '../../rules/kit';
import { hasBeat, nextDestination } from '../../rules/progress';
import {
  type BlessingId,
  type BuildingId,
  type DestinationId,
  JOBS_OF_KEEPER,
  type KeeperId,
  type ResourceId,
} from '../../rules/types';
import { confirmPanel } from '../../ui/kit';
import { clearMoments } from '../../ui/moment';
import { KitDraw, playEvents, SLOT_ACTIONS } from '../combat-kit';
import { FxPool } from '../expedition/fx';
import { GATHER_RING, holdRing } from '../hold-ring';
import { placeOfBuilding } from './card';
import { WORKBENCH_SCALE } from './gear/bench';
import { HearthGear } from './gear/hearth-gear';
import {
  berriesWanted,
  type Goal,
  nextGoal,
  packWanted,
  roadWith,
  sameGoal,
  type TutorialStep,
  workUnderWay,
} from './guide';
import { type ArrowEdge, HearthHud, type KeeperChip, type KeyOf, type PromptTone } from './hud';
import { homePages, type MenuHost, PAGE_HEARTH, PAGE_KEEPERS, PAGE_PLANS } from './menu';
import { blessingMoment, buildingMoment, packMoment, tonicMoment } from './moments';
import { HomePanels, type PanelName } from './panels';
import { momentWillSay, Space } from './space';
import { ensureHearthStyles } from './styles';
import {
  CELL,
  clockPhase,
  collectSpots,
  FOE_REACH,
  FOE_TURN,
  firstHollowSpot,
  ghostAt,
  ghostCell,
  hollowShowing,
  hollowSpot,
  isHearthState,
  keeperPose,
  keeperSpot,
  MEADOW,
  nearestNode,
  nearestSpot,
  nodeX,
  nodeY,
  plentyOf,
  resolveWalk,
  restingAt,
  SIGN,
  type Sky,
  type Spot,
  signLean,
  skyAt,
  strikeStand,
  type Vec,
} from './world';

const ZOOM = 0.8;
/** The Hollow arrow rides this far inside the page (design px): clear of chips, cards, prompt. */
const ARROW_INSET = 84;
const ARROW_TOP = 250;
const ARROW_BOTTOM = 300;
/** The treeline's horizon, above the meadow's top edge. */
const HORIZON = MEADOW.y0 - 150;
const GOLD = '#ffd983';
const INK = '#3a2e3f';
const PATH = '#e8cf9c';
const LIGHT_HOLD = 1.2;
const KEEPER_SPEED = 170;
/**
 * What the player has been told of already (D-054's once-only record). It lives for the session,
 * so a tonic brewed while the traveller was on the road is greeted at homecoming; a story loaded
 * with the thing already there is not told again.
 */
let told: { pack: boolean; tonics: boolean } | null = null;
/** A keeper that has brought a bundle in stays at its work this long before the next (s). */
const BRING_EVERY = 14;
/** The bundle a keeper carries in, by what it made: a small prop, held in front. */
const LOAD_SPRITE: Record<ResourceId, string> = {
  berries: 'berryBush',
  wood: 'deadwood',
  stone: 'looseStone',
  fibre: 'reeds',
  ore: 'looseStone',
  ingots: 'chest',
  tonics: 'chest',
};
const LOAD_SCALE: Record<ResourceId, number> = {
  berries: 0.3,
  wood: 0.36,
  stone: 0.4,
  fibre: 0.3,
  ore: 0.4,
  ingots: 0.3,
  tonics: 0.3,
};
const NOTE_SECONDS = 9;
/**
 * The meadow ignores presses for the one frame in which a panel closes, so the press that
 * closed it is not read again; the next press, however soon, is taken.
 */
const MODAL_COOL = 0.001;
/** What a Look prompt names: a building kind, a keeper, or one of the fixed things. */
type LookAt = BuildingId | KeeperId | 'hearthstone' | 'sign' | 'site';
/** How long tonight's Hollow keeps the chip after it seems to go (s). */
const NIGHT_HOLD = 1.2;
/** Keeper states that are a real problem (the rest are only news). */
const TROUBLE: ReadonlySet<string> = new Set([
  'state.hungry',
  'state.tired',
  'state.needsOre',
  'state.needsBerries',
  'state.storeFull',
]);
/** A changed hearth is saved this often; an unchanged one only for the clock, far less often. */
const SAVE_EVERY = 10;
const SAVE_IDLE = 60;
/** The sim steps once a second: the HUD is read again that often, and at once on any change. */
const HUD_EVERY = 1;
/** `data-hero` (tap-to-walk and the tests judge arrival from it) is refreshed this often. */
const HERO_EVERY = 0.08;
/** A keeper looked at hops and waves for this long. */
const GREET_SECONDS = 1.2;
/** The hearts start this far above a keeper's feet (clear of antlers and hats), this far apart. */
const GREET_LIFT = 262;
const GREET_GAP = 60;
/** How long a keeper waits beside the traveller before it goes back to what it was doing. */
const LINGER_SECONDS = 2.5;
/** A press at a hold prompt starts the ring this far, and it falls back over `KICK_SECONDS`. */
const KICK = 0.2;
const KICK_SECONDS = 0.3;
/** How long "too far" stays up after a strike that missed a Hollow. */
const MISS_SECONDS = 1.6;
/**
 * A tapped strike is kept this long, so tapping in time swings as well as holding. The road's
 * own figure (`expedition/index.ts`): a tap a moment before the hands are free is the same tap
 * in both places.
 */
const STRIKE_KEEP = 0.32;
/** How long "your hands are full" stays up after a fighting key pressed while a plan is carried. */
const HANDS_SECONDS = 2.4;
/** How near a building's ground the traveller stands to lift it, world px. */
const LIFT_REACH = 190;
/** The carrying line stays this long after a building is lifted, s. */
const CARRY_SECONDS = 3.5;
/**
 * The practice figure's post: on the edge of the road south, where nothing is ever built
 * (`ROAD_CELLS`) and the way to the sign stays open beside it.
 */
const FIGURE_AT: Vec = { x: -108, y: 560 };
/** The beat kept once the straw Hollow has been pointed out (said one time in a story). */
const TRY_BEAT = 'hearth.practice';
/** How long the gold mark and the arrow ask for a try, s. */
const TRY_SECONDS = 16;
const CREAM = '#f4ecd6';
/** How tall the straw Hollow stands (the painted Brute's height, as combat-kit draws it). */
const FIGURE_TALL = 220;
/** Half its width as drawn, shoulders and all. */
const FIGURE_HALF = 150;
/** The target over the straw Hollow's head: deep gold on cream, never frost. */
const TARGET = '#d98a2b';
const OFF = PRACTICE_OFFSET;
/** Standard-layout pad: the right stick pressed in. */

const NODE_SPRITE: Record<string, string> = {
  berries: 'berryBush',
  wood: 'deadwood',
  stone: 'looseStone',
  fibre: 'reeds',
};
const TREE_KINDS = ['sage', 'amber', 'olive', 'deep', 'dark'] as const;
const LAMPS: readonly Vec[] = [
  { x: -380, y: -330 },
  { x: 380, y: -330 },
  { x: -380, y: 380 },
  { x: 380, y: 380 },
];
interface Tree {
  x: number;
  y: number;
  id: string;
  scale: number;
  flip: boolean;
}

interface KeeperBody {
  x: number;
  y: number;
  flip: boolean;
  moving: boolean;
  placed: boolean;
  /** Carrying a bundle of this to the store (a picture only: the goods are there already). */
  load: ResourceId | null;
  /** Seconds before it brings another bundle in. */
  cool: number;
}

/** A Hollow at the edge of the light: the first one, or tonight's. */
interface Foe {
  on: boolean;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  /** Seconds since it broke, or -1. */
  broken: number;
  /** The first Hollow (it ends the first visit). */
  first: boolean;
}

type Opts = { -readonly [K in keyof SpriteOpts]: SpriteOpts[K] | undefined };

type SayTone = 'info' | 'success' | 'warn';
/** One line of news waiting its turn at the top of the page. */
interface Said {
  text: string;
  tone: SayTone;
  seconds: number;
}
/** How close a keeper may stand to the traveller before it steps aside. */
const GIVE_WAY = 84;

/** Trees round the meadow's edge, the same every visit. */
function plantTrees(): Tree[] {
  const out: Tree[] = [];
  let seed = 7;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const add = (x: number, y: number): void => {
    out.push({
      x,
      y,
      id: `tree.${TREE_KINDS[Math.floor(rnd() * TREE_KINDS.length)]}`,
      scale: 1.05 + rnd() * 0.45,
      flip: rnd() < 0.5,
    });
  };
  for (let x = MEADOW.x0 - 260; x <= MEADOW.x1 + 260; x += 210) {
    add(x + rnd() * 90, MEADOW.y0 - 20 + rnd() * 60);
    if (Math.abs(x - SIGN.x) > 420) add(x + rnd() * 90, MEADOW.y1 + 130 + rnd() * 120);
  }
  for (let y = MEADOW.y0 + 160; y <= MEADOW.y1 + 60; y += 200) {
    add(MEADOW.x0 - 120 - rnd() * 160, y + rnd() * 80);
    add(MEADOW.x1 + 120 + rnd() * 160, y + rnd() * 80);
  }
  return out;
}

class HearthScene implements GameScene {
  readonly name = 'hearth';
  private state: HearthState;
  private hud!: HearthHud;
  private panels!: HomePanels;
  private readonly trees = plantTrees();

  // The traveller.
  private readonly hero: Vec = { x: 0, y: 190 };
  private faceX = 0;
  private faceY = 1;
  private flip = false;
  private walking = false;
  private walked = 0;
  /** The swing in flight (the fight's own, mirrored for the gather ring), or -1. */
  private swing = -1;
  private missT = 0;
  private strikeKeep = 0;
  /** The pointer is where a strike or a blessing is aimed (a mouse in hand, as on the road). */
  private mouseAim = false;
  private readonly aim: Vec = { x: 0, y: 0 };
  private handsT = 0;
  /** The carried plan is held under the mouse pointer (else a step in front). */
  private ghostMouse = false;
  /** What stands in the way of the carried plan (its footprint in cells), or null. */
  private blocker: CellRect | null = null;
  private readonly blockRect: CellRect = { x: 0, y: 0, w: 0, h: 0 };
  private pointerWas = false;
  /**
   * The fighting kit at home: the road's own fight on a quiet field (rules/hearth/practice),
   * with a straw figure to try things on and tonight's Hollow when there is one.
   */
  private practice!: Practice;
  private kit!: KitDraw;
  private readonly fx = new FxPool(40);
  private readonly pin: CombatInput = {
    moveX: 0,
    moveY: 0,
    aim: null,
    strike: false,
    sidestep: false,
    blessing: -1,
    eat: false,
    interact: false,
  };
  /** The practice figure's id in the fight, kept after it falls (its last marks are warm too). */
  private figId = -1;
  private readonly isStraw = (id: number): boolean => id === this.figId;
  // Counted for the tests and the touch layer (`data-*` on the HUD root), written on change.
  private strikes = 0;
  private sidesteps = 0;
  private casts = 0;
  private bites = 0;
  private figureHits = 0;
  private figureFalls = 0;
  /**
   * The invitation to the straw Hollow: owed once when the figure first stands in a story
   * ('first'), and again when new gear is taken or a blessing is changed at home ('kit').
   */
  private tryOwed: '' | 'first' | 'kit' = '';
  /** The invitation owed is for a change just made: it does not wait for the news to be quiet. */
  private tryNow = false;
  /** Seconds the figure still wears its bright mark and the arrow points to it. */
  private tryT = 0;
  private tryShown = false;
  /** This sitting began in the opening: the figure is not pointed out until the next one. */
  private readonly opening: boolean;
  /** What was worn and carried at the last look (-1 before the first). */
  private kitGear = -1;
  private readonly kitSlots: (BlessingId | null)[] = [];
  // Where on the page's edge an arrow toward a place off it sits (`edgeTo`).
  private edgeX = 0;
  private edgeY = 0;
  private edgeA = 0;
  private edgeSide: ArrowEdge = 'left';
  private strikeBlock = 0;
  /** False while a strike key held since a panel closed is still down. */
  private strikeArmed = true;
  /** The gather gesture: the glade's own (rules/gather-hold), stepped here for the meadow. */
  private readonly gather: GatherHold = newGatherHold();
  /** The pack has just filled: the hold rests until the key is let go. */
  /** What this run of picks has put in the pack and in the store, said once when it ends. */
  private pickStored = 0;
  private pickRes: ResourceId | null = null;
  /** 0..1 fill of the ring round what is being picked, lit, raised or made. */
  private ringU = 0;
  private holdT = 0;
  private holdArmed = true;
  private knockT = 0;
  /** The site the traveller is raising ("Help raise it"), or -1. */
  private raiseUid = -1;
  private readonly siteNow: { seconds: number; keeper: KeeperId | null } = {
    seconds: 0,
    keeper: null,
  };
  private kickT = 0;
  /** The keeper being greeted (its place in the list) and how far through, or -1. */
  private greetI = -1;
  private greetT = -1;
  /** The keeper that stands still to be greeted (its index), or -1. */
  private stayI = -1;
  /** The keeper that has noticed the traveller beside it and waits a moment (index), or -1. */
  private lingerI = -1;
  private lingerT = 0;
  // The hint for this frame, gathered as `interact` runs and written once at its end.
  private hintText = '';
  private hintKey: KeyOf | null = null;
  private hintTone: PromptTone = 'plain';
  // Lines with parameters, kept while what they speak of is unchanged (0 prompt, 1 hint).
  private readonly keptId: [string, string] = ['', ''];
  private readonly keptA: [unknown, unknown] = [null, null];
  private readonly keptB: [number, number] = [0, 0];
  private readonly keptText: [string, string] = ['', ''];
  private readonly move: [number, number] = [0, 0];

  // The first visit.
  private step: TutorialStep | 'bindStaff' | null;
  private readonly gear: HearthGear;
  private lit: boolean;
  private berriesNeed = 0;
  /** What the road sign would pack now (`roadPack`), kept at the HUD's cadence. */
  private roadBerries = 0;
  private roadTonics = 0;
  private roadLight = false;
  private duskFrom = 0;
  private duskT = -1;

  // What is going on around.
  private readonly foe: Foe = {
    on: false,
    x: 0,
    y: 0,
    homeX: 0,
    homeY: 0,
    broken: -1,
    first: false,
  };
  private foeDay = -1;
  private readonly bodies: KeeperBody[] = [];
  /** Keepers walking a bundle to the store (`data-bringing`). */
  private bringing = 0;
  private readonly spots: Spot[] = [];
  private spotN = 0;
  private near: Spot | null = null;
  private placing: BuildingId | null = null;
  /** The light's edge, the grid, the ghost and the level-up, drawn (space.ts). */
  private space!: Space;
  /** Choosing a building to move: the nearest in reach can be lifted. */
  private picking = false;
  /** The building `picking` would lift now, or -1. */
  private pickUid = -1;
  /** The standing building (or plan going up) being carried to a new place, or -1. */
  private movingUid = -1;
  private carryT = 0;
  /** "Or put it there": the nearest free, lit place for what is carried, when it is in the dark. */
  private readonly there: Vec = { x: 0, y: 0 };
  private hasThere = false;
  /** The level that lights where the ghost is, or 0 when no level does. */
  private raiseN = 0;
  private thereKind: BuildingId | null = null;
  private thereAt = 0;
  private thereRank = 0;
  private thereN = 0;
  private rankNoteKey = '';
  private readonly lean: Vec = { x: 0, y: 0 };
  private readonly cell: Vec = { x: 0, y: 0 };
  private fits = false;
  /** The carried plan fits, but outside the warm light; and the first confirm has been given. */
  private cold = false;
  private coldArmed = false;
  private coldX = 0;
  private coldY = 0;
  private goal: Goal | null = null;
  private readonly goalAt: Vec = { x: 0, y: 0 };
  private hasGoalAt = false;
  private objective = '';
  private ledgerSeen = false;
  private noteT = 0;
  private builtNoted = false;
  private duskNoted = false;

  // Effects in flight.
  private sparkT = -1;
  private readonly sparkAt: Vec = { x: 0, y: 0 };
  private flashT = -1;
  private readonly flashAt: Vec = { x: 0, y: 0 };
  private motesT = -1;
  private readonly motesAt: Vec = { x: 0, y: 0 };
  /** What was just picked, on its way from the bush to the traveller's hands. */
  private pickT = -1;
  private readonly pickAt: Vec = { x: 0, y: 0 };
  /** Seconds the page still looks toward tonight's Hollow. */
  private glanceT = 0;
  private nightGoal = false;
  private hasDynamo = false;

  // News at the top of the page: one line at a time, never over a panel.
  private readonly sayQ: Said[] = [];
  private sayCur: Said | null = null;
  private sayHandle: { dismiss(): void } | null = null;
  private sayLeft = 0;
  private sayShown = 0;
  private releasePages: (() => void) | null = null;
  /** What the hearth's pages of the book ask of this scene (menus.md, D-059). */
  private readonly menuHost: MenuHost = {
    state: () => this.state,
    changed: () => {
      this.changed();
      // The scene takes the saved hearth up again when the book closes: keep it now.
      this.save();
    },
    lit: () => this.lit,
    still: () => this.step !== null,
    startPlacing: (kind) => this.startPlacing(kind),
    rest: () => this.rest(),
    doing: (keeper, said) => this.doingNow(keeper, said),
    openKeeper: (keeper) => {
      this.panels.keeper(keeper);
      // What was chosen on the keeper's card shows on the page when the card is put away.
      const watch = (): void => {
        if (this.panels.open !== null) requestAnimationFrame(watch);
        else {
          const book = this.ctx.panels.book;
          if (!book) return;
          book.refresh();
          book.element.querySelector<HTMLElement>(`[data-key="keeper:${keeper}"]`)?.focus();
        }
      };
      requestAnimationFrame(watch);
    },
    putAway: () => this.putAway(),
    read: (page) => this.pageRead(page),
  };
  private readonly view = {
    placing: null as BuildingId | null,
    atHearthstone: false,
    ledgerSeen: false,
    roadAhead: false,
    rows: undefined as readonly LedgerRow[] | undefined,
  };

  // Housekeeping.
  private readonly events: HearthEvent[] = [];
  private readonly sky: Sky = { from: 'day', to: 'day', u: 0, dark: 0 };
  private readonly scratch: Vec = { x: 0, y: 0 };
  // Every numeric field starts as a number and stays one (`so` never writes `undefined`), so
  // setting them each frame allocates nothing. `tint` and `frame` are never set here.
  private readonly o: Opts = {
    pose: 'idle',
    flip: false,
    scale: 1.5,
    alpha: 0.5,
    hop: 0.5,
    progress: 0.5,
    phase: 0.5,
    flash: 0.5,
    grey: 0.5,
    reveal: 0.5,
    emissive: 0.5,
    sortY: 0.5,
  };
  private readonly keeperRows: KeeperChip[] = [];
  private camX = 0;
  private camY = 0;
  private hudT = 0;
  private heroT = 0;
  private heroX = Number.NaN;
  private heroY = Number.NaN;
  private idleT = SAVE_IDLE;
  private saveT = SAVE_EVERY;
  private dirty = false;
  private modalCool = 0;
  private covered = false;
  private reconciled = false;
  private mood: 'hearthDay' | 'hearthNight' | null = null;

  constructor(
    private readonly ctx: GameCtx,
    private readonly params: SceneParams['hearth'],
  ) {
    this.step = params.tutorial ? 'carryFlame' : null;
    this.opening = params.tutorial;
    this.lit = !params.tutorial;
    this.state = this.load();
    this.gear = new HearthGear(ctx, {
      state: () => this.state,
      prompt: (text, kind) => this.prompt(text, 'interact', 'gold', kind),
      hint: (text) => this.hint(text, null, 'plain'),
      openGear: () => {
        const b = this.near ? buildingOf(this.state, this.near.id) : null;
        if (b) this.panels.place(placeOfBuilding(this.state, b));
      },
      note: (id) => this.note(id),
      changed: () => this.changed(),
    });
    this.gear.adopt(this.state);
    this.practice = createPractice(kitAtHome(this.state, ctx.save.get().progress), 1);
    this.kit = new KitDraw(this.practice.sim, -OFF, -OFF);
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────────────────

  private load(): HearthState {
    const saved = this.ctx.flow.hearthState();
    if (!this.params.tutorial && isHearthState(saved)) return structuredClone(saved);
    return createHearth(1);
  }

  private save(): void {
    // The first visit is not kept until it is finished: it starts over, whole, if left.
    if (this.step !== null && this.step !== 'takeRoad') return;
    this.ctx.flow.saveHearth(structuredClone(this.state));
    this.dirty = false;
    this.saveT = SAVE_EVERY;
    this.idleT = SAVE_IDLE;
  }

  enter(): void {
    const ctx = this.ctx;
    ensureHearthStyles(document);
    this.hud = new HearthHud(ctx, {
      open: (page) => this.ctx.panels.pause(page),
      putAway: () => {
        this.putAway();
      },
      keeper: (id) => this.panels.keeper(id),
      pressed: () => {
        this.strikeBlock = 0.3;
        this.strikeArmed = false;
      },
    });
    (this.hud.root as HTMLElement & { hwHollowAt?: (x: number, y: number) => number }).hwHollowAt =
      this.hollowAt;
    this.space = new Space(ctx);
    this.hud.root.append(this.space.tag);
    this.panels = new HomePanels(ctx, {
      state: () => this.state,
      changed: () => this.changed(),
      startPlacing: (kind) => this.startPlacing(kind),
      plans: () => this.ctx.panels.pause(PAGE_PLANS),
      rest: () => this.rest(),
      tutorial: () => this.step !== null,
      opened: (name) => this.panelOpened(name),
      closed: () => {
        // A closing panel keeps the focus while it fades, and a key pressed on a button is the
        // button's: let go at once, so the next press reaches the meadow.
        const active = document.activeElement;
        if (active instanceof HTMLElement && active.closest('.tc-panel')) active.blur();
        this.modalCool = MODAL_COOL;
        this.holdArmed = false;
        this.refreshHud();
      },
      doing: (keeper, said) => this.doingNow(keeper, said),
      move: (uid) => this.moveThis(uid),
      help: (uid) => this.startRaising(uid),
      wave: (keeper) => this.wave(keeper),
      site: (uid) => {
        this.siteNow.seconds = siteSecondsLeft(this.state, uid, false);
        this.siteNow.keeper = siteHelpers(this.state, uid) > 0 ? this.helperOn(uid) : null;
        return this.siteNow;
      },
    });
    this.releasePages = ctx.panels.pages(
      () => homePages(ctx, this.menuHost),
      () => this.state,
      () => this.putAway(),
    );
    if (this.step === 'carryFlame') {
      this.hero.x = -560;
      this.hero.y = 620;
      this.faceX = 0.7;
      this.faceY = -0.7;
      this.note('tutorial.note.gold');
    } else if (this.params.woke) {
      this.note('tutorial.note.fall');
      this.noteHeld = true;
    }
    if (import.meta.env.DEV) {
      (window as unknown as { __hwHearth?: unknown }).__hwHearth = {
        state: () => this.state,
        changed: () => this.changed(),
        panels: this.panels,
        scene: this,
      };
    }
    this.camX = this.hero.x;
    this.camY = this.hero.y - 60;
    this.clampCamera();
    // Nothing is carried at home (D-055): a pack filled at the sign and not taken out (the map
    // was closed), or one from an older save, goes back on the shelf.
    if (this.state.pack.berries + this.state.pack.tonics > 0) {
      unpack(this.state);
      this.dirty = true;
    }
    this.hud.setHome(this.lit);
    this.gear.attach(this.hud.root);
    if (this.lit) ctx.sound?.ambience('hearthCrackle');
    this.refreshHud();
  }

  exit(): void {
    this.save();
    this.hush();
    clearMoments(this.ctx);
    this.releasePages?.();
    this.releasePages = null;
    this.panels.close();
    clearMoments(this.ctx);
    this.hud.dispose();
    this.ctx.sound?.ambience(null);
    const cam = this.ctx.camera;
    cam.x = 0;
    cam.y = 0;
    cam.zoom = 1;
    if (import.meta.env.DEV) delete (window as unknown as { __hwHearth?: unknown }).__hwHearth;
  }

  /** Something was pushed over the hearth (the homecoming page). */
  pause(): void {
    this.covered = true;
    this.gear.cameHome(this.ctx.flow.homecoming()?.keeper ?? null);
    this.hush();
    this.save();
    this.hud.root.hidden = true;
  }

  resume(): void {
    this.covered = false;
    this.hud.root.hidden = false;
    // The shell may have changed the hearth while it was covered.
    const saved = this.ctx.flow.hearthState();
    if (this.step === null && isHearthState(saved)) this.state = structuredClone(saved);
    this.gear.adopt(this.state);
    this.reconciled = false;
    for (const b of this.bodies) b.placed = false;
    this.refreshHud();
  }

  // ── News ───────────────────────────────────────────────────────────────────────────────

  /** Queue a line of news. The same line is not said twice over; the oldest gives way. */
  private say(text: string, tone: SayTone = 'info', seconds = 4): void {
    if (this.sayCur?.text === text) return;
    for (const q of this.sayQ) if (q.text === text) return;
    if (this.sayQ.length >= 3) this.sayQ.shift();
    // A warning does not wait behind smaller news.
    if (tone === 'warn') this.sayQ.unshift({ text, tone, seconds });
    else this.sayQ.push({ text, tone, seconds });
  }

  /** Show the queue one line at a time, and never while a panel is open under it. */
  private tickSay(dt: number, covered: boolean): void {
    if (this.sayHandle) {
      this.sayShown += dt;
      this.sayLeft -= dt;
      const cur = this.sayCur;
      if (covered) {
        // A panel opened: the line steps out of its heading's way, and comes back if unread.
        if (cur && this.sayShown < 1.2) this.sayQ.unshift(cur);
      } else if (this.sayLeft > 0 && !(this.sayQ.length > 0 && this.sayShown >= 1.8)) {
        return;
      }
      this.sayHandle.dismiss();
      this.sayHandle = null;
      this.sayCur = null;
      return;
    }
    if (covered || this.sayQ.length === 0) return;
    const next = this.sayQ.shift()!;
    this.sayCur = next;
    this.sayLeft = next.seconds;
    this.sayShown = 0;
    this.sayHandle = this.ctx.ui.toasts.show(next.text, { tone: next.tone, duration: 0 });
  }

  /** Take down what is showing and forget what was waiting. */
  private hush(): void {
    this.sayHandle?.dismiss();
    this.sayHandle = null;
    this.sayCur = null;
    this.sayQ.length = 0;
  }

  /** Keepers the book says came home, and the hearth has not met yet. */
  private reconcile(): void {
    this.reconciled = true;
    let any = false;
    for (const id of this.ctx.save.get().progress.befriended) {
      if (this.state.keepers.some((k) => k.id === id)) continue;
      if (addKeeper(this.state, id).ok) {
        any = true;
        // It finds something to do at once, so
        // its card never says "nothing to do" while the traveller gathers for its building.
        const k = this.state.keepers[this.state.keepers.length - 1];
        if (k) chooseTask(this.state, k, phaseOf(this.state));
        // A first-time word on what a keeper is, by name.
        this.note('hearthScene.note.keeper', { keeper: KEEPER_NAMES[id] });
      }
    }
    if (any) this.changed();
  }

  private changed(): void {
    this.dirty = true;
    if (this.saveT > 1) this.saveT = 1;
    this.refreshHud();
  }

  // ── Update ─────────────────────────────────────────────────────────────────────────────

  update(dt: number): void {
    const ctx = this.ctx;
    ctx.art?.stage.tick(dt);
    if (this.covered) return;
    if (!this.reconciled) this.reconcile();
    this.tickEffects(dt);
    this.tickSay(dt, ctx.ui.stack.hasModal);
    // A note has its time and goes, panel or no panel.
    if (this.noteT > 0) {
      this.noteT -= dt;
      if (this.noteT <= 0) {
        this.noteHeld = false;
        this.hud.setNote('');
      }
    }

    // A level the traveller has not watched arrive: the line rolls out, then the moment.
    const levelUp = this.space.tick(dt, this.state, this.step === null && !ctx.ui.stack.hasModal);
    if (this.space.saved) {
      this.space.saved = false;
      this.changed();
    }
    if (ctx.ui.stack.hasModal || levelUp) {
      this.walking = false;
      this.holdT = 0;
      this.ringU = 0;
      dropGatherHold(this.gather);
      if (this.pickRes) this.endPicking();
      this.modalCool = MODAL_COOL;
      this.holdArmed = false;
      this.strikeArmed = false;
      // A tap kept from before the page opened is not a swing when it shuts.
      this.strikeKeep = 0;
      // A hold begun at a bench ends here too: broken off by a page, it is not a tap.
      this.gear.away();
      this.kickT = 0;
      this.stayI = -1;
      this.hud.setPrompt('', null, 'plain');
      this.hud.setHint('', null, 'plain');
      this.hud.setHold(0);
      this.hud.point(false);
      this.hud.pointTry(false);
      this.follow(dt);
      this.pointerWas = ctx.input.pointer.down;
      return;
    }
    if (this.strikeBlock > 0) this.strikeBlock -= dt;
    if (!ctx.input.held('interact')) this.holdArmed = true;

    // The hearth runs once the first visit is behind it; until then the day stands still.
    this.events.length = 0;
    if (this.step === null) stepHearth(this.state, dt, this.events);
    else drainEvents(this.state, this.events);
    if (this.events.length > 0) this.onEvents();
    if (this.duskT >= 0) this.rollDusk(dt);

    this.stepFight(dt);
    this.updateFoe(dt);
    this.moveKeepers(dt);

    let dynamo = false;
    const buildings = this.state.buildings;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i]!;
      if (b.kind === 'dynamo' && b.built) dynamo = true;
    }
    this.hasDynamo = dynamo;
    // Standing still, the thing already offered stays offered: a keeper walking by does not
    // take the store's prompt (or the sign's, a bush's) out from under the key.
    const kept = this.walking ? null : this.near;
    const keptKind = kept ? kept.kind : null;
    const keptId = kept ? kept.id : -1;
    this.spotN = collectSpots(this.state, this.bodies, this.spots);
    this.spotN = this.gear.addSpot(this.spots, this.spotN);
    this.near =
      this.placing || this.picking
        ? null
        : nearestSpot(this.spots, this.spotN, this.hero.x, this.hero.y, keptKind, keptId);
    if (this.placing) this.updatePlacing();
    else if (this.picking) this.updatePicking();
    else this.interact(dt);
    this.markReach();
    if (this.nightHoldT > 0) this.nightHoldT -= dt;
    if (this.step !== null) this.updateTutorial();
    // Things won are shown when the traveller is free and nothing threatens.
    this.gear.tick(
      dt,
      this.step === null && this.lit && !this.placing && !(this.foe.on && this.foe.broken < 0),
    );

    this.hudT -= dt;
    if (this.hudT <= 0) this.refreshHud();
    this.heroT -= dt;
    if (this.heroT <= 0) this.markHero();
    // Saved when something changed; with nothing changed only the clock has, so far less often.
    this.saveT -= dt;
    this.idleT -= dt;
    if (this.saveT <= 0) {
      if (this.dirty || (this.idleT <= 0 && this.step === null)) this.save();
      else this.saveT = SAVE_EVERY;
    }
    // Counted down last: the frame a panel closes in is the only one that drops its key.
    if (this.modalCool > 0) this.modalCool -= dt;
    this.follow(dt);
    this.pointFoe();
    this.tickTry(dt);
    this.hud.fight(
      this.practice.sim.traveller,
      this.lit,
      this.placing !== null || this.picking,
      dt,
    );
    this.pointerWas = ctx.input.pointer.down;
  }

  /**
   * What stands under a point of the page that a strike is for (tonight's Hollow, the straw
   * one), or -1. Published on the screen root as `hwHollowAt`, as the road does, for a tap.
   */
  private readonly hollowAt = (x: number, y: number): number => {
    const screen = this.ctx.camera.screen;
    const wx = this.camX + (x - screen.width / 2) / ZOOM + OFF;
    const wy = this.camY + (y - screen.height / 2) / ZOOM + OFF;
    const night = nightOf(this.practice);
    const fig = figureOf(this.practice);
    for (const h of [night, fig]) {
      if (!h || h.broken) continue;
      const dx = (wx - h.x) / (h.radius + 60);
      const dy = (wy - (h.y - 70)) / 120;
      if (dx * dx + dy * dy <= 1) return h.id;
    }
    return -1;
  };

  /** Where the traveller stands, for tap-to-walk and the tests: written only when it changes. */
  private markHero(): void {
    this.heroT = HERO_EVERY;
    const x = Math.round(this.hero.x);
    const y = Math.round(this.hero.y);
    if (x === this.heroX && y === this.heroY) return;
    this.heroX = x;
    this.heroY = y;
    this.hud.root.dataset.hero = `${x},${y}`;
  }

  /**
   * Where an arrow toward a place in the world sits on the page's edge, inside the chips, cards
   * and prompt (`edgeX`, `edgeY`, `edgeA`, `edgeSide`). False when the place is on the page.
   */
  private edgeTo(wx: number, wy: number): boolean {
    const screen = this.ctx.camera.screen;
    const w = screen.width;
    const h = screen.height;
    const sx = w / 2 + (wx - this.camX) * ZOOM;
    const sy = h / 2 + (wy - this.camY) * ZOOM;
    if (sx >= 60 && sx <= w - 60 && sy >= 170 && sy <= h - 200) return false;
    const x1 = w - ARROW_INSET;
    const y0 = ARROW_TOP;
    const y1 = h - ARROW_BOTTOM;
    const cx = w / 2;
    const cy = (y0 + y1) / 2;
    const a = Math.atan2(sy - cy, sx - cx);
    const kx = (x1 - cx) / Math.max(0.001, Math.abs(Math.cos(a)));
    const ky = (y1 - cy) / Math.max(0.001, Math.abs(Math.sin(a)));
    const k = Math.min(kx, ky);
    this.edgeX = cx + Math.cos(a) * k;
    this.edgeY = cy + Math.sin(a) * k;
    this.edgeA = a;
    this.edgeSide =
      kx <= ky ? (Math.cos(a) < 0 ? 'left' : 'right') : Math.sin(a) < 0 ? 'top' : 'bottom';
    return true;
  }

  /** A frost arrow at the page's edge toward a Hollow that is off it. */
  private pointFoe(): void {
    const f = this.foe;
    if (!f.on || f.broken >= 0 || this.placing || !this.edgeTo(f.x, f.y - 60)) {
      this.hud.point(false);
      return;
    }
    this.hud.point(true, this.edgeX, this.edgeY, this.edgeA, this.edgeSide);
  }

  // ── The invitation to the straw Hollow ─────────────────────────────────────────────────

  /**
   * What is worn and carried, looked at with the HUD: a piece just taken or a blessing just
   * changed at home owes the short invitation; the first look of a sitting owes the long one,
   * when this story has never had it. Never in the opening, nor in the sitting it ends in.
   */
  private watchKit(state: HearthState): void {
    const worn = state.gearShown ?? state.gear;
    const gear = worn.staff * 100 + worn.cloak * 10 + worn.pack;
    const first = this.kitGear < 0;
    let fresh = !first && gear > this.kitGear;
    this.kitGear = gear;
    const slots = this.kitSlots;
    const loadout = state.loadout;
    for (let i = 0; i < loadout.length; i++) {
      const b = loadout[i] ?? null;
      if (!first && b !== null && b !== slots[i]) fresh = true;
      slots[i] = b;
    }
    if (this.opening || this.step !== null || !this.lit) return;
    if (first) {
      if (!hasBeat(this.ctx.save.get().progress, TRY_BEAT)) this.tryOwed = 'first';
    } else if (fresh) {
      if (this.tryOwed === '') this.tryOwed = 'kit';
      this.tryNow = true;
    }
  }

  /**
   * Say the invitation that is owed, once, when the meadow is free for it; then the figure
   * wears its bright mark, and a gold arrow points to it while it is off the page. Ends when
   * the figure is struck, a plan is taken up, or its time is out.
   */
  private tickTry(dt: number): void {
    const free = !this.placing && this.practice.figureOn;
    if (this.tryOwed !== '' && free && !(this.noteHeld && this.noteT > 0)) {
      // The long one waits for the news to be quiet and the night's Hollow to be gone, unless
      // it answers a change just made.
      if (this.tryOwed === 'kit' || this.tryNow || (this.noteT <= 0 && !this.foe.on)) {
        if (this.tryOwed === 'first') {
          this.note('hearthScene.note.tryFirst');
          this.ctx.flow.markSaid(TRY_BEAT);
        } else {
          this.note('hearthScene.note.tryKit');
        }
        this.tryOwed = '';
        this.tryNow = false;
        this.tryT = TRY_SECONDS;
      }
    }
    if (this.tryT > 0) {
      this.tryT -= dt;
      if (!free) this.tryT = 0;
    }
    const on = this.tryT > 0;
    if (on !== this.tryShown) {
      this.tryShown = on;
      this.hud.root.dataset.try = on ? '1' : '';
    }
    // One arrow at a time: the night's Hollow, when it is here, is the one that matters.
    if (on && !this.foe.on && this.edgeTo(FIGURE_AT.x, FIGURE_AT.y - 90)) {
      this.hud.pointTry(true, this.edgeX, this.edgeY, this.edgeA);
    } else {
      this.hud.pointTry(false);
    }
    // The prompt never stands on the figure: it steps to one side of it.
    if (this.practice.figureOn) {
      const screen = this.ctx.camera.screen;
      const fx = screen.width / 2 + (FIGURE_AT.x - this.camX) * ZOOM;
      const fy = screen.height / 2 + (FIGURE_AT.y - this.camY) * ZOOM;
      this.hud.promptClearOf(
        fx - FIGURE_HALF * ZOOM,
        fy - (FIGURE_TALL + 20) * ZOOM,
        fx + FIGURE_HALF * ZOOM,
        fy + 20 * ZOOM,
        screen.width,
      );
    } else this.hud.promptClearOf(0, 0, 0, 0, 0);
  }

  /**
   * The straw Hollow's mark: a gold target over its head, so it reads from across the hearth
   * as a thing to hit and as yours. Brighter, with a warm mark on the ground, while a try is
   * asked for. Gold on cream; never frost.
   */
  private drawTryMark(s: Stage, x: number, y: number, top: number, calm: boolean): void {
    const asked = this.tryT > 0;
    const beat = calm ? 0 : Math.sin(s.time * (asked ? 5 : 2.4));
    const k = asked ? 1.9 + beat * 0.14 : 1.5;
    const cy = y - top - 44 * k + (asked ? 0 : beat * 3);
    if (asked) {
      s.ground.pathMarker(x, y + 6, 96);
      s.fx.dab(x, cy, 50 * k, 50 * k, GOLD, 0.45, 1);
    }
    s.fx.dab(x, cy, 25 * k, 25 * k, INK, 1);
    s.fx.dab(x, cy, 22 * k, 22 * k, CREAM, 1);
    s.fx.ring(x, cy, 14 * k, 14 * k, TARGET, 6 * k, 1);
    s.fx.dab(x, cy, 6 * k, 6 * k, TARGET, 1);
  }

  private tickEffects(dt: number): void {
    if (this.sparkT >= 0) {
      this.sparkT += dt / 0.3;
      if (this.sparkT >= 1) this.sparkT = -1;
    }
    if (this.flashT >= 0) {
      this.flashT += dt / 1.1;
      if (this.flashT >= 1) this.flashT = -1;
    }
    if (this.motesT >= 0) {
      this.motesT += dt / 1.2;
      if (this.motesT >= 1) this.motesT = -1;
    }
    if (this.pickT >= 0) {
      this.pickT += dt / 0.55;
      if (this.pickT >= 1) this.pickT = -1;
    }
    if (this.glanceT > 0) this.glanceT -= dt;
    if (this.kickT > 0) this.kickT -= dt;
    if (this.missT > 0) this.missT -= dt;
    if (this.handsT > 0) this.handsT -= dt;
    if (this.carryT > 0) this.carryT -= dt;
    if (this.greetT >= 0) {
      this.greetT += dt / GREET_SECONDS;
      if (this.greetT >= 1) this.greetT = -1;
    }
  }

  private canStrike(): boolean {
    return this.lit && !this.placing && !this.picking && this.holdT <= 0;
  }

  /**
   * One step of the fight at home: the road's inputs, read the road's way, into the road's
   * rules. Walking is the fight's too (same pace, same sidestep), kept inside the meadow here.
   */
  private stepFight(dt: number): void {
    const input = this.ctx.input;
    const p = this.practice;
    const t = p.sim.traveller;
    const pin = this.pin;
    const hero = this.hero;
    const m = input.stick('moveLeft', 'moveRight', 'moveUp', 'moveDown', this.move);
    pin.moveX = m[0];
    pin.moveY = m[1];

    // A press begun on a panel or a HUD button is never a strike; with a plan in hand, or
    // while something is held to, the hands are busy.
    const free = this.strikeBlock <= 0 && this.modalCool <= 0;
    const can = free && this.canStrike();
    if (this.strikeKeep > 0) this.strikeKeep -= dt;
    if (!input.held('strike')) this.strikeArmed = true;
    pin.strike = false;
    pin.sidestep = false;
    pin.eat = false;
    pin.blessing = -1;
    pin.aim = null;
    let asked = false;
    if (can) {
      // Hold to keep swinging; a tap is kept a moment, so tapping in time swings just as well.
      if (input.pressed('strike')) {
        this.strikeKeep = STRIKE_KEEP;
        this.strikeArmed = true;
        if (t.eating) this.hud.packNote(line('expedition.pack.eatingStrike'));
      }
      pin.strike = this.strikeKeep > 0 || (this.strikeArmed && input.held('strike'));
      pin.sidestep = input.pressed('sidestep');
      pin.eat = input.pressed('eat');
      for (let i = 0; i < SLOT_ACTIONS.length; i++) {
        if (input.pressed(SLOT_ACTIONS[i]!)) pin.blessing = i;
      }
      this.takeAim();
      if (pin.eat) this.eatAsked();
    } else if (free && this.lit && this.placing) {
      // A plan is in both hands: the fighting keys say so, and do nothing else.
      asked = input.pressed('sidestep') || input.pressed('eat');
      // The mouse button is how a plan is set down, so only the key and the pad count here.
      if (input.pressed('strike') && !this.clicked()) asked = true;
      for (let i = 0; i < SLOT_ACTIONS.length; i++) {
        if (input.pressed(SLOT_ACTIONS[i]!)) asked = true;
      }
      if (asked) {
        this.handsT = HANDS_SECONDS;
        this.ctx.sfx('deny');
      }
    }

    t.x = hero.x + OFF;
    t.y = hero.y + OFF;
    const x0 = hero.x;
    const y0 = hero.y;
    const events = stepPractice(p, pin, dt);
    hero.x = t.x - OFF;
    hero.y = t.y - OFF;
    resolveWalk(hero, this.state);
    t.x = hero.x + OFF;
    t.y = hero.y + OFF;
    this.walked += Math.hypot(hero.x - x0, hero.y - y0);
    this.walking = t.moving;
    this.swing = t.swing;
    const busy = t.moving || t.swing >= 0 || t.sidestepT > 0 || t.dashT > 0;
    if (busy || pin.blessing >= 0) {
      this.faceX = t.fx;
      this.faceY = t.fy;
      if (Math.abs(t.fx) > 0.1) this.flip = t.fx < 0;
    }
    this.kit.update(dt);
    this.fx.update(dt);
    if (events.length > 0) this.onFight(events);
    if (p.nightBroken) this.breakFoe();
    const night = nightOf(p);
    if (night) {
      this.foe.x = night.x - OFF;
      this.foe.y = night.y - OFF;
    }
  }

  /** The mouse button went down this frame (a click, not the strike key or the pad). */
  private clicked(): boolean {
    const input = this.ctx.input;
    return input.lastDevice === 'mouse' && input.pointer.down && !this.pointerWas;
  }

  /**
   * Where a strike or a blessing is aimed. The rules turn a strike to the best Hollow in reach;
   * a mouse says which way to lean, and tonight's Hollow is turned to from further off than the
   * road's reach (it is the only one about, and a swing that turns away from it teaches the
   * wrong fight).
   */
  private takeAim(): void {
    const input = this.ctx.input;
    const pin = this.pin;
    const ptr = input.pointer;
    if (input.lastDevice === 'gamepad' || input.lastDevice === 'touch') this.mouseAim = false;
    else if (ptr.down || Math.abs(ptr.dx) + Math.abs(ptr.dy) > 0.5) this.mouseAim = ptr.inside;
    else if (input.held('strike') && !ptr.down) this.mouseAim = false;
    if (!pin.strike && pin.blessing < 0) return;
    const hero = this.hero;
    if (this.mouseAim) {
      const screen = this.ctx.camera.screen;
      this.aim.x = this.camX + (ptr.x - screen.width / 2) / ZOOM - hero.x;
      this.aim.y = this.camY + (ptr.y - screen.height / 2) / ZOOM - (hero.y - 40);
      pin.aim = this.aim;
      return;
    }
    const f = this.foe;
    if (!f.on || f.broken >= 0 || this.swing >= 0) return;
    const dx = f.x - hero.x;
    const dy = f.y - hero.y;
    const d = Math.hypot(dx, dy);
    if (d > 1 && d < FOE_TURN && Math.hypot(pin.moveX, pin.moveY) <= 0.1) {
      this.aim.x = dx;
      this.aim.y = dy;
      pin.aim = this.aim;
    }
  }

  /** An Eat press says what happened, so the key is never silent (and never a surprise). */
  private eatAsked(): void {
    const t = this.practice.sim.traveller;
    if (t.eating) this.hud.packNote(line('expedition.pack.eating'));
    else if (!t.nextEat) this.hud.packNote(line('expedition.pack.empty'), 2.4);
  }

  /** What the fight's step raised: the road's sounds and marks, and what home makes of them. */
  private onFight(events: readonly CombatEvent[]): void {
    const p = this.practice;
    for (let i = 0; i < events.length; i++) {
      const e = events[i]!;
      if (e.type === 'spawn' && e.kind === 'brute') this.figId = e.id;
    }
    playEvents(events, p.sim, this.ctx, this.fx, this.kit, -OFF, -OFF, this.isStraw);
    const f = this.foe;
    const root = this.hud.root;
    for (let i = 0; i < events.length; i++) {
      const e = events[i]!;
      switch (e.type) {
        case 'strike':
          this.strikeKeep = 0;
          root.dataset.strikes = String(++this.strikes);
          break;
        case 'whiff': {
          // A swing at tonight's Hollow that did not reach says so, and what to do.
          if (!f.on || f.broken >= 0) break;
          const d = Math.hypot(f.x - this.hero.x, f.y - this.hero.y);
          if (d > FOE_REACH && d < FOE_TURN) this.missT = MISS_SECONDS;
          break;
        }
        case 'sidestep':
          root.dataset.sidesteps = String(++this.sidesteps);
          break;
        case 'hit':
          if (e.id !== this.figId) this.missT = 0;
          else {
            // The invitation has been taken up.
            this.tryT = 0;
            root.dataset.figureHits = String(++this.figureHits);
            const fig = figureOf(p);
            if (fig) root.dataset.figureHp = String(Math.ceil(fig.hp));
          }
          break;
        case 'broken':
          if (e.id === this.figId) {
            root.dataset.figureFalls = String(++this.figureFalls);
            root.dataset.figureHp = '0';
          }
          break;
        case 'spawn':
          if (e.id === this.figId) {
            const fig = figureOf(p);
            if (fig) root.dataset.figureHp = String(Math.ceil(fig.hp));
          }
          break;
        case 'blessingCast':
          root.dataset.casts = String(++this.casts);
          root.dataset.cast = e.blessing;
          break;
        case 'ate':
          // A bite at home is a real one, from the store (D-055).
          root.dataset.bites = String(++this.bites);
          if (eatFromStore(this.state, e.food === 'berry' ? 'berries' : 'tonics').ok) {
            this.hud.packNote(line('hearthScene.pack.ate'), 3.2);
            this.changed();
          }
          break;
        default:
          break;
      }
    }
  }

  private breakFoe(): void {
    const f = this.foe;
    f.broken = 0;
    const light = HOLLOW_DEFS.stalker.light[0];
    addLight(this.state, light);
    this.flashT = 0;
    this.flashAt.x = f.x;
    this.flashAt.y = f.y;
    this.motesT = 0;
    this.motesAt.x = f.x;
    this.motesAt.y = f.y - 60;
    this.say(line('hearthScene.toast.light', { light }), 'success');
    this.glanceT = 0;
    if (f.first) {
      this.note('tutorial.note.lightReturned');
      this.step = 'takeRoad';
      this.ctx.flow.completeTutorial();
      this.save();
      this.step = null;
    }
    this.changed();
  }

  private updateFoe(dt: number): void {
    const f = this.foe;
    // Tonight's Hollow stands at the edge while the rules say it is there.
    if (this.step === null) {
      const showing = hollowShowing(this.state) && this.foeDay !== this.state.day;
      if (showing && !f.on) {
        hollowSpot(this.state, this.scratch);
        this.spawnFoe(this.scratch.x, this.scratch.y, false);
        // Look toward it for a moment, so it is seen and not only read about.
        this.glanceT = 2.6;
        this.ctx.sfx('telegraph');
        this.refreshHud();
      } else if (!showing && f.on && f.broken < 0) {
        f.on = false;
        dismissNight(this.practice);
        this.refreshHud();
      }
    }
    if (!f.on) return;
    if (f.broken >= 0) {
      f.broken += dt;
      if (f.broken > 1.1) {
        f.on = false;
        this.foeDay = this.state.day;
      }
      return;
    }
    // It will not come into warm light: pushed, it goes back to its place at the edge (the
    // practice rules walk it there).
    // "Too far" is never left up once the Hollow is in reach.
    if (this.missT > 0 && Math.hypot(f.x - this.hero.x, f.y - this.hero.y) <= FOE_REACH) {
      this.missT = 0;
    }
  }

  private spawnFoe(x: number, y: number, first: boolean): void {
    const f = this.foe;
    f.on = true;
    f.x = x;
    f.y = y;
    f.homeX = x;
    f.homeY = y;
    f.broken = -1;
    f.first = first;
    callNight(this.practice, x, y);
  }

  private moveKeepers(dt: number): void {
    const keepers = this.state.keepers;
    while (this.bodies.length < keepers.length) {
      this.bodies.push({
        x: 0,
        y: 0,
        flip: false,
        moving: false,
        placed: false,
        load: null,
        cool: 0,
      });
    }
    this.bodies.length = keepers.length;
    // A keeper with its prompt up has noticed the traveller: it waits a moment to be greeted.
    const beside = this.near && this.near.kind === 'keeper' ? this.near.id : -1;
    if (beside !== this.lingerI) {
      this.lingerI = beside;
      this.lingerT = LINGER_SECONDS;
    } else if (this.lingerT > 0) {
      this.lingerT -= dt;
    }
    let store: HearthState['buildings'][number] | null = null;
    for (let i = 0; i < this.state.buildings.length; i++) {
      const b = this.state.buildings[i]!;
      if (b.kind === 'storeShelf' && b.built) store = b;
    }
    let bringing = 0;
    for (let i = 0; i < keepers.length; i++) {
      const body = this.bodies[i]!;
      const k = keepers[i]!;
      const to = keeperSpot(this.state, k, i, this.scratch);
      if (body.cool > 0) body.cool -= dt;
      // Supper and sleep come first: a bundle is put down.
      if (body.load && (!store || k.activity === 'sleep' || k.activity === 'supper')) {
        body.load = null;
      }
      if (body.load && store) {
        // Goods it made are in the store as they are made (D-055): this walk is the picture.
        const def = BUILDING_DEFS.storeShelf;
        to.x = (store.x + def.w / 2) * CELL + ((i % 3) - 1) * 40;
        to.y = (store.y + def.h) * CELL + 16;
        bringing++;
      } else {
        // Plenty of what it makes: it rests beside its building, by the full pile.
        const rest = restingAt(this.state, k);
        if (rest) {
          const def = BUILDING_DEFS[rest.kind];
          to.x = (rest.x + def.w) * CELL + 44;
          to.y = (rest.y + def.h) * CELL - 4;
        }
      }
      if (keepers[i]!.activity !== 'sleep') {
        // Nobody stands on the traveller: a keeper whose place is taken waits a step aside.
        let ax = to.x - this.hero.x;
        let ay = to.y - this.hero.y;
        let ad = Math.hypot(ax, ay);
        if (ad < GIVE_WAY) {
          if (ad < 1) {
            ax = Math.cos(0.7 + i * 1.05);
            ay = Math.sin(0.7 + i * 1.05);
            ad = 1;
          }
          to.x = this.hero.x + (ax / ad) * GIVE_WAY;
          to.y = this.hero.y + (ay / ad) * GIVE_WAY;
        }
      }
      if (!body.placed) {
        body.x = to.x;
        body.y = to.y;
        body.placed = true;
        body.moving = false;
        continue;
      }
      // Being greeted, it stops and turns to the traveller.
      if (
        i === this.stayI ||
        (i === this.greetI && this.greetT >= 0) ||
        (i === this.lingerI && this.lingerT > 0)
      ) {
        body.moving = false;
        body.flip = this.hero.x < body.x;
        continue;
      }
      const dx = to.x - body.x;
      const dy = to.y - body.y;
      const d = Math.hypot(dx, dy);
      const stepLen = KEEPER_SPEED * dt;
      body.moving = d > 4;
      if (!body.moving) {
        if (body.load) {
          // At the shelf: the bundle is set down, and the sound says so.
          body.load = null;
          body.cool = BRING_EVERY;
          this.ctx.sfx('haulDrop', { gain: 0.5 });
        }
        continue;
      }
      if (Math.abs(dx) > 2) body.flip = dx < 0;
      if (d <= stepLen) {
        body.x = to.x;
        body.y = to.y;
      } else {
        body.x += (dx / d) * stepLen;
        body.y += (dy / d) * stepLen;
      }
    }
    if (bringing !== this.bringing) {
      this.bringing = bringing;
      this.hud.root.dataset.bringing = String(bringing);
    }
  }

  /**
   * A thing that has just begun to work arrives as a moment saying what it does and how
   * (D-054), once: a hearth that already had it when the scene took it up is not told again.
   */
  private arrivals(pack: boolean, tonics: boolean): void {
    if (!told) {
      told = { pack, tonics };
      return;
    }
    // A new story in the same sitting has it all to learn again.
    if (!pack) told.pack = false;
    if (!tonics) told.tonics = false;
    if (tonics && !told.tonics) {
      told.tonics = true;
      // Tonics are food: their moment says the pack's words too.
      told.pack = true;
      void tonicMoment(this.ctx, this.brewer());
    } else if (pack && !told.pack) {
      told.pack = true;
      void packMoment(this.ctx);
    }
  }

  /** The keeper whose work is the still, when it is home. */
  private brewer(): KeeperId | null {
    const keepers = this.state.keepers;
    for (let i = 0; i < keepers.length; i++) {
      if (JOBS_OF_KEEPER[keepers[i]!.id].includes('brewing')) return keepers[i]!.id;
    }
    return null;
  }

  /**
   * A keeper made a good: it is in the store already (D-055), and the keeper is drawn carrying
   * a bundle of it there. One walk at a time and a pause between them, so the meadow is not a
   * procession and the drop's sound is not a drumroll.
   */
  private bringIn(by: KeeperId, goods: Partial<Record<ResourceId, number>>): void {
    const keepers = this.state.keepers;
    for (let i = 0; i < keepers.length; i++) {
      const k = keepers[i]!;
      if (k.id !== by) continue;
      const body = this.bodies[i];
      if (!body?.placed || body.load || body.cool > 0) return;
      if (k.activity === 'sleep' || k.activity === 'supper') return;
      for (const res in goods) {
        body.load = res as ResourceId;
        return;
      }
    }
  }

  /** What a keeper is doing as the meadow shows it: one still walking there is on its way. */
  private doingNow(keeper: KeeperId, said: string): string {
    const keepers = this.state.keepers;
    for (let i = 0; i < keepers.length; i++) {
      const k = keepers[i]!;
      if (k.id !== keeper) continue;
      // Resting because the store has plenty of what it makes is not "nothing to do".
      const rest = restingAt(this.state, k);
      if (rest) {
        const res = plentyOf(rest);
        return line('hearthScene.keeper.plenty', { goods: RESOURCE_NAMES[res][1] });
      }
      if (!this.bodies[i]?.moving) return said;
      if (k.activity === 'sleep') return line('hearthScene.keeper.toBed');
      if (k.activity === 'supper') return line('hearthScene.keeper.toSupper');
      return said;
    }
    return said;
  }

  // ── Using things ───────────────────────────────────────────────────────────────────────

  private prompt(text: string, key: KeyOf | null, tone: PromptTone, kind: string): void {
    this.hud.setPrompt(text, key, tone);
    const root = this.hud.root;
    if (root.dataset.prompt !== kind) root.dataset.prompt = kind;
  }

  /** The one prompt at a place at home: "Press E to look at the sawmill" (menus.md §5). */
  private look(what: LookAt, kind: string): void {
    let text = this.kept(0, 'hearthScene.prompt.look', what, 0);
    if (text === null) {
      const place =
        what === 'hearthstone' || what === 'sign'
          ? line(`hearthScene.look.${what}`)
          : what === 'site'
            ? line('hearthScene.card.name.site')
            : what in KEEPER_NAMES
              ? KEEPER_NAMES[what as KeeperId]
              : line('hearthScene.card.name.the', {
                  building: BUILDING_NAMES[what as BuildingId],
                });
      text = this.keep(0, line('hearthScene.prompt.look', { place }));
    }
    this.prompt(text, 'interact', 'gold', kind);
  }

  /**
   * The traveller raising a site (from "Help raise it" on its card): one frame of work. It ends
   * when the site is done or the traveller walks. Returns the site's progress for the bar, 0
   * when nothing is being raised.
   */
  private raise(dt: number): number {
    const uid = this.raiseUid;
    if (uid < 0) return 0;
    const state = this.state;
    const b = buildingOf(state, uid);
    if (!b || !underWork(b) || this.walking || this.placing || this.picking) {
      this.raiseUid = -1;
      delete this.hud.root.dataset.raising;
      return 0;
    }
    this.knockT -= dt;
    if (this.knockT <= 0) {
      this.knockT = 0.42;
      this.ctx.sfx('buildKnock');
      // Each knock shows: a warm spark where the work is.
      const def = BUILDING_DEFS[b.kind];
      const x = (b.x + def.w / 2) * CELL;
      this.sparkT = 0;
      this.sparkAt.x = x + (this.hero.x < x ? -30 : 30);
      this.sparkAt.y = (b.y + def.h / 2) * CELL - 50;
      this.flip = x < this.hero.x;
    }
    helpBuild(state, uid, dt);
    this.dirty = true;
    this.timeLeft(siteSecondsLeft(state, uid, true), true, null);
    return Math.max(0.02, b.progress / Math.max(1, effortOf(b)));
  }

  /** "Help raise it": the card is closed and the traveller starts on the site. */
  private startRaising(uid: number): void {
    this.raiseUid = uid;
    this.knockT = 0;
    this.hud.root.dataset.raising = String(uid);
  }

  /** "Move it": the card is closed and the building is in hand, as if lifted from the plans. */
  private moveThis(uid: number): void {
    const b = buildingOf(this.state, uid);
    if (!b?.built) return;
    this.picking = false;
    this.pickUid = -1;
    this.startPlacing(b.kind);
    this.movingUid = uid;
    this.carryT = CARRY_SECONDS;
    this.modalCool = 0.2;
    this.ctx.sfx('chip');
    this.markPlacing();
  }

  /** A keeper was looked at: it turns to the traveller and waves. A picture, nothing more. */
  private wave(id: KeeperId): void {
    const keepers = this.state.keepers;
    for (let i = 0; i < keepers.length; i++) {
      if (keepers[i]!.id !== id || keepers[i]!.activity === 'sleep') continue;
      this.greetI = i;
      this.greetT = 0;
      this.ctx.sfx('trustUp', { gain: 0.35 });
      const root = this.hud.root;
      root.dataset.greeted = String(Number(root.dataset.greeted ?? 0) + 1);
    }
  }

  private interact(dt: number): void {
    const input = this.ctx.input;
    const s = this.near;
    const hud = this.hud;
    this.hintText = '';
    this.hintKey = null;
    this.hintTone = 'plain';
    this.stayI = -1;
    const ready = this.modalCool <= 0;
    // What Use would pick from here: a wild node in reach with something on it, or -1.
    let pick = -1;
    const pressed = ready && input.pressed('interact');
    const held = ready && this.holdArmed && input.held('interact');
    let hold = 0;
    if (s?.kind !== 'bench' && s?.kind !== 'craft') this.gear.away();
    // "Help raise it" was pressed on a site's card: the traveller works until it is done or
    // they walk away. The bar is the site's own progress.
    const raising = this.raise(dt);

    const f = this.foe;
    const nearFoe = f.on && f.broken < 0 && Math.hypot(f.x - this.hero.x, f.y - this.hero.y) < 380;
    // A swing turned to the Hollow and fell short: say so wherever the traveller stands.
    const missed = this.missT > 0 && f.on && f.broken < 0;
    if (!s) {
      if (this.step === 'carryFlame' && this.walked < 260) {
        this.prompt(line('tutorial.prompt.move'), 'move', 'plain', 'move');
      } else if (nearFoe || this.step === 'strikeHollow') {
        this.prompt(line('tutorial.prompt.strike'), 'strike', 'plain', 'strike');
      } else if (figureInReach(this.practice)) {
        // Beside the straw figure: what it is for, and that trying things here costs nothing.
        this.prompt(line('hearthScene.prompt.practice'), 'strike', 'plain', 'practice');
        this.hint(line('hearthScene.hint.practice'), null, 'plain');
      } else {
        this.prompt('', null, 'plain', '');
      }
      this.holdT = 0;
      this.ringU = raising;
      this.stepGather(false, -1, dt);
      if (missed) this.hint(line('hearthScene.hint.miss'), null, 'why');
      hud.setHint(this.hintText, this.hintKey, this.hintTone);
      hud.setHold(raising);
      return;
    }
    // A press at a hold prompt shows at once: the ring starts, and falls back if let go.
    const holdSpot = (s.kind === 'hearthstone' && !this.lit) || s.kind === 'node';
    if (pressed && holdSpot) this.kickT = KICK_SECONDS;

    const state = this.state;
    switch (s.kind) {
      case 'hearthstone': {
        if (!this.lit) {
          this.prompt(line('tutorial.prompt.lightHearthstone'), 'interact', 'gold', s.kind);
          if (held) {
            this.holdT += dt;
            if (this.holdT >= LIGHT_HOLD) this.lightHearthstone();
          } else {
            // Let go early and the ring falls back; it does not vanish.
            this.holdT = Math.max(0, this.holdT - dt * (LIGHT_HOLD / KICK_SECONDS));
          }
          hold = this.holdT / LIGHT_HOLD;
        } else {
          this.look('hearthstone', s.kind);
          if (pressed) this.ctx.panels.pause(PAGE_HEARTH);
        }
        break;
      }
      case 'store': {
        // One verb: look. Nothing is carried to or from the shelf by hand (D-055).
        this.look('storeShelf', s.kind);
        if (pressed) this.panels.store();
        // What the keepers eat at dusk is said where the food is, so it is never a surprise.
        const supper = this.step === null ? supperNeed(state) : 0;
        if (supper > 0) {
          this.hint(
            supper === 1
              ? line('hearthScene.hint.supperOne')
              : (this.kept(1, 'hearthScene.hint.supper', null, supper) ??
                  this.keep(1, line('hearthScene.hint.supper', { n: supper }))),
            null,
            'plain',
          );
        }
        break;
      }
      case 'node': {
        let node: HearthState['nodes'][number] | undefined;
        for (let i = 0; i < state.nodes.length; i++) {
          if (state.nodes[i]!.id === s.id) node = state.nodes[i];
        }
        if (!node || !this.lit) {
          this.prompt('', null, 'plain', '');
        } else if (node.amount < 1) {
          // With a Hollow to strike, an empty bush does not talk over it.
          if (this.step === 'strikeHollow') {
            this.prompt(line('tutorial.prompt.strike'), 'strike', 'plain', 'strike');
          } else {
            this.prompt(line('hearthScene.prompt.grows'), null, 'quiet', 'empty');
          }
        } else {
          let text: string;
          if (node.res !== 'berries') {
            text =
              this.kept(0, 'hearthScene.prompt.gather', node.res, 0) ??
              this.keep(
                0,
                line('hearthScene.prompt.gather', { what: RESOURCE_NAMES[node.res][1] }),
              );
          } else {
            text = line('tutorial.prompt.gather');
          }
          this.prompt(text, 'interact', 'gold', s.kind);
          pick = node.id;
        }
        break;
      }
      case 'site':
      case 'building': {
        const b = buildingOf(state, s.id);
        if (!b) break;
        this.look(s.kind === 'site' ? 'site' : b.kind, s.kind);
        if (pressed) this.panels.place(placeOfBuilding(state, b));
        if (underWork(b) && raising <= 0) {
          this.timeLeft(
            siteSecondsLeft(state, s.id, false),
            false,
            siteHelpers(state, s.id) > 0 ? this.helperOn(s.id) : null,
          );
        }
        break;
      }
      case 'craft':
      case 'bench':
        // A bench is its building: Look opens the place's card, where a piece is started.
        this.gear.atBench(s.id, pressed, dt, this.step !== null);
        break;
      case 'keeper': {
        const k = state.keepers[s.id];
        if (!k) break;
        // Look: the keeper's place card. The keeper turns and waves (the card asks for it).
        this.look(k.id, s.kind);
        if (pressed) this.panels.keeper(k.id);
        break;
      }
      case 'sign': {
        if (this.step !== null) {
          this.prompt(
            this.kept(0, 'hearthScene.prompt.signNotYet', this.objective, 0) ??
              this.keep(0, line('hearthScene.prompt.signNotYet', { objective: this.objective })),
            null,
            'why',
            'sign-wait',
          );
          if (pressed) this.ctx.sfx('deny');
        } else if (
          this.ctx.save.get().progress.ending === null &&
          nextDestination(this.ctx.save.get().progress) === null
        ) {
          this.prompt(line('hearthScene.prompt.signDone'), null, 'quiet', 'sign-done');
        } else {
          this.look('sign', s.kind);
          // What leaving means, said where you leave: what the sign will pack when that is
          // little, and work that carries on.
          const have = this.roadBerries + this.roadTonics;
          if (this.roadLight) {
            this.hint(
              have === 0
                ? line('hearthScene.hint.none')
                : (this.kept(1, 'hearthScene.hint.few', null, this.roadBerries * 64 + have) ??
                    this.keep(1, line('hearthScene.hint.few', { goods: this.packGoods() }))),
              null,
              'why',
            );
          } else if (workUnderWay(state)) {
            this.hint(line('hearthScene.hint.away'), null, 'plain');
          }
          if (pressed) this.setOut();
        }
        break;
      }
    }
    if (s.kind !== 'hearthstone') this.holdT = 0;
    // Gathering: hold in reach and the ring fills; full, the goods pop and the next pick starts.
    this.stepGather(held, pick, dt);
    if (s.kind === 'node' && this.gather.holdNode === s.id) {
      hold = this.gather.holdProgress;
      if (hold > 0 && !this.walking) this.flip = s.x < this.hero.x;
    }
    // A Hollow in reach is said even with something else to hand.
    if (missed) {
      this.hint(line('hearthScene.hint.miss'), null, 'why');
    } else if (nearFoe || this.step === 'strikeHollow') {
      this.hint(line('tutorial.prompt.strike'), 'strike', 'plain');
    }
    hud.setHint(this.hintText, this.hintKey, this.hintTone);
    if (holdSpot && this.kickT > 0) {
      const kick = KICK * (this.kickT / KICK_SECONDS);
      if (kick > hold) hold = kick;
    }
    if (raising > hold) hold = raising;
    this.ringU = hold;
    hud.setHold(hold);
  }

  /** The hint for this frame (written to the page once, at the end of `interact`). */
  private hint(text: string, key: KeyOf | null, tone: PromptTone): void {
    this.hintText = text;
    this.hintKey = key;
    this.hintTone = tone;
  }

  /**
   * How long the work here has left, said above the prompt: with the traveller's hands, or
   * that a keeper is on it and it finishes without them, or that only hands will finish it.
   */
  private timeLeft(seconds: number, helping: boolean, keeper: KeeperId | null): void {
    if (seconds === 0) return;
    if (helping && seconds > 0) {
      this.hint(
        this.kept(1, 'hearthScene.hint.leftHelping', null, seconds) ??
          this.keep(1, line('hearthScene.hint.leftHelping', { n: seconds })),
        null,
        'plain',
      );
    } else if (keeper && seconds > 0) {
      this.hint(
        this.kept(1, 'hearthScene.hint.leftKeeper', keeper, seconds) ??
          this.keep(
            1,
            line('hearthScene.hint.leftKeeper', { keeper: KEEPER_NAMES[keeper], n: seconds }),
          ),
        null,
        'plain',
      );
    } else {
      // Nobody at it: what holding would take, at the traveller's pace alone.
      const alone = this.aloneSeconds();
      if (alone <= 0) return;
      this.hint(
        this.kept(1, 'hearthScene.hint.leftAlone', null, alone) ??
          this.keep(1, line('hearthScene.hint.leftAlone', { n: alone })),
        null,
        'plain',
      );
    }
  }

  /** Seconds the near site or bench takes with the traveller's hands only. */
  private aloneSeconds(): number {
    const s = this.near;
    if (!s) return 0;
    if (s.kind === 'site') return siteSecondsLeft(this.state, s.id, true);
    return 0;
  }

  /** The first keeper raising the site with this uid. */
  private helperOn(uid: number): KeeperId | null {
    const keepers = this.state.keepers;
    for (let i = 0; i < keepers.length; i++) {
      const k = keepers[i]!;
      if (k.site !== uid) continue;
      if (k.activity === 'raise' || (k.activity === 'work' && k.job === 'building')) return k.id;
    }
    return null;
  }

  /** The line kept in `slot` if it still speaks of the same thing, else null (then `keep`). */
  private kept(slot: 0 | 1, id: string, a: unknown, b: number): string | null {
    if (this.keptId[slot] === id && this.keptA[slot] === a && this.keptB[slot] === b) {
      return this.keptText[slot];
    }
    this.keptId[slot] = id;
    this.keptA[slot] = a;
    this.keptB[slot] = b;
    return null;
  }

  private keep(slot: 0 | 1, text: string): string {
    this.keptText[slot] = text;
    return text;
  }

  /** What the road sign would pack now, in words. */
  private packGoods(): string {
    return goodsList({ berries: this.roadBerries, tonics: this.roadTonics });
  }

  /**
   * The road sign packs for the road (D-055): tonics and the berries beyond supper, straight
   * from the store, and says so. Little to pack is said once, with the choice to pick more; it
   * never stops the traveller leaving. Backing out of the map puts it all back (`enter`).
   */
  private setOut(): void {
    const state = this.state;
    const go = (): void => {
      const r = packForRoad(state);
      if (r.berries + r.tonics > 0) {
        this.say(line('hearthScene.toast.toppedUp', { goods: goodsList(r) }), 'info', 2.6);
      }
      this.ctx.sfx('confirm');
      this.changed();
      this.save();
      this.ctx.flow.openMap();
    };
    let berriesAbout = false;
    for (let i = 0; i < state.nodes.length; i++) {
      const n = state.nodes[i]!;
      if (n.res === 'berries' && n.amount >= 1) berriesAbout = true;
    }
    if (!this.roadLight || !berriesAbout) {
      go();
      return;
    }
    this.ctx.sfx('chip');
    const have = this.roadBerries + this.roadTonics;
    confirmPanel(this.ctx, {
      title: line('hearthScene.few.title'),
      body:
        have === 0
          ? line('hearthScene.few.bodyNone')
          : line('hearthScene.few.body', { goods: this.packGoods() }),
      yes: line('hearthScene.few.go'),
      no: line('hearthScene.few.stay'),
      onYes: go,
    });
  }

  private lightHearthstone(): void {
    this.lit = true;
    this.holdT = 0;
    this.holdArmed = false;
    this.step = 'pickBerries';
    this.berriesNeed = berriesWanted(packCapacity(this.state), HEARTH.handGather);
    this.ctx.sfx('lampsOn');
    this.ctx.sound?.ambience('hearthCrackle');
    this.flashT = 0;
    this.flashAt.x = 0;
    this.flashAt.y = 0;
    this.hud.setHome(true);
    this.note('tutorial.note.hearthLit');
    this.refreshHud();
  }

  /**
   * One step of the gather gesture (the glade's: content/gather.ts). A strike empties the ring,
   * as it does out there; letting go ends the run of picks and says where the goods went.
   */
  private stepGather(held: boolean, node: number, dt: number): void {
    const g = this.gather;
    if (this.swing >= 0) {
      dropGatherHold(g);
    } else if (stepGatherHold(g, held, node, dt)) {
      this.finishGather(g.holdNode);
    }
    if (this.pickRes && (!held || node < 0)) this.endPicking();
  }

  private finishGather(id: number): void {
    const state = this.state;
    const r = gatherByHand(state, id);
    if (!r.ok) {
      dropGatherHold(this.gather);
      this.endPicking();
      return;
    }
    this.ctx.sfx('gatherDone');
    let left = 0;
    for (let i = 0; i < state.nodes.length; i++) {
      const n = state.nodes[i]!;
      if (n.id !== id) continue;
      left = n.amount;
      this.pickT = 0;
      this.pickAt.x = nodeX(n);
      this.pickAt.y = nodeY(n) - 20;
    }
    if (this.pickRes !== r.res) this.pickStored = 0;
    this.pickRes = r.res;
    this.pickStored += r.stored;
    // Holding keeps picking until the node is empty.
    if (left < 1) {
      dropGatherHold(this.gather);
      this.endPicking();
    }
    this.changed();
  }

  /** A run of picks is over: say once that the goods are in the store. */
  private endPicking(): void {
    const res = this.pickRes;
    this.pickRes = null;
    if (!res) return;
    const st = this.pickStored;
    this.pickStored = 0;
    if (st <= 0) return;
    const names = RESOURCE_NAMES[res];
    this.say(
      line('hearthScene.toast.stored', { goods: `${st} ${names[st === 1 ? 0 : 1]}` }),
      'info',
      2.2,
    );
  }

  // ── Plans ──────────────────────────────────────────────────────────────────────────────

  private putAway(): boolean {
    if (!this.placing && !this.picking) return false;
    // Put away, or put back: a building that was lifted has never left its place.
    this.placing = null;
    this.picking = false;
    this.movingUid = -1;
    this.pickUid = -1;
    this.ctx.sfx('chip');
    this.hud.setHint('', null, 'plain');
    this.refreshHud();
    return true;
  }

  /**
   * Why the carried plan does not fit here, in a line that says the way out: the road, the
   * hearthstone's ground, the meadow's end, or what stands or grows here by name (its cells
   * kept in `blocker` for the ground mark).
   */
  private whyNot(reason: string, kind: BuildingId): string {
    if (reason === 'no.road') return line('hearthScene.place.road');
    if (reason === 'no.hearthstone') return line('hearthScene.place.hearthstone');
    if (reason === 'no.bounds') return line('hearthScene.place.ends');
    return this.blockerAt(kind) || line('hearthScene.place.ends');
  }

  private blockerAt(kind: BuildingId): string {
    const def = BUILDING_DEFS[kind];
    const x = this.cell.x;
    const y = this.cell.y;
    const out = this.blockRect;
    const state = this.state;
    for (let i = 0; i < state.buildings.length; i++) {
      const b = state.buildings[i]!;
      if (b.uid === this.movingUid) continue;
      const d = BUILDING_DEFS[b.kind];
      if (x < b.x + d.w && x + def.w > b.x && y < b.y + d.h && y + def.h > b.y) {
        out.x = b.x;
        out.y = b.y;
        out.w = d.w;
        out.h = d.h;
        this.blocker = out;
        return line('hearthScene.place.stands', { building: BUILDING_NAMES[b.kind] });
      }
    }
    for (let i = 0; i < state.nodes.length; i++) {
      const n = state.nodes[i]!;
      if (n.x >= x && n.x < x + def.w && n.y >= y && n.y < y + def.h) {
        out.x = n.x;
        out.y = n.y;
        out.w = 1;
        out.h = 1;
        this.blocker = out;
        return line(`hearthScene.place.wild.${n.res}`);
      }
    }
    return '';
  }

  /** The building in `picking` reach of the traveller (or under a mouse click), or null. */
  private liftable(click: boolean): BuildingState | null {
    const buildings = this.state.buildings;
    let px = this.hero.x;
    let py = this.hero.y;
    let reach = LIFT_REACH;
    if (click) {
      const ptr = this.ctx.input.pointer;
      const screen = this.ctx.camera.screen;
      px = this.camX + (ptr.x - screen.width / 2) / ZOOM;
      py = this.camY + (ptr.y - screen.height / 2) / ZOOM;
      reach = 1;
    }
    let best: BuildingState | null = null;
    let bestD = reach;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i]!;
      const d = BUILDING_DEFS[b.kind];
      const x0 = b.x * CELL;
      const y0 = b.y * CELL;
      const dx = Math.max(x0 - px, 0, px - (x0 + d.w * CELL));
      const dy = Math.max(y0 - py, 0, py - (y0 + d.h * CELL));
      const dist = Math.hypot(dx, dy);
      if (dist < bestD) {
        bestD = dist;
        best = b;
      }
    }
    return best;
  }

  /** Nothing in hand yet: the nearest building in reach wears gold and can be lifted. */
  private updatePicking(): void {
    const input = this.ctx.input;
    const hud = this.hud;
    hud.setHold(0);
    this.blocker = null;
    const b = this.liftable(false);
    this.pickUid = b ? b.uid : -1;
    hud.setHint(line('hearthScene.move.choose'), null, 'plain');
    if (b) {
      this.prompt(
        this.kept(0, 'hearthScene.move.lift', b.kind, 0) ??
          this.keep(0, line('hearthScene.move.lift', { building: BUILDING_NAMES[b.kind] })),
        'confirm',
        'gold',
        'lift',
      );
    } else this.prompt(line('hearthScene.move.stop'), 'pause', 'plain', 'put-away');
    this.markPlacing();
    if (this.modalCool > 0) return;
    const fighting = input.pressed('sidestep');
    if (input.pressed('cancel') && !input.pressed('pause') && !fighting) {
      this.putAway();
      return;
    }
    const click = this.strikeBlock <= 0 && this.clicked();
    const target = click ? (this.liftable(true) ?? b) : b;
    if (!(input.pressed('confirm') && !fighting) && !click) return;
    if (!target) {
      if (!click) this.ctx.sfx('deny');
      return;
    }
    this.picking = false;
    this.pickUid = -1;
    this.startPlacing(target.kind);
    this.movingUid = target.uid;
    this.carryT = CARRY_SECONDS;
    this.modalCool = 0.2;
    this.ctx.sfx('chip');
    this.markPlacing();
  }

  private startPlacing(kind: BuildingId): void {
    this.placing = kind;
    this.picking = false;
    this.movingUid = -1;
    this.thereKind = null;
    this.handsT = 0;
    this.ghostMouse = false;
    this.fits = false;
    this.cold = false;
    this.coldArmed = false;
    this.refreshHud();
  }

  private updatePlacing(): void {
    const kind = this.placing;
    if (!kind) return;
    const input = this.ctx.input;
    const hud = this.hud;
    // With a mouse in hand the plan is held under the pointer, so a click sets it down where
    // it is clicked; walking takes it back out in front of the traveller. It goes to the
    // pointer on a move or a fresh press (never on the click that chose it in the panel), and
    // a key that is not a step leaves it where it is shown: Enter sets down what is seen.
    const ptr = input.pointer;
    const device = input.lastDevice;
    if (this.walking || (device !== 'mouse' && device !== 'keyboard')) this.ghostMouse = false;
    else if (
      device === 'mouse' &&
      ptr.inside &&
      ((ptr.down && !this.pointerWas) || Math.abs(ptr.dx) + Math.abs(ptr.dy) > 0.5)
    ) {
      this.ghostMouse = true;
    }
    if (this.ghostMouse) {
      const screen = this.ctx.camera.screen;
      ghostAt(
        this.camX + (ptr.x - screen.width / 2) / ZOOM,
        this.camY + (ptr.y - screen.height / 2) / ZOOM,
        kind,
        this.cell,
      );
    } else ghostCell(this.hero.x, this.hero.y, this.faceX, this.faceY, kind, this.cell);
    const moving = this.movingUid >= 0;
    if (moving && !buildingOf(this.state, this.movingUid)) {
      // What was carried is gone (it cannot be, with both hands on it): nothing is in hand.
      this.putAway();
      return;
    }
    const cx = this.cell.x;
    const cy = this.cell.y;
    const r = canPlace(this.state, kind, cx, cy, this.movingUid);
    this.fits = r.ok;
    this.cold = r.ok && !r.lit;
    // A spot in the dark is chosen on purpose: the first press only asks, and moving on unasks.
    if (!this.cold || cx !== this.coldX || cy !== this.coldY) {
      this.coldArmed = false;
    }
    this.coldX = cx;
    this.coldY = cy;
    hud.setHold(0);
    this.blocker = null;
    const at = cx * 1000 + cy;
    // "Or put it there" has a there: found again only when the ghost or the hearth changes.
    if (!this.cold) this.hasThere = false;
    else {
      const n = this.state.buildings.length;
      if (
        kind !== this.thereKind ||
        at !== this.thereAt ||
        this.state.rank !== this.thereRank ||
        n !== this.thereN
      ) {
        this.thereKind = kind;
        this.thereAt = at;
        this.thereRank = this.state.rank;
        this.thereN = n;
        const spot = nearestLitSpot(this.state, kind, cx, cy, this.movingUid);
        this.hasThere = spot !== null;
        if (spot) {
          this.there.x = spot.x;
          this.there.y = spot.y;
        }
        this.raiseN = levelThatLights(this.state, kind, cx, cy) ?? 0;
      }
    }
    const setDown = moving ? 'hearthScene.move.set' : 'tutorial.prompt.placePlan';
    const putAway = moving ? 'hearthScene.move.back' : 'hearthScene.prompt.putAway';
    if (this.handsT > 0) {
      // A fighting key was pressed: what it does with a plan in hand, said plainly.
      hud.setHint(
        line(moving ? 'hearthScene.move.handsFull' : 'hearthScene.hint.handsFull'),
        null,
        'why',
      );
      this.prompt(
        line(r.ok ? setDown : putAway),
        r.ok ? 'confirm' : 'pause',
        r.ok && r.lit ? 'gold' : 'plain',
        r.ok ? (r.lit ? 'place' : this.coldArmed ? 'place-cold-sure' : 'place-cold') : 'put-away',
      );
    } else if (!r.ok) {
      // Why not, and the way out; what is in the way is marked on the ground.
      const why = this.kept(1, r.reason, kind, at);
      if (why === null || r.reason === 'no.blocked') {
        // The mark is laid again each frame (it is cleared above); the words are kept.
        const text = this.whyNot(r.reason, kind);
        if (why === null) this.keep(1, text);
      }
      hud.setHint(this.keptText[1], null, 'why');
      this.prompt(line(putAway), 'pause', 'plain', 'put-away');
    } else if (r.lit) {
      hud.setHint(
        moving && this.carryT > 0
          ? (this.kept(1, 'hearthScene.move.carry', kind, 0) ??
              this.keep(1, line('hearthScene.move.carry', { building: BUILDING_NAMES[kind] })))
          : line('hearthScene.place.lit'),
        null,
        'plain',
      );
      this.prompt(line(setDown), 'confirm', 'gold', 'place');
    } else {
      // Not frost: the dark is not harm, only not yet home. The line says how it gets lit.
      const n = this.raiseN;
      hud.setHint(
        this.coldArmed
          ? line('hearthScene.place.cold')
          : n > 0
            ? (this.kept(1, 'hearthScene.place.raise', this.hasThere, n) ??
              this.keep(
                1,
                line(this.hasThere ? 'hearthScene.place.raise' : 'hearthScene.place.raiseOnly', {
                  n,
                }),
              ))
            : line(this.hasThere ? 'hearthScene.place.never' : 'hearthScene.place.neverOnly'),
        null,
        'plain',
      );
      if (this.coldArmed) {
        this.prompt(line('hearthScene.place.coldConfirm'), 'confirm', 'plain', 'place-cold-sure');
      } else {
        this.prompt(line('hearthScene.place.coldAsk'), 'confirm', 'plain', 'place-cold');
      }
    }
    this.markPlacing();
    if (this.modalCool > 0) return;
    // Sidestep's keys (Space, the pad's B) are fighting keys here as everywhere: they neither
    // set the plan down nor put it away.
    const fighting = input.pressed('sidestep');
    if (input.pressed('cancel') && !input.pressed('pause') && !fighting) {
      this.putAway();
      return;
    }
    // A click sets it down under the pointer, as Enter does where the ghost stands: the mouse
    // is never ignored while a plan is in hand. The strike key and the pad's X do not.
    const click = this.strikeBlock <= 0 && this.clicked();
    if (!(input.pressed('confirm') && !fighting) && !click) return;
    if (!r.ok) {
      this.ctx.sfx('deny');
      return;
    }
    if (this.cold && !this.coldArmed) {
      // Nothing is spent yet: the warning is read, and the next press sets it down.
      this.coldArmed = true;
      this.ctx.sfx('deny');
      this.prompt(line('hearthScene.place.coldConfirm'), 'confirm', 'plain', 'place-cold-sure');
      return;
    }
    const free = !moving && Object.keys(planCost(this.state, kind)).length === 0;
    // A move is free and at once: the building, its keeper, its goods and its work go with it.
    const placed = moving
      ? moveBuilding(this.state, this.movingUid, this.cell.x, this.cell.y)
      : placePlan(this.state, kind, this.cell.x, this.cell.y);
    if (!placed.ok) {
      this.ctx.sfx('deny');
      this.say(hearthLine(placed.reason, placed.params), 'warn');
      return;
    }
    this.placing = null;
    this.movingUid = -1;
    this.cold = false;
    this.coldArmed = false;
    this.holdArmed = false;
    this.modalCool = 0.2;
    this.ctx.sfx('buildKnock');
    if (moving) {
      const root = this.hud.root;
      root.dataset.moved = String(Number(root.dataset.moved ?? 0) + 1);
      this.say(line('hearthScene.move.done', { building: BUILDING_NAMES[kind] }), 'success');
    } else {
      this.say(
        line(free && kind === 'nest' ? 'hearthScene.place.setFree' : 'hearthScene.place.set', {
          building: BUILDING_NAMES[kind],
        }),
        'success',
      );
    }
    this.sparkT = 0;
    this.sparkAt.x = (this.cell.x + BUILDING_DEFS[kind].w / 2) * CELL;
    this.sparkAt.y = (this.cell.y + BUILDING_DEFS[kind].h / 2) * CELL;
    hud.setHint('', null, 'plain');
    this.changed();
  }

  // ── Panels, rest, events ───────────────────────────────────────────────────────────────

  private panelOpened(_name: PanelName): void {
    this.refreshHud();
  }

  /** A page of the book was turned to: the guide may have been waiting for it. */
  private pageRead(page: string): void {
    if (page === PAGE_KEEPERS && !this.ledgerSeen) {
      this.ledgerSeen = true;
      if (this.state.keepers.length > 0) this.note('tutorial.note.ledger');
    }
    if (page === PAGE_HEARTH && this.goal?.step === 'chooseBlessing') {
      this.note('tutorial.note.blessing');
    }
  }

  private rest(): void {
    const report = restUntilMorning(this.state);
    this.events.length = 0;
    drainEvents(this.state, this.events);
    this.events.length = 0;
    for (const b of this.bodies) b.placed = false;
    this.foe.on = false;
    dismissNight(this.practice);
    this.glanceT = 0;
    this.hush();
    this.ctx.sfx('supper');
    this.ctx.sfx('pageTurn');
    this.save();
    this.refreshHud();
    this.panels.morning(report);
  }

  private onEvents(): void {
    const ctx = this.ctx;
    for (const e of this.events) {
      switch (e.type) {
        case 'dusk':
          if (this.state.keepers.length > 0) {
            this.say(line('hearthScene.toast.dusk'), 'info', 3.2);
            ctx.sfx('supper');
          } else {
            this.say(line('hearthScene.toast.duskAlone'), 'info', 3.2);
          }
          // The first dusk says what the day bar is for.
          if (!this.duskNoted) {
            this.duskNoted = true;
            this.note('tutorial.note.dusk');
          }
          break;
        case 'night':
          this.say(line('hearthScene.toast.night'), 'info', 3.2);
          break;
        case 'wentHungry':
          this.say(line('hearthScene.toast.hungry', { keeper: KEEPER_NAMES[e.keeper] }), 'warn', 6);
          break;
        case 'ate':
          if (e.late) {
            ctx.sfx('supper');
            this.say(
              line('hearthScene.toast.lateSupper', { keeper: KEEPER_NAMES[e.keeper] }),
              'success',
            );
          }
          break;
        case 'lampsLit':
          ctx.sfx('lampsOn');
          break;
        case 'hollow':
          this.sayHollow(e.outcome, e.kind, e.lost);
          break;
        case 'hauled':
          if (e.by !== 'traveller') this.bringIn(e.by, e.goods);
          break;
        case 'built':
          void buildingMoment(ctx, e.kind, 1);
          this.glow(e.uid);
          if (!this.builtNoted && this.state.keepers.length > 0) {
            this.builtNoted = true;
            this.note('tutorial.note.built');
          }
          break;
        case 'upgraded':
          void buildingMoment(ctx, e.kind, e.level);
          this.glow(e.uid);
          break;
        case 'gearFinished':
          // It counts at once; it is shown at the next quiet moment (`HearthGear.tick`).
          break;
        case 'tierRose':
          void blessingMoment(ctx, e.blessing, e.tier);
          break;
        case 'rankRose':
          // The level-up is a moment of its own (space.ts): no toast or fanfare here as well.
          break;
        case 'slotOpened':
          // The first slot comes with the first keeper; only a risen hearth opens another.
          // (Not when the level-up's own moment is about to say so.)
          if (e.slots >= 2 && !momentWillSay(this.state, null)) {
            this.note('tutorial.note.slotOpened');
          }
          break;
        case 'planUnlocked':
          if (momentWillSay(this.state, e.plan)) break;
          this.say(hearthLine('new.plan', { building: e.plan }), 'success');
          break;
        default:
          break;
      }
    }
    this.events.length = 0;
    this.dirty = true;
    this.panels.refresh();
    this.refreshHud();
  }

  /** What tonight's Hollow did, and what striking it is worth: said as it happens. */
  private sayHollow(
    outcome: HollowOutcome,
    kind: BuildingId | null,
    lost: Partial<Record<ResourceId, number>>,
  ): void {
    if (outcome === 'snuffed' && kind) {
      this.say(
        line('hearthScene.toast.hollowSnuffed', {
          goods: goodsList(lost),
          building: BUILDING_NAMES[kind],
        }),
        'warn',
        7,
      );
    } else if (outcome === 'prowled' && kind) {
      this.say(
        line('hearthScene.toast.hollowProwled', { building: BUILDING_NAMES[kind] }),
        'warn',
        7,
      );
    } else if (outcome === 'light') {
      this.say(line('hearthScene.toast.hollowNear'), 'warn', 6);
    }
  }

  /** A dab of warm light where something was just raised. */
  private glow(uid: number): void {
    const b = buildingOf(this.state, uid);
    if (!b) return;
    const def = BUILDING_DEFS[b.kind];
    this.flashT = 0;
    this.flashAt.x = (b.x + def.w / 2) * CELL;
    this.flashAt.y = (b.y + def.h / 2) * CELL;
  }

  // ── The first visit ────────────────────────────────────────────────────────────────────

  private updateTutorial(): void {
    switch (this.step) {
      case 'carryFlame':
        if (this.near?.kind === 'hearthstone') {
          this.step = 'lightHearthstone';
          this.refreshHud();
        }
        break;
      case 'lightHearthstone':
        if (this.near?.kind !== 'hearthstone' && this.holdT <= 0) {
          // Walked away again: the chip goes back to the walk.
          this.step = 'carryFlame';
          this.refreshHud();
        }
        break;
      case 'pickBerries':
        if (this.state.stock.berries >= this.berriesNeed) {
          // Then the first staff: started here, ready at the first homecoming.
          this.step = 'bindStaff';
          this.refreshHud();
        }
        break;
      case 'bindStaff':
        if (this.gear.staffStarted()) this.callHollow();
        break;
      default:
        break;
    }
  }

  /** The light draws something: the first Hollow, at the edge, as the day turns gold. */
  private callHollow(): void {
    this.step = 'strikeHollow';
    const best = firstHollowSpot(this.state, this.hero.x, this.hero.y, this.scratch);
    this.spawnFoe(best.x, best.y, true);
    this.duskFrom = this.state.time;
    this.duskT = 0;
    this.note('tutorial.note.frost');
    this.ctx.sfx('telegraph');
    this.refreshHud();
  }

  /** Roll the standing clock on to the golden hour, so the cold light reads. */
  private rollDusk(dt: number): void {
    this.duskT = Math.min(1, this.duskT + dt / 2.5);
    const to = HEARTH.daySeconds * (HEARTH.duskAt - 0.01);
    const u = this.duskT * this.duskT * (3 - 2 * this.duskT);
    this.state.time = Math.max(this.duskFrom, this.duskFrom + (to - this.duskFrom) * u);
    if (this.duskT >= 1) this.duskT = -1;
  }

  private note(id: string, params?: Record<string, string | number>): void {
    // The line that says why you woke here is not talked over by smaller news.
    if (this.noteHeld && this.noteT > 0) return;
    this.noteHeld = false;
    this.noteT = NOTE_SECONDS;
    const text = line(id, params);
    this.hud?.setNote(text);
    this.pendingNote = this.hud ? '' : text;
  }
  private pendingNote = '';
  private noteHeld = false;

  // ── HUD ────────────────────────────────────────────────────────────────────────────────

  private currentGoal(): Goal {
    const state = this.state;
    switch (this.step) {
      case 'carryFlame':
      case 'lightHearthstone':
      case 'strikeHollow':
        return { step: this.step };
      case 'pickBerries':
        return { step: 'pickBerries', have: state.stock.berries, need: this.berriesNeed };
      case 'bindStaff':
        return this.gear.staffGoal();
      default:
        this.view.placing = this.placing;
        this.view.atHearthstone = false;
        this.view.ledgerSeen = this.ledgerSeen;
        this.view.roadAhead = nextDestination(this.ctx.save.get().progress) !== null;
        this.view.rows = this.rows;
        return this.gear.goal(nextGoal(state, this.view));
    }
  }

  private pointAt(x: number, y: number): void {
    this.goalAt.x = x;
    this.goalAt.y = y;
    this.hasGoalAt = true;
  }

  /** Words, a place and a button for the goal. */
  private applyGoal(goal: Goal): void {
    const state = this.state;
    this.hasGoalAt = false;
    let text = '';
    let count = '';
    let want = '';
    // Gear has its own words for some goals (./gear/goal.ts): the step stays the guide's.
    const own = this.gear.goalWords(goal, this.step === 'bindStaff', this.hero.x, this.hero.y);
    if (own) {
      if (own.at) this.pointAt(own.x, own.y);
      this.showGoal(own.text, own.count, '', goal.step);
      return;
    }
    switch (goal.step) {
      case 'carryFlame':
      case 'lightHearthstone':
        text = line(`tutorial.objective.${goal.step}`);
        this.pointAt(0, 0);
        break;
      case 'pickBerries': {
        text = line('tutorial.objective.pickBerries');
        count = line('tutorial.progress.count', { have: goal.have, need: goal.need });
        const n = nearestNode(state, 'berries', this.hero.x, this.hero.y);
        if (n) this.pointAt(n.x, n.y);
        break;
      }
      case 'strikeHollow':
        text = line('tutorial.objective.strikeHollow');
        // The trail ends where you stand to strike it, in the warm; the Hollow is not gold.
        if (this.foe.on) {
          const at = strikeStand(this.foe.homeX, this.foe.homeY, this.scratch);
          this.pointAt(at.x, at.y);
        }
        break;
      case 'placePlan':
        text = line('tutorial.objective.placePlan', { building: BUILDING_NAMES[goal.building] });
        break;
      case 'raisePlan': {
        text = line('tutorial.objective.raisePlan', { building: BUILDING_NAMES[goal.building] });
        const b = buildingOf(state, goal.uid);
        if (b) {
          const def = BUILDING_DEFS[b.kind];
          this.pointAt((b.x + def.w / 2) * CELL, (b.y + def.h) * CELL);
        }
        break;
      }
      case 'openPlans':
        text = line('tutorial.objective.openPlans', { keeper: KEEPER_NAMES[goal.keeper] });
        want = PAGE_PLANS;
        break;
      case 'gatherFor': {
        text = line('hearthScene.objective.gatherFor', {
          goods: `${goal.short} ${RESOURCE_NAMES[goal.res][goal.short === 1 ? 0 : 1]}`,
          building: BUILDING_NAMES[goal.building],
        });
        const n = nearestNode(state, goal.res, this.hero.x, this.hero.y);
        if (n) this.pointAt(n.x, n.y);
        break;
      }
      case 'chooseBlessing':
        text = line('tutorial.objective.chooseBlessing');
        this.pointAt(0, 0);
        break;
      case 'carryBlessing':
        text = line('tutorial.objective.carryBlessing', {
          blessing: BLESSING_NAMES[goal.blessing],
        });
        break;
      case 'feed': {
        text = line('hearthScene.objective.feed', { keeper: KEEPER_NAMES[goal.keeper] });
        const n = nearestNode(state, 'berries', this.hero.x, this.hero.y);
        if (n) this.pointAt(n.x, n.y);
        break;
      }
      case 'pickForRoad': {
        text = line('hearthScene.objective.pickForRoad');
        const n = nearestNode(state, 'berries', this.hero.x, this.hero.y);
        if (n) this.pointAt(n.x, n.y);
        break;
      }
      case 'openLedger':
        text = line('tutorial.objective.openLedger');
        want = PAGE_KEEPERS;
        break;
      case 'buildWork':
        text = line('hearthScene.objective.buildWork', {
          keeper: KEEPER_NAMES[goal.keeper],
          building: BUILDING_NAMES[goal.building],
        });
        want = PAGE_PLANS;
        break;
      case 'makeGear': {
        const b = state.buildings.find((x) => x.kind === goal.at && x.built);
        text = line('hearthScene.objective.makeGear', {
          gear: GEAR_NAMES[goal.gear][goal.level]?.toLowerCase() ?? '',
          building: BUILDING_NAMES[goal.at],
        });
        if (b) {
          const def = BUILDING_DEFS[b.kind];
          this.pointAt((b.x + def.w / 2) * CELL, (b.y + def.h) * CELL);
        }
        break;
      }
      case 'helpRaise': {
        text = line('hearthScene.objective.helpRaise', {
          building: BUILDING_NAMES[goal.building],
        });
        const b = buildingOf(state, goal.uid);
        if (b) {
          const def = BUILDING_DEFS[b.kind];
          this.pointAt((b.x + def.w / 2) * CELL, (b.y + def.h) * CELL);
        }
        break;
      }
      case 'helpGear': {
        text = line('hearthScene.objective.helpGear', {
          gear: GEAR_NAMES[goal.gear][goal.level]?.toLowerCase() ?? '',
        });
        const b = buildingOf(state, goal.uid);
        if (b) {
          const def = BUILDING_DEFS[b.kind];
          this.pointAt((b.x + def.w / 2) * CELL, (b.y + def.h) * CELL);
        }
        break;
      }
      case 'gatherForGear': {
        text = line('hearthScene.objective.gatherForGear', {
          goods: `${goal.short} ${RESOURCE_NAMES[goal.res][goal.short === 1 ? 0 : 1]}`,
          gear: GEAR_NAMES[goal.gear][goal.level]?.toLowerCase() ?? '',
        });
        const n = nearestNode(state, goal.res, this.hero.x, this.hero.y);
        if (n) this.pointAt(n.x, n.y);
        break;
      }
      case 'takeRoad': {
        const dest = nextDestination(this.ctx.save.get().progress);
        // A plan waiting on goods the road ahead has: the chip names the good and the road.
        const lack = this.roadLine(goal.res, goal.short, goal.building, dest);
        // With work under way, the chip says it will carry on without you.
        text =
          lack ||
          (goal.working
            ? line('hearthScene.objective.roadWork')
            : line('tutorial.objective.takeRoad', {
                region: dest ? line(regionInline(dest)) : '',
              }));
        this.pointAt(SIGN.x, SIGN.y);
        break;
      }
      case 'rest': {
        // After the last road a freed one can be walked again for what a plan is short of;
        // and when nothing is left to build the chip says so and asks for nothing.
        const lack = this.roadLine(goal.res, goal.short, goal.building, null);
        if (lack) {
          text = lack;
          this.pointAt(SIGN.x, SIGN.y);
        } else if (goal.whole) text = line('hearthScene.objective.whole');
        else {
          text = line('hearthScene.objective.rest');
          this.pointAt(0, 0);
        }
        break;
      }
      case 'stay':
        // Once the story is told the chip says so; the sign turns the last page back.
        text =
          this.ctx.save.get().progress.ending !== null
            ? line('hearthScene.objective.told')
            : line('hearthScene.objective.stay');
        break;
    }
    this.showGoal(text, count, want, goal.step);
  }

  /** "Fetch 6 wood for the sawmill on the road to …", or '' when no road in reach has it. */
  private roadLine(
    res: ResourceId | null,
    short: number,
    building: BuildingId | null,
    dest: DestinationId | null,
  ): string {
    if (!res || !building) return '';
    const road = roadWith(res, dest, this.ctx.save.get().progress.freed);
    // While the story's road is ahead it is the only one the chip sends the traveller down.
    if (!road || (road.again && dest !== null)) return '';
    return line(road.again ? 'hearthScene.objective.roadAgain' : 'hearthScene.objective.roadFor', {
      goods: `${short} ${RESOURCE_NAMES[res][short === 1 ? 0 : 1]}`,
      building: BUILDING_NAMES[building],
      region: line(regionInline(road.region)),
    });
  }

  private showGoal(text: string, count: string, want: string, step: string): void {
    const hud = this.hud;
    this.objective = text;
    hud.setObjective(text);
    hud.setCount(count);
    hud.setWant(want);
    const data = hud.root.dataset;
    if (data.step !== step) data.step = step;
    const ended = this.ctx.save.get().progress.ending !== null ? 'true' : 'false';
    if (data.ended !== ended) data.ended = ended;
    const gx = this.hasGoalAt ? Math.round(this.goalAt.x) : Number.NaN;
    const gy = this.hasGoalAt ? Math.round(this.goalAt.y) : Number.NaN;
    if (!Object.is(gx, this.goalX) || !Object.is(gy, this.goalY)) {
      this.goalX = gx;
      this.goalY = gy;
      data.goal = this.hasGoalAt ? `${gx},${gy}` : '';
    }
  }
  private goalX = Number.NaN;
  private goalY = Number.NaN;
  private rows: readonly LedgerRow[] | undefined;

  private nightHoldT = 0;
  private reachX = Number.NaN;
  private reachY = Number.NaN;

  /**
   * Where the thing in reach stands (world px), for the touch layer to follow: `data-reach`
   * is "x,y", or empty with nothing in reach. Written only when it changes.
   */
  private markReach(): void {
    const s = this.near;
    const x = s ? Math.round(s.x) : Number.NaN;
    const y = s ? Math.round(s.y) : Number.NaN;
    if (x === this.reachX && y === this.reachY) return;
    if (Number.isNaN(x) && Number.isNaN(this.reachX)) return;
    this.reachX = x;
    this.reachY = y;
    this.hud.root.dataset.reach = s ? `${x},${y}` : '';
  }

  /** What is carried and whether it fits: written when it changes, as the plan is walked about. */
  private markPlacing(): void {
    const data = this.hud.root.dataset;
    const placing = this.placing ?? '';
    if (data.placing !== placing) data.placing = placing;
    const fits = this.placing && this.fits ? '1' : '';
    if (data.fits !== fits) data.fits = fits;
    const cold = this.placing && this.cold ? (this.coldArmed ? 'sure' : 'ask') : '';
    if (data.cold !== cold) data.cold = cold;
    const moving = this.placing && this.movingUid >= 0 ? String(this.movingUid) : '';
    if (data.moving !== moving) data.moving = moving;
    const picking = this.picking ? (this.pickUid >= 0 ? String(this.pickUid) : 'none') : '';
    if (data.picking !== picking) data.picking = picking;
  }

  private refreshHud(): void {
    const hud = this.hud;
    if (!hud) return;
    this.hudT = HUD_EVERY;
    const state = this.state;
    if (this.pendingNote) {
      hud.setNote(this.pendingNote);
      this.pendingNote = '';
    }
    // The ledger's rows are worked out once, for the goal and for the keepers' chips.
    const rows = ledgerRows(state);
    this.rows = rows;
    const fo = this.foe;
    const night = this.step === null && fo.on && !fo.first && fo.broken < 0 && !this.placing;
    // Tonight's chip holds a moment past a flicker of the Hollow (a step out of the light, a
    // plan in hand and put away), so it never blinks between the Hollow and the day's errand.
    if (night) this.nightHoldT = NIGHT_HOLD;
    const stillNight = night || (this.nightGoal && this.nightHoldT > 0 && fo.broken < 0);
    const goal = this.currentGoal();
    this.rows = undefined;
    if (stillNight) {
      // Tonight's Hollow comes before the day's errands: say what it is worth, and lead there.
      if (!this.nightGoal) {
        this.nightGoal = true;
        this.goal = null;
        this.pointAt(fo.homeX, fo.homeY);
        const light = HOLLOW_DEFS.stalker.light[0];
        const at =
          state.hollow && state.hollow.target >= 0 ? buildingOf(state, state.hollow.target) : null;
        this.showGoal(
          at
            ? line('hearthScene.objective.nightHollowAt', {
                building: BUILDING_NAMES[at.kind],
                light,
              })
            : line('hearthScene.objective.nightHollow', { light }),
          '',
          '',
          'nightHollow',
        );
      }
    } else if (
      this.nightGoal ||
      !sameGoal(this.goal, goal) ||
      this.gear.goalChanged() ||
      goal.step === 'pickBerries' ||
      goal.step === 'gatherFor' ||
      goal.step === 'gatherForGear'
    ) {
      this.nightGoal = false;
      this.goal = goal;
      this.applyGoal(goal);
    } else if (goal.step === 'pickForRoad') {
      this.applyGoal(goal);
    }
    this.gear.hud(this.step !== null);
    const f = dayFraction(state);
    const phase = clockPhase(f);
    hud.setClock(state.day, phase, f);
    hud.setStock(stockChips(state));
    const w = warmthProgress(state);
    hud.setRank(state.rank, w.warmth, w.next, state.light);
    // With a building in hand the bar also says what the next level lights.
    const build = (this.placing !== null || this.picking) && w.next !== null;
    const noteKey = build ? `${state.rank}/${state.kindle}/${state.buildings.length}` : '';
    if (noteKey !== this.rankNoteKey) {
      this.rankNoteKey = noteKey;
      const n = build ? cellsGained(state, state.rank, state.rank + 1) : 0;
      hud.setRankNote(
        n <= 0
          ? ''
          : line(n === 1 ? 'hearthScene.level.lightsOne' : 'hearthScene.level.lights', {
              next: state.rank + 1,
              n,
            }),
      );
    }
    // Nothing is carried at home: the count is what the road sign would pack now.
    const road = roadPack(state);
    this.roadBerries = road.berries;
    this.roadTonics = road.tonics;
    this.roadLight = road.berries + road.tonics < packWanted(state);
    hud.setPack(road.berries, road.tonics, packCapacity(state));
    // Nothing is shown before it works (D-054): the rules say what exists yet.
    const hasPack = shown(state, 'pack');
    hud.setHas(hasPack, shown(state, 'bite'));
    this.arrivals(hasPack, shown(state, 'goods:tonics'));
    // What is worn and carried is what is practised with: the road's own numbers.
    refitPractice(this.practice, kitAtHome(state, this.ctx.save.get().progress));
    setFigure(this.practice, this.step === null && this.lit, FIGURE_AT.x, FIGURE_AT.y);
    this.watchKit(state);
    const chips = this.keeperRows;
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]!;
      let chip = chips[i];
      if (!chip) {
        chip = { id: r.keeper, name: '', doing: '', care: false };
        chips[i] = chip;
      }
      chip.id = r.keeper;
      chip.name = KEEPER_NAMES[r.keeper];
      chip.doing = this.doingNow(r.keeper, hearthLine(r.doing.id, r.doing.params));
      // Warning colour is for real trouble; a keeper with nothing to do is only waiting.
      chip.care = TROUBLE.has(r.state.id);
    }
    chips.length = rows.length;
    hud.setKeepers(this.keeperRows);
    this.markHero();
    this.markPlacing();
    const data = hud.root.dataset;
    if (data.phase !== phase) data.phase = phase;
    const lit = this.lit ? '1' : '';
    if (data.lit !== lit) data.lit = lit;
    const mood = this.lit && (phase === 'night' || phase === 'dusk') ? 'hearthNight' : 'hearthDay';
    if (mood !== this.mood) {
      this.mood = mood;
      this.ctx.music(mood);
    }
  }

  // ── Camera ─────────────────────────────────────────────────────────────────────────────

  private clampCamera(): void {
    const cam = this.ctx.camera;
    const vw = cam.screen.width / ZOOM;
    const vh = cam.screen.height / ZOOM;
    const x0 = MEADOW.x0 - 240 + vw / 2;
    const x1 = MEADOW.x1 + 240 - vw / 2;
    const y0 = HORIZON - 190 + vh / 2;
    const y1 = SIGN.y + 430 - vh / 2;
    this.camX = x1 > x0 ? Math.max(x0, Math.min(x1, this.camX)) : (x0 + x1) / 2;
    this.camY = y1 > y0 ? Math.max(y0, Math.min(y1, this.camY)) : (y0 + y1) / 2;
  }

  private follow(dt: number): void {
    let tx = this.hero.x;
    let ty = this.hero.y - 60;
    const f = this.foe;
    const glance = this.glanceT > 0 && !this.ctx.settings.reducedMotion;
    if (f.on && f.broken < 0 && (f.first || glance)) {
      // Lean toward the Hollow so it is on the page: the first one all the while, tonight's
      // for a moment as it comes.
      const dx = f.x - tx;
      const dy = f.y - ty;
      const d = Math.hypot(dx, dy);
      const lean = f.first ? Math.min(d * 0.45, 380) : Math.min(d * 0.75, 700);
      if (d > 1) {
        tx += (dx / d) * lean;
        ty += (dy / d) * lean;
      }
    } else if (this.placing) {
      tx += this.faceX * 120;
      ty += this.faceY * 90;
    } else {
      signLean(tx, ty, this.lean);
      tx = this.lean.x;
      ty = this.lean.y;
    }
    if (this.space.growing) {
      // The whole circle, while its edge rolls out.
      tx = 0;
      ty = -20;
    }
    const k = this.ctx.settings.reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    this.clampCamera();
  }

  // ── Drawing ────────────────────────────────────────────────────────────────────────────

  private so(): Opts {
    const o = this.o;
    o.pose = 'idle';
    o.flip = false;
    o.scale = 1;
    o.alpha = 1;
    o.hop = 0;
    o.progress = 0;
    o.phase = 0;
    o.flash = 0;
    o.grey = 0;
    o.reveal = 1;
    o.emissive = 0;
    return o;
  }

  /** Draw a sprite with the shared options, sorted by its feet unless `sortY` says otherwise. */
  private draw(s: Stage, id: string, x: number, y: number, o: Opts, sortY: number = y): void {
    o.sortY = sortY;
    s.sprite(id, x, y, o as SpriteOpts);
  }

  /**
   * A greeting answered: two hearts rise side by side above the keeper's head, each with a
   * small gold spark outside it. `(x, y)` is the clear air over the head.
   */
  private greetMarks(s: Stage, x: number, y: number, u: number): void {
    for (let i = 0; i < 2; i++) {
      const ph = Math.min(1, u * 1.15 - i * 0.18);
      if (ph <= 0) continue;
      const side = i === 0 ? -GREET_GAP : GREET_GAP;
      const hx = x + side + Math.sin(ph * 5 + i * 2) * 6;
      const hy = y - ph * 60;
      const fade = ph < 0.7 ? 1 : 1 - (ph - 0.7) / 0.3;
      const o = this.so();
      o.alpha = fade;
      o.scale = 2.4 + Math.min(1, ph * 4) * 0.6;
      s.fx.sprite('fx.heart', hx, hy, o as SpriteOpts);
      const k = this.so();
      k.alpha = fade * 0.9;
      k.scale = 1.5;
      s.fx.sprite('fx.spark', hx + side * 0.75, hy - 30, k as SpriteOpts);
    }
  }

  render(frame: Frame, camera: Camera): void {
    const art = this.ctx.art;
    if (!art) return;
    const s = art.stage;
    const state = this.state;
    const calm = this.ctx.settings.reducedMotion;
    camera.zoom = ZOOM;
    camera.x = this.camX - camera.screen.width / 2;
    camera.y = this.camY - camera.screen.height / 2;
    const sky = skyAt(dayFraction(state), this.sky);
    s.begin(camera, AMBIENT[sky.from], AMBIENT[sky.to], sky.u);
    s.field('gold', HORIZON);
    const t = s.time;
    const dark = sky.dark;

    this.drawGround(s, t);
    this.drawWorld(s, dark, t, calm);

    // Lights: the hearthstone's circle is the rule, drawn as it is.
    if (this.lit) {
      const r = this.space.radius(state);
      s.light(0, -30, r * 1.05, 'warm', 0.55 + dark * 0.5);
      s.light(0, -60, 260, 'warm', 0.3 + dark * 0.35);
      if (!calm) effects.embers(s, 0, -110, t, 5);
    }
    s.light(this.hero.x, this.hero.y - 70, 250 + dark * 80, 'warm', 0.5 + dark * 0.45);
    if (this.hasDynamo && state.lampsLit) {
      for (let i = 0; i < LAMPS.length; i++) {
        const p = LAMPS[i]!;
        s.light(p.x, p.y - 150, 420, 'warm', 0.5 + dark * 0.4);
      }
    }
    const f = this.foe;
    if (f.on && f.broken < 0) s.light(f.x, f.y - 60, 300, 'cold', 0.9);
    this.fx.draw(s, this.hero.x, this.hero.y - 58);

    // Unlit marks.
    if (this.sparkT >= 0) effects.strikeSparks(s, this.sparkAt.x, this.sparkAt.y, this.sparkT);
    if (this.flashT >= 0) effects.lightReturned(s, this.flashAt.x, this.flashAt.y, this.flashT);
    if (this.motesT >= 0) {
      effects.motesTo(s, this.motesAt.x, this.motesAt.y, 0, -90, this.motesT, 7);
    }
    if (this.pickT >= 0) {
      effects.motesTo(
        s,
        this.pickAt.x,
        this.pickAt.y,
        this.hero.x,
        this.hero.y - 70,
        this.pickT,
        4,
      );
    }
    if (dark > 0.3 && !calm) {
      effects.fireflies(s, t, 10, s.viewX, s.viewY + s.viewH * 0.25, s.viewW, s.viewH * 0.7);
    }
    s.end(frame);
  }

  private drawGround(s: Stage, t: number): void {
    const g = s.ground;
    const state = this.state;
    // The road south, worn pale.
    for (let y = 150; y <= SIGN.y + 420; y += 70) {
      g.dab(Math.sin(y * 0.011) * 26, y, 74, 30, PATH, 0.3, 0.7);
    }
    if (this.lit) {
      // The edge of the light is the rule, drawn where the rule is; with a building in hand
      // (or a level just come) the lit cells and the next level's ring show too.
      const space = this.space;
      const build = this.placing !== null || this.picking;
      const screen = this.ctx.camera.screen;
      space.drawEdge(g, state, t, this.ctx.settings.reducedMotion);
      if (space.ringShown(build)) {
        space.drawCells(
          g,
          state,
          this.camX,
          this.camY,
          screen.width / 2 / ZOOM,
          screen.height / 2 / ZOOM,
        );
      }
      space.drawNext(g, state, build, t, this.camX, this.camY, ZOOM, screen.width, screen.height);
    } else {
      // A cold stone, waiting: gold says it is the thing to walk to.
      g.pathMarker(0, 60, 110);
    }

    // The trail to what the objective asks for.
    if (this.hasGoalAt && !this.placing) {
      const dx = this.goalAt.x - this.hero.x;
      const dy = this.goalAt.y - this.hero.y;
      const d = Math.hypot(dx, dy);
      if (d > 260) {
        const n = Math.min(7, Math.floor((d - 150) / 130));
        for (let i = 1; i <= n; i++) {
          const u = (i * 130) / d;
          g.pathMarker(this.hero.x + dx * u, this.hero.y + dy * u, 16);
        }
      }
      if (this.goal?.step !== 'strikeHollow' && !this.nightGoal) {
        g.pathMarker(this.goalAt.x, this.goalAt.y + 34, 64);
      }
    }

    // The nearest usable thing wears a gold ring.
    const near = this.near;
    if (near && this.lit && !(near.kind === 'sign' && this.step !== null)) {
      const node = near.kind === 'node';
      const rx = node ? GATHER_RING.rx : Math.max(70, near.hw + 46);
      const ry = node ? GATHER_RING.ry : Math.max(30, near.hh * 0.5 + 24);
      // A pick, a lighting or a helping hand: the ring fills as the work goes.
      holdRing(g, near.x, near.y + near.hh + 6, rx, ry, this.ringU);
    }

    // A carried plan or building: its footprint on the ground. Gold where it is free and lit,
    // grey where it is free in the dark (with an arrow to a lit place), dark brown where not.
    if (this.placing) {
      const kind = this.placing;
      const look = !this.fits ? 'no' : this.cold ? 'dark' : 'lit';
      this.space.drawGhost(g, state, kind, this.cell.x, this.cell.y, look);
      if (this.cold && this.hasThere) {
        this.space.drawThere(
          g,
          s.fx,
          kind,
          this.cell.x,
          this.cell.y,
          this.there.x,
          this.there.y,
          t,
        );
      }
      // Where a carried building came from, and still stands until it is set down.
      const from = this.movingUid >= 0 ? buildingOf(state, this.movingUid) : undefined;
      if (from) this.space.drawLift(g, from.kind, from.x, from.y, t, true);
    } else if (this.picking && this.pickUid >= 0) {
      const b = buildingOf(state, this.pickUid);
      if (b) this.space.drawLift(g, b.kind, b.x, b.y, t, false);
    }

    // What is in the way of it wears dull ink too: the thing the hint names.
    const bl = this.placing ? this.blocker : null;
    if (bl) {
      const w = bl.w * CELL;
      const h = bl.h * CELL;
      g.ring(bl.x * CELL + w / 2, bl.y * CELL + h / 2, w * 0.5, h * 0.44, INK, 5, 16, 10, 0, 0.8);
    }

    this.kit.ground(s);

    // Plans going up show their footprint too.
    const buildings = state.buildings;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i]!;
      if (b.built) continue;
      const def = BUILDING_DEFS[b.kind];
      const w = def.w * CELL;
      const h = def.h * CELL;
      g.ring(
        b.x * CELL + w / 2,
        b.y * CELL + h / 2,
        w * 0.56,
        h * 0.5,
        GOLD,
        4,
        14,
        12,
        t * 6,
        0.7,
      );
    }
  }

  private drawWorld(s: Stage, dark: number, t: number, calm: boolean): void {
    const state = this.state;
    const hero = this.hero;

    const trees = this.trees;
    for (let i = 0; i < trees.length; i++) {
      const tree = trees[i]!;
      const o = this.so();
      o.scale = tree.scale;
      o.flip = tree.flip;
      this.draw(s, tree.id, tree.x, tree.y, o);
    }

    // The hearthstone.
    {
      const o = this.so();
      o.pose = this.lit ? 'idle' : 'cold';
      o.scale = 0.9;
      o.emissive = this.lit ? 0.16 + dark * 0.3 : 0;
      this.draw(s, 'hearth', 0, 40, o);
    }
    {
      const o = this.so();
      o.scale = 1.25;
      this.draw(s, 'roadSign', SIGN.x, SIGN.y, o);
    }

    const nodes = state.nodes;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]!;
      const o = this.so();
      const id = NODE_SPRITE[n.res] ?? 'berryBush';
      if (n.amount < 1) {
        if (id === 'berryBush') o.pose = 'picked';
        else o.alpha = 0.45;
      }
      o.scale = 0.95;
      this.draw(s, id, nodeX(n), nodeY(n) + 26, o);
    }

    const buildings = state.buildings;
    for (let j = 0; j < buildings.length; j++) {
      const b = buildings[j]!;
      const def = BUILDING_DEFS[b.kind];
      const x = (b.x + def.w / 2) * CELL;
      const y = (b.y + def.h) * CELL - 24;
      const scale = BUILDING_SCALE[b.kind] ?? 0.7;
      const lifted = b.uid === this.movingUid && this.placing !== null;
      if (!b.built) {
        const u = Math.max(0, Math.min(1, b.progress / Math.max(1, effortOf(b))));
        const o = this.so();
        o.pose = 'plan';
        o.scale = scale;
        o.alpha = lifted ? 0.4 : 0.9;
        this.draw(s, b.kind, x, y, o);
        if (u > 0.02) {
          const r = this.so();
          r.scale = scale;
          r.reveal = u;
          this.draw(s, b.kind, x, y, r, y + 1);
        }
        continue;
      }
      const o = this.so();
      o.scale = scale;
      let busy = false;
      for (let i = 0; i < state.keepers.length; i++) {
        const k = state.keepers[i]!;
        if (k.site === b.uid && k.activity === 'work' && !this.bodies[i]?.moving) busy = true;
      }
      if (busy) o.pose = 'work';
      // The one garden bed looks like its level: fuller at 2, poles and a fourth row at 3.
      if (b.kind === 'gardenBed') o.pose = bedPose(busy, b.level);
      if (lifted) {
        o.alpha = 0.4;
        o.grey = 0.7;
      }
      const cold = !lifted && isCold(b);
      // A Hollow left it cold: frost on it until it has made (and lost) what the cold costs.
      if (cold) o.grey = 0.45;
      this.draw(s, b.kind, x, y, o);
      if (cold) {
        s.fx.rim(b.kind, x, y, o as SpriteOpts);
        s.light(x, y - 50, 150, 'cold', 0.5);
      }
      // Plenty: the pile beside it is full, and its keeper rests there.
      if (!lifted && (b.kind === 'sawmill' || b.kind === 'still')) {
        let resting = false;
        for (let i = 0; i < state.keepers.length; i++) {
          if (restingAt(state, state.keepers[i]!) === b) resting = true;
        }
        if (resting) {
          const res = plentyOf(b);
          const px = (b.x + def.w) * CELL + 4;
          const py = (b.y + def.h) * CELL - 30;
          for (let n = 0; n < 3; n++) {
            const pile = this.so();
            pile.scale = LOAD_SCALE[res] * 1.25;
            pile.flip = n === 1;
            this.draw(s, LOAD_SPRITE[res], px + (n - 1) * 15, py - (n === 1 ? 16 : 0), pile, py);
          }
        }
      }
      if (dark > 0.35 && (b.kind === 'nest' || b.kind === 'forge' || b.kind === 'storeShelf')) {
        s.light(x, y - 60, 170, 'warm', 0.35 * dark);
      }
    }

    if (this.hasDynamo) {
      for (let i = 0; i < LAMPS.length; i++) {
        const p = LAMPS[i]!;
        const o = this.so();
        o.pose = state.lampsLit ? 'idle' : 'unlit';
        o.scale = 0.8;
        o.emissive = state.lampsLit ? 0.8 : 0;
        this.draw(s, 'lamp', p.x, p.y, o);
      }
    }

    for (let i = 0; i < state.keepers.length; i++) {
      const k = state.keepers[i]!;
      const body = this.bodies[i];
      if (!body) continue;
      const o = this.so();
      o.pose = body.moving ? 'walk' : keeperPose(k);
      o.flip = body.flip;
      o.phase = i * 0.37;
      const greeted = i === this.greetI && this.greetT >= 0;
      if (greeted && !this.ctx.settings.reducedMotion) {
        o.hop = Math.sin(Math.min(1, this.greetT * 1.6) * Math.PI) * 30;
      }
      this.draw(s, k.id, body.x, body.y, o);
      if (body.load) {
        const load = this.so();
        load.scale = LOAD_SCALE[body.load];
        load.flip = body.flip;
        this.draw(
          s,
          LOAD_SPRITE[body.load],
          body.x + (body.flip ? -30 : 30),
          body.y - 34,
          load,
          body.y + 1,
        );
      }
      if (greeted) this.greetMarks(s, body.x, body.y - GREET_LIFT - (o.hop ?? 0), this.greetT);
      if (!body.moving && k.activity === 'sleep')
        effects.zz(s, body.x + 30, body.y - 90, t, i * 0.3);
    }

    // The store's workbench, with the piece being made lying on it.
    const wb = this.gear.workbench();
    if (wb.on) {
      const o = this.so();
      o.scale = WORKBENCH_SCALE;
      const piece = this.gear.onWorkbench();
      if (piece) o.pose = piece;
      this.draw(s, 'workbench', wb.x, wb.y, o);
    }

    // The Hollow.
    const f = this.foe;
    if (f.on) {
      const o = this.so();
      o.flip = hero.x < f.x;
      if (f.broken >= 0) {
        o.pose = 'broken';
        o.alpha = Math.max(0, 1 - f.broken / 1.1);
        this.draw(s, 'stalker', f.x, f.y, o);
      } else {
        const night = nightOf(this.practice);
        if (night) this.kit.hollow(s, night, 'cold', calm);
        else this.draw(s, 'stalker', f.x, f.y, o);
      }
    }

    // The practice figure: straw, warm, and back on its feet a moment after it falls.
    const p = this.practice;
    if (p.figureOn) {
      const fig = figureOf(p);
      if (fig) {
        this.kit.hollow(s, fig, 'straw', calm);
        this.drawTryMark(s, fig.x - OFF, fig.y - OFF, FIGURE_TALL * (fig.scale || 1), calm);
      } else this.kit.fallen(s, p.figureX, p.figureY, 1 - p.standT / STAND_SECONDS);
    }

    // The traveller: the road's own picture, strike, sidestep, blessings and all.
    this.kit.hero(
      s,
      calm,
      this.holdT > 0 || (this.gather.holdProgress > 0 && !this.walking) ? 'kneel' : null,
      this.flip,
    );

    // A carried plan, held out in front.
    if (this.placing) {
      const def = BUILDING_DEFS[this.placing];
      const o = this.so();
      // A plan is a plan; a standing building is carried as itself.
      const whole = this.movingUid >= 0 && buildingOf(this.state, this.movingUid)?.built === true;
      o.pose = whole ? 'idle' : 'plan';
      if (whole && this.placing === 'gardenBed') {
        o.pose = bedPose(false, buildingOf(this.state, this.movingUid)?.level ?? 1);
      }
      o.scale = BUILDING_SCALE[this.placing] ?? 0.7;
      o.alpha = this.fits ? (whole ? 0.8 : 0.95) : 0.55;
      o.grey = !this.fits ? 1 : this.cold ? 0.6 : 0;
      this.draw(
        s,
        this.placing,
        (this.cell.x + def.w / 2) * CELL,
        (this.cell.y + def.h) * CELL - 24,
        o,
      );
    }
  }
}

interface CellRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The garden bed's pose for its level (a constant string: nothing is made each frame). */
function bedPose(busy: boolean, level: number): string {
  const poses = busy ? BED_POSE.work : BED_POSE.idle;
  return poses[Math.max(1, Math.min(level, poses.length - 1))] ?? 'idle';
}

/** How big each building is drawn so it stands on its footprint. */
const BUILDING_SCALE: Partial<Record<BuildingId, number>> = {
  nest: 1.1,
  storeShelf: 1.15,
  gardenBed: 1.15,
  sawmill: 1.35,
  still: 1.15,
  quarry: 1.35,
  forge: 1.35,
  dynamo: 1.15,
  mendingBench: 1.15,
  trough: 1,
};

export type { KeeperId, ResourceId };

export function createScene(ctx: GameCtx, params: SceneParams['hearth']): GameScene {
  return new HearthScene(ctx, params);
}
