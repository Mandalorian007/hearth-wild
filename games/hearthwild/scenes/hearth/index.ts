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
import type { SpriteOpts, Stage } from '../../art';
import { TRAVELLER } from '../../content/blessings';
import { BUILDING_DEFS } from '../../content/buildings';
import { HOLLOW_DEFS } from '../../content/enemies';
import { HEARTH, RANK_AT } from '../../content/hearth';
import { line } from '../../content/lines';
import {
  BLESSING_NAMES,
  BUILDING_NAMES,
  goodsList,
  hearthLine,
  KEEPER_NAMES,
  RESOURCE_NAMES,
} from '../../content/lines/hearth';
import { regionInline } from '../../content/lines/ui';
import type { GameCtx, GameScene } from '../../game/ctx';
import type { SceneParams } from '../../game/flow';
import {
  addKeeper,
  addLight,
  buildingOf,
  canPlace,
  createHearth,
  dayFraction,
  drainEvents,
  effortOf,
  fillPack,
  gatherByHand,
  type HearthEvent,
  type HearthState,
  haulByHand,
  helpBuild,
  ledgerRows,
  packCapacity,
  placePlan,
  planCost,
  restUntilMorning,
  stepHearth,
  stockChips,
  underWork,
  warmRadius,
  warmthProgress,
} from '../../rules/hearth';
import { nextDestination } from '../../rules/progress';
import type { BuildingId, KeeperId, ResourceId } from '../../rules/types';
import { berriesWanted, type Goal, nextGoal, sameGoal, type TutorialStep } from './guide';
import { HearthHud, type KeeperChip, type KeyOf, type PromptTone } from './hud';
import { HomePanels, type PanelName } from './panels';
import { ensureHearthStyles } from './styles';
import {
  CELL,
  clockPhase,
  collectSpots,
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
  resolveWalk,
  SIGN,
  type Sky,
  type Spot,
  skyAt,
  type Vec,
} from './world';

const ZOOM = 0.8;
/** The treeline's horizon, above the meadow's top edge. */
const HORIZON = MEADOW.y0 - 150;
const GOLD = '#ffd983';
const INK = '#3a2e3f';
const PATH = '#e8cf9c';
const LIGHT_HOLD = 1.2;
const KEEPER_SPEED = 170;
const NOTE_SECONDS = 9;
const SAVE_EVERY = 10;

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
/** Where the first Hollow may stand: the edge of the hearthstone's light. */
const EDGES: readonly Vec[] = [
  { x: -470, y: 420 },
  { x: 470, y: 420 },
  { x: 480, y: -400 },
  { x: -480, y: -400 },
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
}

/** A Hollow at the edge of the light: the first one, or tonight's. */
interface Foe {
  on: boolean;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  hp: number;
  hurt: number;
  /** Seconds since it broke, or -1. */
  broken: number;
  /** The first Hollow (it ends the first visit). */
  first: boolean;
}

type Opts = { -readonly [K in keyof SpriteOpts]: SpriteOpts[K] | undefined };

/**
 * The art module's drawing helpers. Loaded on its own chunk (as `main.ts` loads it), so the
 * scene names its types only and asks for the module once the page is up.
 */
type ArtModule = typeof import('../../art');
let artModule: ArtModule | null = null;
let artAsked = false;
function askForArt(): void {
  if (artAsked) return;
  artAsked = true;
  void import('../../art').then((m) => {
    artModule = m;
  });
}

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
  private swing = -1;
  private swingT = 0;
  private swingHit = false;
  /** World px still to step toward a soft-aimed Hollow before the swing lands. */
  private lunge = 0;
  private lungeFrom = 1;
  private lastSwing = -1;
  private comboT = 0;
  private strikeBuffer = 0;
  private strikeBlock = 0;
  private gatherT = 0;
  private gatherNode = -1;
  private holdT = 0;
  private holdArmed = true;
  private knockT = 0;
  private readonly move: [number, number] = [0, 0];

  // The first visit.
  private step: TutorialStep | null;
  private lit: boolean;
  private berriesNeed = 0;
  private duskFrom = 0;
  private duskT = -1;

  // What is going on around.
  private readonly foe: Foe = {
    on: false,
    x: 0,
    y: 0,
    homeX: 0,
    homeY: 0,
    hp: 0,
    hurt: 0,
    broken: -1,
    first: false,
  };
  private foeDay = -1;
  private readonly bodies: KeeperBody[] = [];
  private readonly spots: Spot[] = [];
  private spotN = 0;
  private near: Spot | null = null;
  private placing: BuildingId | null = null;
  private readonly cell: Vec = { x: 0, y: 0 };
  private fits = false;
  private goal: Goal | null = null;
  private readonly goalAt: Vec = { x: 0, y: 0 };
  private hasGoalAt = false;
  private objective = '';
  private ledgerSeen = false;
  private noteT = 0;
  private builtNoted = false;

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
  private dropInput: (() => void) | null = null;
  private readonly view = {
    placing: null as BuildingId | null,
    atHearthstone: false,
    ledgerSeen: false,
    roadAhead: false,
  };

  // Housekeeping.
  private readonly events: HearthEvent[] = [];
  private readonly sky: Sky = { from: 'day', to: 'day', u: 0, dark: 0 };
  private readonly scratch: Vec = { x: 0, y: 0 };
  private readonly o: Opts = {};
  private readonly keeperRows: KeeperChip[] = [];
  private camX = 0;
  private camY = 0;
  private hudT = 0;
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
    this.lit = !params.tutorial;
    this.state = this.load();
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
  }

  enter(): void {
    const ctx = this.ctx;
    ensureHearthStyles(document);
    askForArt();
    this.bindPad();
    this.hud = new HearthHud(ctx, {
      plans: () => this.togglePlans(),
      ledger: () => this.panels.ledger(),
      keeper: (id) => this.panels.keeper(id),
      pressed: () => {
        this.strikeBlock = 0.3;
      },
    });
    this.panels = new HomePanels(ctx, {
      state: () => this.state,
      changed: () => this.changed(),
      startPlacing: (kind) => this.startPlacing(kind),
      rest: () => this.rest(),
      tutorial: () => this.step !== null,
      opened: (name) => this.panelOpened(name),
      closed: () => {
        this.modalCool = 0.25;
        this.holdArmed = false;
        this.refreshHud();
      },
      doing: (keeper, said) => this.doingNow(keeper, said),
    });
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
    this.hud.setHome(this.lit);
    if (this.lit) ctx.sound?.ambience('hearthCrackle');
    this.refreshHud();
  }

  exit(): void {
    this.save();
    this.hush();
    this.dropInput?.();
    this.dropInput = null;
    this.panels.close();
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
    this.hush();
    this.dropInput?.();
    this.dropInput = null;
    this.save();
    this.hud.root.hidden = true;
  }

  resume(): void {
    this.covered = false;
    this.bindPad();
    this.hud.root.hidden = false;
    // The shell may have changed the hearth while it was covered.
    const saved = this.ctx.flow.hearthState();
    if (this.step === null && isHearthState(saved)) this.state = structuredClone(saved);
    this.reconciled = false;
    for (const b of this.bodies) b.placed = false;
    this.refreshHud();
  }

  /**
   * At home the pad's top button opens the plans (there is nothing to eat from here), so the
   * whole visit can be played on a pad. The base map gets it back when the scene is left.
   */
  private bindPad(): void {
    if (this.dropInput) return;
    this.dropInput = this.ctx.input.pushContext('hearth', {
      bindings: { build: [{ key: 'KeyB' }, { padButton: 3 }], eat: [{ key: 'KeyQ' }] },
    });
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
      if (addKeeper(this.state, id).ok) any = true;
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

    if (ctx.ui.stack.hasModal) {
      this.walking = false;
      this.holdT = 0;
      this.modalCool = 0.25;
      this.holdArmed = false;
      this.hud.setPrompt('', null, 'plain');
      this.hud.setHint('', null, 'plain');
      this.hud.setHold(0);
      this.follow(dt);
      return;
    }
    if (this.modalCool > 0) this.modalCool -= dt;
    if (this.strikeBlock > 0) this.strikeBlock -= dt;
    if (!ctx.input.held('interact')) this.holdArmed = true;

    // The hearth runs once the first visit is behind it; until then the day stands still.
    this.events.length = 0;
    if (this.step === null) stepHearth(this.state, dt, this.events);
    else drainEvents(this.state, this.events);
    if (this.events.length > 0) this.onEvents();
    if (this.duskT >= 0) this.rollDusk(dt);

    this.moveHero(dt);
    this.updateSwing(dt);
    this.updateFoe(dt);
    this.moveKeepers(dt);

    let dynamo = false;
    const buildings = this.state.buildings;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i]!;
      if (b.kind === 'dynamo' && b.built) dynamo = true;
    }
    this.hasDynamo = dynamo;
    this.spotN = collectSpots(this.state, this.bodies, this.spots);
    this.near = this.placing ? null : nearestSpot(this.spots, this.spotN, this.hero.x, this.hero.y);
    if (this.placing) this.updatePlacing();
    else this.interact(dt);
    if (this.lit && this.modalCool <= 0) {
      if (ctx.input.pressed('build')) this.togglePlans();
      else if (ctx.input.pressed('ledger') && !this.placing) this.panels.ledger();
    }
    if (this.step !== null) this.updateTutorial();

    if (this.noteT > 0) {
      this.noteT -= dt;
      if (this.noteT <= 0) this.hud.setNote('');
    }
    this.hudT -= dt;
    if (this.hudT <= 0) this.refreshHud();
    this.saveT -= dt;
    if (this.saveT <= 0) {
      if (this.dirty || this.step === null) this.save();
      else this.saveT = SAVE_EVERY;
    }
    this.follow(dt);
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
  }

  private moveHero(dt: number): void {
    const input = this.ctx.input;
    const m = input.stick('moveLeft', 'moveRight', 'moveUp', 'moveDown', this.move);
    let mx = m[0];
    let my = m[1];
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    if (this.gatherT > 0) {
      this.walking = false;
      this.gatherT -= dt;
      if (this.gatherT <= 0) this.finishGather();
      return;
    }
    this.walking = len > 0.15;
    if (!this.walking) return;
    const l = Math.hypot(mx, my);
    this.faceX = mx / l;
    this.faceY = my / l;
    if (Math.abs(mx) > 0.1) this.flip = mx < 0;
    const speed = TRAVELLER.speed * (this.swing >= 0 ? TRAVELLER.swingMoveFactor : 1);
    const x0 = this.hero.x;
    const y0 = this.hero.y;
    this.hero.x += mx * speed * dt;
    this.hero.y += my * speed * dt;
    resolveWalk(this.hero, this.state);
    // A Hollow is in the way, not underfoot.
    const f = this.foe;
    if (f.on && f.broken < 0) {
      const dx = this.hero.x - f.x;
      const dy = this.hero.y - f.y;
      const d = Math.hypot(dx, dy);
      const min = HOLLOW_DEFS.stalker.radius + TRAVELLER.radius + 62;
      if (d < min && d > 0.01) {
        this.hero.x = f.x + (dx / d) * min;
        this.hero.y = f.y + (dy / d) * min;
      }
    }
    this.walked += Math.hypot(this.hero.x - x0, this.hero.y - y0);
  }

  private canStrike(): boolean {
    return this.lit && !this.placing && this.gatherT <= 0 && this.holdT <= 0;
  }

  private updateSwing(dt: number): void {
    const input = this.ctx.input;
    if (this.strikeBuffer > 0) this.strikeBuffer -= dt;
    if (input.pressed('strike') && this.strikeBlock <= 0 && this.modalCool <= 0) {
      if (this.canStrike()) this.strikeBuffer = 0.2;
    }
    if (this.swing >= 0) {
      const def = TRAVELLER.swings[this.swing]!;
      this.swingT += dt;
      if (this.lunge > 0 && !this.swingHit) {
        const stepLen = Math.min(this.lunge, (dt / def.hitAt) * this.lungeFrom);
        this.lunge -= stepLen;
        this.hero.x += this.faceX * stepLen;
        this.hero.y += this.faceY * stepLen;
        resolveWalk(this.hero, this.state);
      }
      if (!this.swingHit && this.swingT >= def.hitAt) {
        this.swingHit = true;
        this.landSwing(def.damage);
      }
      if (this.swingT >= def.duration) {
        this.lastSwing = this.swing;
        this.swing = -1;
        this.comboT = TRAVELLER.comboWindow;
      }
      return;
    }
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.lastSwing = -1;
    }
    if (this.strikeBuffer > 0 && this.canStrike()) {
      this.strikeBuffer = 0;
      this.swing = (this.lastSwing + 1) % TRAVELLER.swings.length;
      this.swingT = 0;
      this.swingHit = false;
      this.lunge = 0;
      // Soft aim: turn toward the Hollow when it is close and roughly ahead.
      const f = this.foe;
      if (f.on && f.broken < 0) {
        const dx = f.x - this.hero.x;
        const dy = f.y - this.hero.y;
        const d = Math.hypot(dx, dy);
        if (d > 1 && d < TRAVELLER.softAimRange) {
          this.faceX = dx / d;
          this.faceY = dy / d;
          this.flip = dx < 0;
          // A swing from a little too far steps in, so it lands.
          this.lunge = Math.max(0, d - (TRAVELLER.strikeReach - 10));
          this.lungeFrom = Math.max(1, this.lunge);
        }
      }
      this.ctx.sfx(this.swing === 0 ? 'strike1' : this.swing === 1 ? 'strike2' : 'strike3');
    }
  }

  private landSwing(damage: number): void {
    const f = this.foe;
    if (!f.on || f.broken >= 0) return;
    const dx = f.x - this.hero.x;
    const dy = f.y - this.hero.y;
    const d = Math.hypot(dx, dy);
    if (d > TRAVELLER.strikeReach + HOLLOW_DEFS.stalker.radius) return;
    if (d > 1 && (dx * this.faceX + dy * this.faceY) / d < Math.cos(TRAVELLER.strikeHalfArc)) {
      return;
    }
    f.hp -= damage;
    f.hurt = 0.22;
    this.sparkT = 0;
    this.sparkAt.x = f.x;
    this.sparkAt.y = f.y - 70;
    if (d > 1) {
      f.x += (dx / d) * 26;
      f.y += (dy / d) * 26;
    }
    this.ctx.sfx('hit');
    if (f.hp <= 0) this.breakFoe();
  }

  private breakFoe(): void {
    const f = this.foe;
    f.broken = 0;
    const light = HOLLOW_DEFS.stalker.light[0];
    addLight(this.state, light);
    this.ctx.sfx('broken');
    this.ctx.sfx('lightReturned');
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
        this.refreshHud();
      }
    }
    if (!f.on) return;
    if (f.hurt > 0) f.hurt -= dt;
    if (f.broken >= 0) {
      f.broken += dt;
      if (f.broken > 1.1) {
        f.on = false;
        this.foeDay = this.state.day;
      }
      return;
    }
    // It will not come into warm light: it drifts back to its place at the edge.
    const k = Math.min(1, dt * 1.6);
    f.x += (f.homeX - f.x) * k;
    f.y += (f.homeY - f.y) * k;
  }

  private spawnFoe(x: number, y: number, first: boolean): void {
    const f = this.foe;
    f.on = true;
    f.x = x;
    f.y = y;
    f.homeX = x;
    f.homeY = y;
    f.hp = HOLLOW_DEFS.stalker.hp;
    f.hurt = 0;
    f.broken = -1;
    f.first = first;
  }

  private moveKeepers(dt: number): void {
    const keepers = this.state.keepers;
    while (this.bodies.length < keepers.length) {
      this.bodies.push({ x: 0, y: 0, flip: false, moving: false, placed: false });
    }
    this.bodies.length = keepers.length;
    for (let i = 0; i < keepers.length; i++) {
      const body = this.bodies[i]!;
      const to = keeperSpot(this.state, keepers[i]!, i, this.scratch);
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
      const dx = to.x - body.x;
      const dy = to.y - body.y;
      const d = Math.hypot(dx, dy);
      const stepLen = KEEPER_SPEED * dt;
      body.moving = d > 4;
      if (!body.moving) continue;
      if (Math.abs(dx) > 2) body.flip = dx < 0;
      if (d <= stepLen) {
        body.x = to.x;
        body.y = to.y;
      } else {
        body.x += (dx / d) * stepLen;
        body.y += (dy / d) * stepLen;
      }
    }
  }

  /** What a keeper is doing as the meadow shows it: one still walking there is on its way. */
  private doingNow(keeper: KeeperId, said: string): string {
    const keepers = this.state.keepers;
    for (let i = 0; i < keepers.length; i++) {
      const k = keepers[i]!;
      if (k.id !== keeper) continue;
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

  private interact(dt: number): void {
    const input = this.ctx.input;
    const s = this.near;
    const hud = this.hud;
    hud.setHint('', null, 'plain');
    const ready = this.modalCool <= 0 && this.gatherT <= 0;
    const pressed = ready && input.pressed('interact');
    const held = ready && this.holdArmed && input.held('interact');
    let hold = 0;

    const f = this.foe;
    const nearFoe = f.on && f.broken < 0 && Math.hypot(f.x - this.hero.x, f.y - this.hero.y) < 380;
    if (!s) {
      if (this.step === 'carryFlame' && this.walked < 260) {
        this.prompt(line('tutorial.prompt.move'), 'move', 'plain', 'move');
      } else if (nearFoe) {
        this.prompt(line('tutorial.prompt.strike'), 'strike', 'plain', 'strike');
      } else {
        this.prompt('', null, 'plain', '');
      }
      this.holdT = 0;
      hud.setHold(0);
      return;
    }

    const state = this.state;
    switch (s.kind) {
      case 'hearthstone': {
        if (!this.lit) {
          this.prompt(line('tutorial.prompt.lightHearthstone'), 'interact', 'gold', s.kind);
          if (held) {
            this.holdT += dt;
            if (this.holdT >= LIGHT_HOLD) this.lightHearthstone();
          } else {
            this.holdT = 0;
          }
          hold = this.holdT / LIGHT_HOLD;
        } else {
          this.prompt(line('tutorial.prompt.hearthstone'), 'interact', 'gold', s.kind);
          if (pressed) this.panels.hearthstone();
        }
        break;
      }
      case 'store':
        this.prompt(line('tutorial.prompt.store'), 'interact', 'gold', s.kind);
        if (pressed) this.panels.store();
        break;
      case 'node': {
        let node: HearthState['nodes'][number] | undefined;
        for (let i = 0; i < state.nodes.length; i++) {
          if (state.nodes[i]!.id === s.id) node = state.nodes[i];
        }
        if (!node || !this.lit) {
          this.prompt('', null, 'plain', '');
        } else if (node.amount < 1) {
          this.prompt(line('hearthScene.prompt.grows'), null, 'quiet', 'empty');
        } else {
          const text =
            node.res === 'berries'
              ? line('tutorial.prompt.gather')
              : line('hearthScene.prompt.gather', { what: RESOURCE_NAMES[node.res][1] });
          this.prompt(text, 'interact', 'gold', s.kind);
          if (pressed) {
            this.gatherT = TRAVELLER.gather.hold;
            this.gatherNode = node.id;
            this.flip = s.x < this.hero.x;
          }
        }
        break;
      }
      case 'site': {
        const b = buildingOf(state, s.id);
        this.prompt(line('tutorial.prompt.helpBuild'), 'interact', 'gold', s.kind);
        if (b && held) {
          this.holdT += dt;
          this.knockT -= dt;
          if (this.knockT <= 0) {
            this.knockT = 0.42;
            this.ctx.sfx('buildKnock');
            // Each knock shows: a warm spark where the work is.
            this.sparkT = 0;
            this.sparkAt.x = s.x + (this.hero.x < s.x ? -30 : 30);
            this.sparkAt.y = s.y - 50;
          }
          this.flip = s.x < this.hero.x;
          helpBuild(state, s.id, dt);
          this.dirty = true;
        } else {
          this.holdT = 0;
        }
        if (b && underWork(b)) hold = b.progress / Math.max(1, effortOf(b));
        break;
      }
      case 'haul': {
        const b = buildingOf(state, s.id);
        this.prompt(
          line('hearthScene.prompt.haul', { goods: b ? goodsList(b.waiting) : '' }),
          'interact',
          'gold',
          s.kind,
        );
        if (pressed) {
          const r = haulByHand(state, s.id);
          if (r.ok) {
            this.ctx.sfx('haulDrop');
            this.say(line('hearthScene.toast.stored', { goods: goodsList(r.goods) }));
            this.pickT = 0;
            this.pickAt.x = s.x;
            this.pickAt.y = s.y - 40;
            this.changed();
          }
        }
        break;
      }
      case 'bench':
        this.prompt(line('hearthScene.prompt.bench'), 'interact', 'gold', s.kind);
        if (pressed) this.panels.gear();
        break;
      case 'keeper': {
        const k = state.keepers[s.id];
        if (!k) break;
        this.prompt(
          line('hearthScene.prompt.keeper', { keeper: KEEPER_NAMES[k.id] }),
          'interact',
          'gold',
          s.kind,
        );
        if (pressed) this.panels.keeper(k.id);
        break;
      }
      case 'sign': {
        if (this.step !== null) {
          this.prompt(
            line('hearthScene.prompt.signNotYet', { objective: this.objective }),
            null,
            'why',
            'sign-wait',
          );
          if (pressed) this.ctx.sfx('deny');
        } else if (this.ctx.save.get().progress.ending !== null) {
          // The story is told, and the last page can be turned back to choose again.
          this.prompt(
            line('hearthScene.prompt.signTurnBack'),
            'interact',
            'gold',
            'sign-turn-back',
          );
          if (pressed) {
            this.ctx.sfx('confirm');
            this.save();
            this.ctx.flow.turnBackPage();
          }
        } else if (nextDestination(this.ctx.save.get().progress) === null) {
          this.prompt(line('hearthScene.prompt.signDone'), null, 'quiet', 'sign-done');
        } else {
          this.prompt(line('tutorial.prompt.roadSign'), 'interact', 'gold', s.kind);
          if (pressed) {
            this.ctx.sfx('confirm');
            this.save();
            this.ctx.flow.openMap();
          }
        }
        break;
      }
    }
    if (s.kind !== 'hearthstone' && s.kind !== 'site') this.holdT = 0;
    // A Hollow in reach is said even with something else to hand.
    if (nearFoe) hud.setHint(line('tutorial.prompt.strike'), 'strike', 'plain');
    hud.setHold(hold);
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

  private finishGather(): void {
    this.gatherT = 0;
    const r = gatherByHand(this.state, this.gatherNode);
    if (!r.ok) return;
    this.ctx.sfx('gather');
    for (let i = 0; i < this.state.nodes.length; i++) {
      const n = this.state.nodes[i]!;
      if (n.id !== this.gatherNode) continue;
      this.pickT = 0;
      this.pickAt.x = nodeX(n);
      this.pickAt.y = nodeY(n) - 20;
    }
    const goods = `${r.n} ${RESOURCE_NAMES[r.res][r.n === 1 ? 0 : 1]}`;
    if (this.step !== null && r.res === 'berries') {
      // On the first visit the berries are for the road: straight into the pack.
      fillPack(this.state, { berries: packCapacity(this.state), tonics: 0 });
      this.say(line('hearthScene.toast.packed', { goods }), 'info', 2.2);
    } else {
      this.say(line('hearthScene.toast.stored', { goods }), 'info', 2.2);
    }
    this.changed();
  }

  // ── Plans ──────────────────────────────────────────────────────────────────────────────

  private togglePlans(): void {
    if (this.placing) {
      this.placing = null;
      this.ctx.sfx('chip');
      this.hud.setHint('', null, 'plain');
      this.refreshHud();
      return;
    }
    this.panels.plans();
  }

  private startPlacing(kind: BuildingId): void {
    this.placing = kind;
    this.fits = false;
    this.refreshHud();
  }

  private updatePlacing(): void {
    const kind = this.placing;
    if (!kind) return;
    const input = this.ctx.input;
    const hud = this.hud;
    ghostCell(this.hero.x, this.hero.y, this.faceX, this.faceY, kind, this.cell);
    const r = canPlace(this.state, kind, this.cell.x, this.cell.y);
    this.fits = r.ok;
    hud.setHold(0);
    if (r.ok) {
      hud.setHint(
        r.lit ? line('ui.plans.fits') : line('hearthScene.place.cold'),
        null,
        r.lit ? 'plain' : 'why',
      );
      this.prompt(line('tutorial.prompt.placePlan'), 'confirm', 'gold', 'place');
    } else {
      hud.setHint(hearthLine(r.reason, r.params), null, 'why');
      this.prompt(line('hearthScene.prompt.putAway'), 'build', 'plain', 'put-away');
    }
    if (this.modalCool > 0) return;
    if (input.pressed('cancel') && !input.pressed('pause')) {
      this.togglePlans();
      return;
    }
    if (!input.pressed('confirm')) return;
    if (!r.ok) {
      this.ctx.sfx('deny');
      return;
    }
    const free = Object.keys(planCost(this.state, kind)).length === 0;
    const placed = placePlan(this.state, kind, this.cell.x, this.cell.y);
    if (!placed.ok) {
      this.ctx.sfx('deny');
      this.say(hearthLine(placed.reason, placed.params), 'warn');
      return;
    }
    this.placing = null;
    this.holdArmed = false;
    this.modalCool = 0.2;
    this.ctx.sfx('buildKnock');
    this.say(
      line(free && kind === 'nest' ? 'hearthScene.place.setFree' : 'hearthScene.place.set', {
        building: BUILDING_NAMES[kind],
      }),
      'success',
    );
    this.sparkT = 0;
    this.sparkAt.x = (this.cell.x + BUILDING_DEFS[kind].w / 2) * CELL;
    this.sparkAt.y = (this.cell.y + BUILDING_DEFS[kind].h / 2) * CELL;
    hud.setHint('', null, 'plain');
    this.changed();
  }

  // ── Panels, rest, events ───────────────────────────────────────────────────────────────

  private panelOpened(name: PanelName): void {
    if (name === 'ledger' && !this.ledgerSeen) {
      this.ledgerSeen = true;
      if (this.state.keepers.length > 0) this.note('tutorial.note.ledger');
    }
    if (name === 'hearthstone' && this.goal?.step === 'chooseBlessing') {
      this.note('tutorial.note.blessing');
    }
    this.refreshHud();
  }

  private rest(): void {
    const report = restUntilMorning(this.state);
    this.events.length = 0;
    drainEvents(this.state, this.events);
    this.events.length = 0;
    for (const b of this.bodies) b.placed = false;
    this.foe.on = false;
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
          }
          break;
        case 'night':
          this.say(line('hearthScene.toast.night'), 'info', 3.2);
          break;
        case 'lampsLit':
          ctx.sfx('lampsOn');
          break;
        case 'hollow':
          this.say(line('hearthScene.toast.hollowNear'), 'warn', 6);
          break;
        case 'hauled':
          if (e.by !== 'traveller') ctx.sfx('haulDrop', { gain: 0.5 });
          break;
        case 'built':
          ctx.sfx('buildDone');
          this.say(hearthLine('home.built', { building: e.kind }), 'success');
          this.glow(e.uid);
          if (!this.builtNoted && this.state.keepers.length > 0) {
            this.builtNoted = true;
            this.note('tutorial.note.built');
          }
          break;
        case 'upgraded':
          ctx.sfx('buildDone');
          this.say(hearthLine('home.upgraded', { building: e.kind, level: e.level }), 'success');
          this.glow(e.uid);
          break;
        case 'gearFinished':
          ctx.sfx('buildDone');
          this.say(
            hearthLine(`home.gear.${e.gear}${e.level}` as Parameters<typeof hearthLine>[0], {
              keeper: e.keeper,
            }),
            'success',
          );
          break;
        case 'tierRose':
          this.say(hearthLine('new.tier', { blessing: e.blessing, tier: e.tier }), 'success');
          break;
        case 'rankRose':
          ctx.sfx('rankUp');
          this.say(hearthLine('home.rank', { rank: e.rank }), 'success');
          break;
        case 'slotOpened':
          this.note('tutorial.note.slotOpened');
          break;
        case 'planUnlocked':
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
        if (this.state.pack.berries >= this.berriesNeed && this.gatherT <= 0) this.callHollow();
        break;
      default:
        break;
    }
  }

  /** The light draws something: the first Hollow, at the edge, as the day turns gold. */
  private callHollow(): void {
    this.step = 'strikeHollow';
    let best = EDGES[0]!;
    let bestD = Number.POSITIVE_INFINITY;
    for (const p of EDGES) {
      const d = Math.hypot(p.x - this.hero.x, p.y - this.hero.y);
      if (d >= 380 && d < bestD) {
        bestD = d;
        best = p;
      }
    }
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

  private note(id: string): void {
    // The line that says why you woke here is not talked over by smaller news.
    if (this.noteHeld && this.noteT > 0) return;
    this.noteHeld = false;
    this.noteT = NOTE_SECONDS;
    this.hud?.setNote(line(id));
    this.pendingNote = this.hud ? '' : id;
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
        return { step: 'pickBerries', have: state.pack.berries, need: this.berriesNeed };
      default:
        this.view.placing = this.placing;
        this.view.atHearthstone = this.panels.open === 'hearthstone';
        this.view.ledgerSeen = this.ledgerSeen;
        this.view.roadAhead = nextDestination(this.ctx.save.get().progress) !== null;
        return nextGoal(state, this.view);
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
        if (this.foe.on) this.pointAt(this.foe.homeX, this.foe.homeY);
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
        want = 'plans';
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
      case 'fillPack': {
        text = line('tutorial.objective.fillPack');
        const store = state.buildings.find((b) => b.kind === 'storeShelf');
        if (store) {
          const def = BUILDING_DEFS.storeShelf;
          this.pointAt((store.x + def.w / 2) * CELL, (store.y + def.h) * CELL);
        }
        break;
      }
      case 'pickForPack': {
        text = line('tutorial.objective.pickBerries');
        const n = nearestNode(state, 'berries', this.hero.x, this.hero.y);
        if (n) this.pointAt(n.x, n.y);
        break;
      }
      case 'openLedger':
        text = line('tutorial.objective.openLedger');
        want = 'ledger';
        break;
      case 'takeRoad': {
        const dest = nextDestination(this.ctx.save.get().progress);
        text = line('tutorial.objective.takeRoad', {
          region: dest ? line(regionInline(dest)) : '',
        });
        this.pointAt(SIGN.x, SIGN.y);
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

  private showGoal(text: string, count: string, want: string, step: string): void {
    const hud = this.hud;
    this.objective = text;
    hud.setObjective(text);
    hud.setCount(count);
    hud.setWant(want);
    const root = hud.root;
    root.dataset.step = step;
    root.dataset.ended = this.ctx.save.get().progress.ending !== null ? 'true' : 'false';
    root.dataset.goal = this.hasGoalAt
      ? `${Math.round(this.goalAt.x)},${Math.round(this.goalAt.y)}`
      : '';
  }

  private refreshHud(): void {
    const hud = this.hud;
    if (!hud) return;
    this.hudT = 0.2;
    const state = this.state;
    if (this.pendingNote) {
      hud.setNote(line(this.pendingNote));
      this.pendingNote = '';
    }
    const fo = this.foe;
    const night = this.step === null && fo.on && !fo.first && fo.broken < 0 && !this.placing;
    const goal = this.currentGoal();
    if (night) {
      // Tonight's Hollow comes before the day's errands: say so, and lead there.
      if (!this.nightGoal) {
        this.nightGoal = true;
        this.goal = null;
        this.pointAt(fo.homeX, fo.homeY);
        this.showGoal(line('hearthScene.objective.nightHollow'), '', '', 'nightHollow');
      }
    } else if (
      this.nightGoal ||
      !sameGoal(this.goal, goal) ||
      goal.step === 'pickBerries' ||
      goal.step === 'gatherFor'
    ) {
      this.nightGoal = false;
      this.goal = goal;
      this.applyGoal(goal);
    } else if (goal.step === 'pickForPack') {
      this.applyGoal(goal);
    }
    const f = dayFraction(state);
    const phase = clockPhase(f);
    hud.setClock(state.day, phase, f);
    hud.setStock(stockChips(state));
    const w = warmthProgress(state);
    hud.setRank(state.rank, w.warmth, RANK_AT[state.rank - 1] ?? 0, w.next, state.light);
    hud.setPack(state.pack.berries + state.pack.tonics, packCapacity(state));
    const rows = ledgerRows(state);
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
      chip.care = r.fix !== null;
    }
    chips.length = rows.length;
    hud.setKeepers(this.keeperRows);
    const root = hud.root;
    root.dataset.hero = `${Math.round(this.hero.x)},${Math.round(this.hero.y)}`;
    root.dataset.phase = phase;
    root.dataset.placing = this.placing ?? '';
    root.dataset.fits = this.placing && this.fits ? '1' : '';
    root.dataset.lit = this.lit ? '1' : '';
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
    const y1 = SIGN.y + 330 - vh / 2;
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
    o.tint = undefined;
    o.hop = 0;
    o.frame = undefined;
    o.progress = undefined;
    o.phase = 0;
    o.flash = 0;
    o.grey = 0;
    o.reveal = 1;
    o.emissive = 0;
    o.sortY = undefined;
    return o;
  }

  render(frame: Frame, camera: Camera): void {
    const art = this.ctx.art;
    const mod = artModule;
    if (!art || !mod) return;
    const { AMBIENT, effects } = mod;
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
    this.drawWorld(s, dark, t, effects);

    // Lights: the hearthstone's circle is the rule, drawn as it is.
    if (this.lit) {
      const r = warmRadius(state);
      s.light(0, -30, r * 1.05, 'warm', 0.55 + dark * 0.5);
      s.light(0, -60, 260, 'warm', 0.7 + dark * 0.3);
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
      const r = warmRadius(state);
      g.dab(0, 0, r, r, GOLD, 0.07, 0.25);
      g.ring(0, 0, r, r, GOLD, 5, 26, 22, t * 9, 0.55);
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
      const rx = Math.max(70, near.hw + 46);
      const ry = Math.max(30, near.hh * 0.5 + 24);
      g.ring(near.x, near.y + near.hh + 6, rx, ry, GOLD, 6, 0, 0, 0, 0.95);
    }

    // A carried plan: its footprint on the ground, gold where it fits, dull ink where not.
    if (this.placing) {
      const def = BUILDING_DEFS[this.placing];
      const x0 = this.cell.x * CELL;
      const y0 = this.cell.y * CELL;
      const w = def.w * CELL;
      const h = def.h * CELL;
      const hex = this.fits ? GOLD : INK;
      const a = this.fits ? 0.95 : 0.6;
      g.dab(x0 + w / 2, y0 + h / 2, w * 0.56, h * 0.56, hex, this.fits ? 0.22 : 0.16, 0.2);
      g.dab(x0 + w / 2, y0, w * 0.52, 5, hex, a);
      g.dab(x0 + w / 2, y0 + h, w * 0.52, 5, hex, a);
      g.dab(x0, y0 + h / 2, 5, h * 0.52, hex, a);
      g.dab(x0 + w, y0 + h / 2, 5, h * 0.52, hex, a);
    }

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

  private drawWorld(s: Stage, dark: number, t: number, effects: ArtModule['effects']): void {
    const state = this.state;
    const hero = this.hero;

    const trees = this.trees;
    for (let i = 0; i < trees.length; i++) {
      const tree = trees[i]!;
      const o = this.so();
      o.scale = tree.scale;
      o.flip = tree.flip;
      s.sprite(tree.id, tree.x, tree.y, o as SpriteOpts);
    }

    // The hearthstone.
    {
      const o = this.so();
      o.pose = this.lit ? 'idle' : 'cold';
      o.scale = 0.9;
      o.emissive = this.lit ? 0.5 + dark * 0.5 : 0;
      s.sprite('hearth', 0, 40, o as SpriteOpts);
    }
    {
      const o = this.so();
      o.scale = 1.25;
      s.sprite('roadSign', SIGN.x, SIGN.y, o as SpriteOpts);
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
      s.sprite(id, nodeX(n), nodeY(n) + 26, o as SpriteOpts);
    }

    const buildings = state.buildings;
    for (let j = 0; j < buildings.length; j++) {
      const b = buildings[j]!;
      const def = BUILDING_DEFS[b.kind];
      const x = (b.x + def.w / 2) * CELL;
      const y = (b.y + def.h) * CELL - 24;
      const scale = BUILDING_SCALE[b.kind] ?? 0.7;
      if (!b.built) {
        const u = Math.max(0, Math.min(1, b.progress / Math.max(1, effortOf(b))));
        const o = this.so();
        o.pose = 'plan';
        o.scale = scale;
        o.alpha = 0.9;
        s.sprite(b.kind, x, y, o as SpriteOpts);
        if (u > 0.02) {
          const r = this.so();
          r.scale = scale;
          r.reveal = u;
          r.sortY = y + 1;
          s.sprite(b.kind, x, y, r as SpriteOpts);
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
      s.sprite(b.kind, x, y, o as SpriteOpts);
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
        s.sprite('lamp', p.x, p.y, o as SpriteOpts);
      }
    }

    for (let i = 0; i < state.keepers.length; i++) {
      const k = state.keepers[i]!;
      const body = this.bodies[i];
      if (!body) continue;
      const o = this.so();
      o.pose = body.moving ? (k.haul ? 'carry' : 'walk') : keeperPose(k);
      o.flip = body.flip;
      o.phase = i * 0.37;
      s.sprite(k.id, body.x, body.y, o as SpriteOpts);
      if (!body.moving && k.activity === 'sleep')
        effects.zz(s, body.x + 30, body.y - 90, t, i * 0.3);
    }

    // The Hollow.
    const f = this.foe;
    if (f.on) {
      const o = this.so();
      o.flip = hero.x < f.x;
      if (f.broken >= 0) {
        o.pose = 'broken';
        o.alpha = Math.max(0, 1 - f.broken / 1.1);
      } else if (f.hurt > 0) {
        o.pose = 'hurt';
        o.flash = Math.min(1, f.hurt / 0.22);
      }
      s.sprite('stalker', f.x, f.y, o as SpriteOpts);
    }

    // The traveller.
    {
      const o = this.so();
      o.flip = this.flip;
      if (this.swing >= 0) {
        o.pose = this.swing === 0 ? 'strike1' : this.swing === 1 ? 'strike2' : 'strike3';
        o.progress = this.swingT / TRAVELLER.swings[this.swing]!.duration;
      } else if (this.gatherT > 0 || this.holdT > 0) {
        o.pose = 'kneel';
      } else if (this.walking) {
        o.pose = 'walk';
      }
      s.sprite('hero', hero.x, hero.y, o as SpriteOpts);
    }

    // A carried plan, held out in front.
    if (this.placing) {
      const def = BUILDING_DEFS[this.placing];
      const o = this.so();
      o.pose = 'plan';
      o.scale = BUILDING_SCALE[this.placing] ?? 0.7;
      o.alpha = this.fits ? 0.95 : 0.55;
      o.grey = this.fits ? 0 : 1;
      s.sprite(
        this.placing,
        (this.cell.x + def.w / 2) * CELL,
        (this.cell.y + def.h) * CELL - 24,
        o as SpriteOpts,
      );
    }
  }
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
