/**
 * The expedition: one stage of the blight, played. The rules (`rules/combat`) own every number
 * and every outcome; this scene feeds them the player's hands, draws what they say, and answers
 * each thing that happens with something seen and something heard.
 *
 * Dev only: `?bot=1` (or `?bot=careless`) lets the rules bot hold the controls (same input path), `?seed=` fixes the
 * stage's seed. Both read nothing in a production build.
 */
import type { Camera } from '@thunderclap-engine/engine/render';
import { AMBIENT, PALETTE, PICTURE_BOOK_POST } from '../../art';
import { regionMood } from '../../audio';
import { BEFRIEND_RULES } from '../../content/befriend';
import { BLESSING_META, TRAVELLER } from '../../content/blessings';
import { GATHER } from '../../content/gather';
import { AWAY_DAYS } from '../../content/hearth';
import { line } from '../../content/lines';
import { RESOURCE_NAMES } from '../../content/lines/hearth';
import { regionName } from '../../content/lines/ui';
import { STAGES } from '../../content/regions';
import { WARDEN_DEFS, WARDEN_RULES } from '../../content/wardens';
import type { Action } from '../../game/actions';
import type { GameCtx, GameScene } from '../../game/ctx';
import type { SceneParams } from '../../game/flow';
import {
  BOT_PROFILES,
  type Bot,
  botInput,
  type CombatEvent,
  type CombatInput,
  type CombatState,
  companionMood,
  createBot,
  createCombat,
  gladeSeat,
  type Hollow,
  MAX_STEP,
  openMended,
  pointInShape,
  settleGlade,
  standOff,
  stepCombat,
  walkGlade,
  wardenGuard,
} from '../../rules/combat';
import { hasNav, NAV_CELL, walkDistance, wayToward } from '../../rules/combat/nav';
import { clearLine } from '../../rules/combat/walls';
import {
  type BlessingId,
  KEEPER_OF_BLESSING,
  KEEPER_OF_REGION,
  type RegionId,
  type ResourceId,
} from '../../rules/types';
import { Befriending, type GladeHost } from '../befriend/befriending';
import { drawnTall, StageDraw, spriteOf, type View } from './draw';
import { FX, FxPool } from './fx';
import {
  createGlade,
  createMendedGlade,
  type GladeClock,
  gladeFall,
  ringDrawn,
  stepGlade,
  steppedOut,
} from './glade-phase';
import { Hud, keyText } from './hud';
import {
  answerLesson,
  answersMove,
  blessingPressNote,
  flameLow,
  gatherOffered,
  hintStale,
  hurtLesson,
} from './lessons';
import { MEND_FRONT } from './mend';
import {
  bankedSoFar,
  creatureWaits,
  fall,
  openRun,
  resultOf,
  stageCleared,
  walkedAgain,
  wardenFell,
} from './run-seam';

/** The screen root, carrying the hooks the touch layer may call. */
type HollowPick = HTMLElement & {
  hwHollowAt?: (x: number, y: number) => number;
  hwWayTo?: (x: number, y: number, out: { x: number; y: number }) => number;
};
/**
 * The longest way round a tap to walk will take, px: about five seconds of walking. A place
 * across a drop whose way round is the whole road is not walked to unasked.
 */
const TAP_ROUND_MAX = 1600;
/**
 * The answer while a gate is drawing back (its last lamp is lit, its leaves have not gone): a
 * way, longer than any real one, whose next point is where the traveller stands. The walk
 * waits the half second out and then takes the true way, and is never told "No way there"
 * about a way that is opening in front of it.
 */
const TAP_WAIT = TAP_ROUND_MAX * 4;
/** As wide a body as the way-finding's own straight-line test allows for. */
const TAP_BODY = 20;

const SLOT_ACTIONS: readonly Action[] = ['blessing1', 'blessing2', 'blessing3', 'blessing4'];
const STRIKE_SFX = ['strike1', 'strike2', 'strike3'] as const;

/** How the scene holds the page while something is being said or done. */
type Phase = 'play' | 'intro' | 'fall' | 'choice' | 'leave' | 'done';

const INTRO_SECONDS = 2.2;
/** The band a Warden's line stands in at the top of the page (frame px), and half its width. */
const SAY_TOP = 225;
const SAY_BOTTOM = 390;
const SAY_HALF = 480;
/** The band it takes at the foot of the page, over the prompt and the hands (taller on a phone). */
const SAY_FOOT = 660;
const SAY_FOOT_PHONE = 820;
const SAY_FOOT_TALL = 140;
/** Lessons the scene says of its own accord, and the one region each is said in. */
const LESSON_HOME: Readonly<Record<string, string>> = {
  'hint.warden': 'highDraught',
  'hint.wick': 'lowFens',
  'hint.shell': 'shalefall',
};
const FALL_SECONDS = 2.8;
const LEAVE_SECONDS = 0.7;
const CHOICE_HOLD = 0.9;
const HINT_SECONDS = 8;
/** A lesson's clock runs this slow while Hollows stand, so it can be read between blows. */
const HINT_FIGHT_PACE = 0.5;
const RING_LESSON = 'expedition.lesson.ring';
/** The ring lesson has been read once it has stood on the page this long, seconds. */
const RING_READ = 3;
/** Hint-clock seconds the dimmed note keeps when a fight lesson arrives over it (twice that in a fight). */
const DIMMED_HOLD = 2;
/** Wardens whose glade has no hint of its own: what to watch for, in the scene's words. */
const WARDEN_LESSON: Partial<Record<keyof typeof WARDEN_DEFS, string>> = {
  briar: 'expedition.lesson.briar',
  sluice: 'expedition.lesson.sluice',
  ashmother: 'expedition.lesson.ashmother',
  ringwright: 'expedition.lesson.ringwright',
};
/** The flame is low at or under this share of the lantern. */
/** A lesson that stopped being true stays this long, then goes. */
const STALE_SECONDS = 0.4;
const CHARGE_LESSON = 'expedition.lesson.charge';
/**
 * Each Warden move has a sound of its own: the telegraph tone at its own pitch, and a second
 * voice under it (all from sounds the game already has).
 */
const MOVE_SOUND: Readonly<Record<string, readonly [number, string, number]>> = {
  wardenDash: [1.3, 'sidestep', 0.6],
  rootPatch: [0.7, 'move', 0.5],
  lash: [1.1, 'strike3', 0.7],
  wave: [0.55, 'tideWall', 0.6],
  wardenSlam: [0.45, 'stoneSkin', 0.5],
  boulder: [0.6, 'stoneSkin', 0.9],
  flameCone: [0.9, 'kilnBreath', 0.6],
  ember: [1.2, 'kilnBreath', 1.1],
  chain: [1.5, 'chip', 0.7],
  bolt: [1.7, 'chip', 1.2],
};
const LOW_SECONDS = 8;
/** A tap of strike is kept this long, so mashing swings as well as holding does. */
const STRIKE_KEEP = 0.32;
/**
 * The first frost a new player ever sees falls slowly, so there is time to read what it is:
 * the glade runs at this pace while it lies there, for at most this many seconds in all.
 */
const FIRST_FROST_PACE = 0.35;
const FIRST_FROST_SECONDS = 7;
/** The cracked ring comes to hand this long after it breaks, over this long. */
const RING_WAIT = 1.7;
const RING_FLY = 0.9;
/** The gold arrow stands by the traveller when the marker is on the page but this far off. */
const ARROW_FAR = 300;
/** How far the arrow keeps from a touch control, frame px (its own half-size and a little). */
const ARROW_CLEAR = 64;
const ARROW_AT = { x: 0, y: 0 };
const WAY = { x: 0, y: 0 };
const VIEW_W = 1920;
const VIEW_H = 1080;
/** Room the camera keeps above the stage, so a fight at its top edge is clear of the HUD. */
const TOP_ROOM = 300;
/** Screen room kept above a Warden's head: the HUD strip and its gold name, design px. */
const WARDEN_HEAD_ROOM = 290;
/** How high up the screen the traveller may be pushed to keep a Warden in view, from the bottom. */
const HERO_FLOOR = 330;
/** How far down the screen the traveller may be pushed to frame a Hollow, from the top. */
const HERO_CEILING = 400;
/** Screen room above an ordinary Hollow's head (the top chips) and below its feet (the prompt
 * stack and the hands), design px. */
const FOE_HEAD_ROOM = 200;
const FOE_FOOT_ROOM = 330;
/** Only a Hollow this near the traveller moves the camera, world px. */
const FOE_FRAME_REACH = 640;
/** In the befriending the camera sits between the two, no farther from the traveller than this. */
const PAIR_X = 560;
const PAIR_UP = 250;
const PAIR_DOWN = 130;
/**
 * The creature's feet come no higher than this far below the middle of the page (the tallest
 * one's head and the thought over it then clear the trust bar), and for that the traveller may
 * stand this far below the middle.
 */
const PAIR_FEET = 125;
const PAIR_FLOOR = 410;
// Befriended: the pair sits lower on the page, under the words that say so.
const PAIR_DONE = 190;

let runs = 0;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

class ExpeditionScene implements GameScene {
  readonly name = 'expedition';
  private ctx!: GameCtx;
  private s!: CombatState;
  private draw!: StageDraw;
  private hud!: Hud;
  private readonly fx = new FxPool();
  private readonly input: CombatInput = {
    moveX: 0,
    moveY: 0,
    aim: null,
    strike: false,
    sidestep: false,
    blessing: -1,
    eat: false,
    interact: false,
  };
  private readonly aim = { x: 0, y: 0 };
  private readonly stick: [number, number] = [0, 0];
  private readonly view: View = {
    warm: 0,
    freed: false,
    gutter: 0,
    fade: 0,
    exitOpen: false,
    choice: 0,
    ringHold: 0,
    over: false,
    ringFly: 0,
    ringX: 0,
    ringY: 0,
    mend: 0,
    mendX: 0,
    mendY: 0,
    glade: false,
    offer: false,
  };
  // The glade after the Warden (D-064): the ground mends, a ring brings the creature, and the
  // befriending is played here. `gladeOn` once the fight's rules are no longer stepped.
  private glade: GladeClock = createGlade();
  private gladeOn = false;
  private friend: Befriending | null = null;
  private hudGone = false;
  private readonly seat = { x: 0, y: 0 };
  private readonly fallAt = { x: 0, y: 0 };
  private host!: GladeHost;
  private bot: Bot | null = null;
  private restoreRetreat: (() => void) | null = null;
  private phase: Phase = 'play';
  private phaseT = 0;
  private mouseAim = false;
  private hitStop = 0;
  private trauma = 0;
  private hurtFlash = 0;
  private freeIn = -1;
  private bannerT = 0;
  private hintId = '';
  private hintT = 0;
  private hintText = '';
  // Prompt lines, built once per input device (they carry the key's name).
  private device = '';
  private pChoice = '';
  private pRing = '';
  private readonly pGather: Partial<Record<ResourceId, string>> = {};
  private pLowDrink = '';
  private pRingTaken = '';
  private pShut = '';
  private pWait = '';
  private pLight = '';
  private pBank = '';
  private pGate = '';
  private pMending = '';
  private pNextMeadow = '';
  private pNextOn = '';
  private pStrike = '';
  private pLowEat = '';
  private pLowHome = '';
  private choiceHold = 0;
  private warmTo = 0;
  // The first glade teaches the two hands in its one prompt, each until it has been used once.
  private teach = false;
  private struck = false;
  /** Blows landed in this glade (published on the root for tests: `data-hits`). */
  private hits = 0;
  private knocks = 0;
  private opens = 0;
  /** The line that is up is a round's own: nothing else the Warden says may take its place. */
  private sayHeld = false;
  private sayAtTop = false;
  private sayMoved = false;
  private pDown = '';
  private pRefuses = '';
  private pStands = '';
  private pLured = '';
  private pThrown = '';
  private pCarries = '';
  /** Warden moves answered once in this fight (their answers are not shown again), and the last one begun. */
  private answered = '';
  private lastMove = '';
  /** Every way the guard has been opened this fight (a fact for tests). */
  private causes = '';
  private caught = 0;
  private called = 0;
  private ringsAnswered = 0;
  private ringRead = 0;
  private stepped = false;
  /** Lessons already given in this glade, and the one waiting for the prompt to be free. */
  private taught = '';
  private pendId = '';
  /** A second lesson waiting behind `pendId`, so two arriving together are both said. */
  private pendNext = '';
  // Low flame: said once when it happens (and again on a blow), heard as a slow beat.
  private low = false;
  private lowT = 0;
  // The eat lesson waits until a berry would not be wasted.
  private eatOwed = false;
  /** There has been food in the pack this stage (so "empty" is news, not how it began). */
  private started = false;
  private packEmptySaid = false;
  // Presses made during a hit stop, kept for the step after it.
  private keptStep = false;
  private keptEat = false;
  private keptBlessing = -1;
  private strikeKeep = 0;
  private slowLeft = FIRST_FROST_SECONDS;
  private ringWait = 0;
  private tookRing = false;
  /** A freed region walked again (`walkedAgain`): fixed when the stage opens. */
  private again = false;
  /** A stage lesson waiting for its subject to be on the page. */
  private owedId = '';
  private targetShown = -2;
  // Camera: where it was, where it is (render interpolates), and what it was before we came.
  private camX = 0;
  private camY = 0;
  private camPX = 0;
  private camPY = 0;
  private focusX = 0;
  private focusY = 0;
  private focusT = 0;
  private camera: Camera | null = null;
  private camWas = { x: 0, y: 0, zoom: 1 };
  // Where each frost mark lies, so its landing can be drawn after the rules drop it.
  private readonly tgId = new Int32Array(48);
  private readonly tgX = new Float32Array(48);
  private readonly tgY = new Float32Array(48);
  private readonly tgR = new Float32Array(48);
  private tgN = 0;
  private liveShown = -1;
  private tgShown = -1;
  private faceShown = '';
  private flameShown = -1;
  private txShown = -1;
  private tyShown = -1;

  constructor(private readonly params: SceneParams['expedition']) {}

  enter(ctx: GameCtx): void {
    this.ctx = ctx;
    const stages = STAGES[this.params.destination];
    const index = Math.max(0, Math.min(stages.length - 1, Math.round(this.params.stage) - 1));
    const stage = stages[index]!;
    const run = openRun(ctx, this.params.destination);
    let seed = (hash(stage.id) ^ Math.imul(++runs, 2654435761)) >>> 0;
    let bot = false;
    let careless = false;
    if (import.meta.env.DEV) {
      const q = new URLSearchParams(location.search);
      // `bot=careless` holds Strike and never steps: it shows what a closed guard says back.
      careless = q.get('bot') === 'careless';
      bot = careless || q.get('bot') === '1';
      const fixed = Number(q.get('seed'));
      if (q.has('seed') && Number.isFinite(fixed)) seed = fixed >>> 0;
    }
    this.s = createCombat(stage, run.kit, seed, run.carry ?? {});
    if (bot) this.bot = createBot(seed, careless ? BOT_PROFILES.careless : undefined);
    this.draw = new StageDraw(this.s);
    this.hud = new Hud(ctx, this.s, bankedSoFar(ctx, this.params.destination));
    this.hud.gathered(this.s.traveller.loot, false);
    this.hud.fact('bot', bot ? '1' : '0');
    this.hud.fact('stage', index + 1);
    this.hud.fact('destination', this.params.destination);
    this.teach = stage.destination === 'highDraught' && index === 0;
    this.again = walkedAgain(ctx, this.params.destination);
    // The pause panel asks; the stage gives it the true cost and what is handed back.
    this.restoreRetreat = ctx.panels.walkHome({
      body: line('expedition.retreat.body', { days: AWAY_DAYS.expedition }),
      result: () => resultOf(this.s),
    });
    // A tap on a Hollow can be exact: touch asks the scene which one is under a point.
    (this.hud.root as HollowPick).hwHollowAt = this.hollowAt;
    // A tap to walk goes round walls: touch asks the scene for the way.
    (this.hud.root as HollowPick).hwWayTo = this.wayTo;
    this.prepare(stage.destination === 'ringworks');
    ctx.post?.set(PICTURE_BOOK_POST);
    const s = this.s;
    this.host = {
      feet: s.traveller,
      seat: this.seat,
      walk: (mx, my, speed, step) => walkGlade(s, mx, my, speed, step),
    };
    if (this.params.mended && stage.destination !== 'ringworks') {
      // A keeper left waiting: the Warden stays fallen, and the glade opens already mended,
      // with the ring about to draw.
      this.bot = null;
      openMended(s, this.fallAt);
      this.glade = createMendedGlade();
      this.gladeOn = true;
      const v = this.view;
      v.freed = true;
      v.warm = this.warmTo = 1;
      v.over = true;
      v.mend = 1;
      v.mendX = this.fallAt.x;
      v.mendY = this.fallAt.y;
      this.draw.mend.place(s, this.fallAt.x, this.fallAt.y);
      gladeSeat(s, this.fallAt.x, this.fallAt.y, this.seat);
      standOff(s, this.seat, BEFRIEND_RULES.startGap);
      this.draw.remember();
      this.startFriend('');
      this.snap();
      return;
    }
    ctx.music(stage.ground === 'finale' ? 'finale' : regionMood(stage.destination));
    ctx.sound?.ambience('blightWind');
    this.snap();
    this.syncHud(0);
  }

  exit(): void {
    this.restoreRetreat?.();
    this.restoreRetreat = null;
    this.ctx.sound?.ambience(null);
    this.friend?.close();
    this.friend = null;
    if (!this.hudGone) this.hud.dispose();
    const cam = this.camera;
    if (cam) {
      cam.x = this.camWas.x;
      cam.y = this.camWas.y;
      cam.zoom = this.camWas.zoom;
    }
  }

  /**
   * The Hollow under a point of the page (frame px, as `ctx.input.pointer` gives them), or -1.
   * Published on the screen root as `hwHollowAt` for the touch layer: asked on a tap, so
   * nothing is written to the page while Hollows move.
   */
  private readonly hollowAt = (x: number, y: number): number => {
    const wx = x + this.camX;
    const wy = y + this.camY;
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (const h of this.s.hollows) {
      if (h.broken || h.state === 'still' || h.state === 'kneel' || h.state === 'warmed') continue;
      const scale = h.scale || 1;
      // The body, feet to head: a tall oval a thumb can find.
      const ry = h.boss ? drawnTall(h) * 0.6 + 30 : 80 * scale + 30;
      const rx = h.radius + (h.boss ? 70 : 44) * scale;
      const dx = (wx - h.x) / rx;
      const dy = (wy - (h.y - ry * 0.7)) / ry;
      const d = dx * dx + dy * dy;
      if (d <= 1 && d < bestD) {
        bestD = d;
        best = h.id;
      }
    }
    return best;
  };

  /** A kiln plate whose kiln has already banked itself (the glade is freed): nothing to offer. */
  private spentPlate(i: number): boolean {
    const def = this.s.stage.stones?.[i];
    if (def?.skin !== 'kilnPlate' || !def.pulse) return false;
    const pulses = this.s.stage.pulses;
    if (!pulses) return false;
    for (let j = 0; j < pulses.length; j++)
      if (pulses[j]!.id === def.pulse) return this.s.pulses[j]?.stopped ?? false;
    return false;
  }

  /**
   * The traveller's way to a world point, for a tap to walk (published as `hwWayTo`): 0 when
   * it is in plain sight (walk straight at it), the walk's length in px when there is a way
   * round a wall (`out` is the next point of it in plain sight), -1 when there is no way or
   * only one longer than `TAP_ROUND_MAX` (`TAP_WAIT` and the traveller's own place while a gate
   * is opening). Asked each frame of a tap walk: the distance field
   * is flooded once per tapped place and kept (`nav.ts`), so nothing is allocated here.
   */
  private readonly wayTo = (x: number, y: number, out: { x: number; y: number }): number => {
    const s = this.s;
    const t = s.traveller;
    out.x = x;
    out.y = y;
    if (!hasNav(s) || clearLine(s, t.x, t.y, x, y, TAP_BODY)) return 0;
    const far = walkDistance(s, t.x, t.y, x, y);
    // In the place's own cell of the grid: the rest is a straight step.
    if (far < NAV_CELL) return 0;
    if (far <= TAP_ROUND_MAX && wayToward(s, t.x, t.y, x, y, out)) return far;
    for (const g of s.gates) {
      if (!g.opening) continue;
      out.x = t.x;
      out.y = t.y;
      return TAP_WAIT;
    }
    return -1;
  };

  /**
   * The big rare figures (Wardens, their companion Hollows, the Ringwright) are painted on
   * first draw on newer art; ask for this stage's ahead of time so none is missing for a frame.
   * (`prepare` is absent on older art, where they are baked at boot.)
   */
  private prepare(all: boolean): void {
    const stage = this.ctx.art?.stage as { prepare?: (ids: string[]) => void } | undefined;
    if (!stage?.prepare) return;
    const ids: string[] = [];
    for (const e of this.s.stage.encounters) {
      if (!e.warden) continue;
      const def = WARDEN_DEFS[e.warden];
      ids.push(def.element ? `warden.${def.element}` : 'ringwright');
      if (def.companion?.kin) ids.push(`hollow.${def.companion.kin}`);
    }
    if (all) {
      for (const def of Object.values(WARDEN_DEFS)) {
        const kin = def.companion?.kin;
        if (kin && !ids.includes(`hollow.${kin}`)) ids.push(`hollow.${kin}`);
      }
    }
    if (ids.length > 0) stage.prepare(ids);
  }

  // ---- input ----

  private readInput(): CombatInput {
    const s = this.s;
    if (this.bot) return botInput(this.bot, s);
    const input = this.ctx.input;
    const out = this.input;
    input.stick('moveLeft', 'moveRight', 'moveUp', 'moveDown', this.stick);
    out.moveX = this.stick[0];
    out.moveY = this.stick[1];
    // Hold to keep swinging; a tap is kept a moment, so tapping in time swings just as well.
    if (input.pressed('strike')) {
      this.strikeKeep = STRIKE_KEEP;
      // The rules refuse a swing mid-bite; the press says so, so the key is never silent.
      if (s.traveller.eating && s.status === 'active')
        this.packNote('expedition.pack.eatingStrike');
    }
    out.strike = input.held('strike') || this.strikeKeep > 0;
    out.sidestep = input.pressed('sidestep');
    out.eat = input.pressed('eat');
    out.interact = input.held('interact');
    out.blessing = -1;
    for (let i = 0; i < SLOT_ACTIONS.length; i++) {
      if (input.pressed(SLOT_ACTIONS[i]!)) out.blessing = i;
    }
    // Aim: the rules turn a strike to the best Hollow in reach, all round. The mouse only says
    // which way to lean (and where to swing when nothing is in reach).
    const p = input.pointer;
    if (input.lastDevice === 'gamepad') this.mouseAim = false;
    else if (p.down || Math.abs(p.dx) + Math.abs(p.dy) > 0.5) this.mouseAim = p.inside;
    else if (input.held('strike')) this.mouseAim = false;
    if (this.mouseAim) {
      // The rules take a direction: from the traveller's middle to the pointer in the world.
      this.aim.x = p.x + this.camX - s.traveller.x;
      this.aim.y = p.y + this.camY - (s.traveller.y - 40);
      out.aim = this.aim;
    } else out.aim = null;
    return out;
  }

  // ---- update ----

  update(dt: number): void {
    const ctx = this.ctx;
    const s = this.s;
    ctx.art?.stage.tick(dt);
    if (ctx.ui.stack.hasModal) return;
    this.fx.update(dt);
    this.draw.update(dt);
    this.camPX = this.camX;
    this.camPY = this.camY;
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 4);
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - dt * 2.4);
    if (this.view.warm < this.warmTo)
      this.view.warm = Math.min(this.warmTo, this.view.warm + dt * 0.5);
    if (this.freeIn > 0) {
      this.freeIn -= dt;
      if (this.freeIn <= 0) this.view.freed = true;
    }
    this.mendBeat(dt);
    if (this.friend) {
      this.befriend(dt);
      return;
    }
    if (this.bannerT > 0) {
      this.bannerT -= dt;
      if (this.bannerT <= 0) this.hud.banner(null);
    }
    // A lesson never shares the page with a Warden's words: it waits, its time not running,
    // until they clear (`promptNow` hides it meanwhile).
    const spoken = this.hud.captionLeft > 0;
    if (this.hintT > 0) {
      if (!spoken) this.hintT -= this.liveShown > 0 ? dt * HINT_FIGHT_PACE : dt;
    } else if (this.pendId && !spoken) {
      const id = this.pendId;
      this.pendId = this.pendNext;
      this.pendNext = '';
      // A lesson that waited its turn is only said while it is still true of the page.
      if (!hintStale(id, s)) this.hint(id, this.hintLine(id), HINT_SECONDS);
    }
    if (this.focusT > 0) this.focusT -= dt;

    switch (this.phase) {
      case 'play':
        this.play(dt);
        break;
      case 'intro':
        this.draw.remember();
        this.phaseT -= dt;
        if (this.phaseT <= 0 || this.bot || this.skip()) {
          // Skipped: the line goes with it, so nothing is on screen when the first blow starts.
          if (this.phaseT > 0) this.hud.captionCut(1);
          this.phase = 'play';
        }
        break;
      case 'fall':
        this.draw.remember();
        this.phaseT += dt;
        this.view.gutter = Math.min(1, this.phaseT / 1.2);
        this.hud.fade(Math.max(0, (this.phaseT - (FALL_SECONDS - 0.8)) / 0.8));
        // The fall is read, not skipped: a fight key still held from the fight does nothing here.
        if (this.phaseT >= FALL_SECONDS) {
          this.phase = 'done';
          fall(ctx, resultOf(s));
          return;
        }
        break;
      case 'choice':
        this.draw.remember();
        this.choice(dt);
        break;
      case 'leave':
        this.draw.remember();
        this.phaseT += dt;
        this.hud.fade(this.phaseT / LEAVE_SECONDS);
        if (this.phaseT >= LEAVE_SECONDS) {
          this.phase = 'done';
          stageCleared(ctx, resultOf(s));
          return;
        }
        break;
      case 'done':
        return;
    }
    this.follow(dt);
    this.syncHud(dt);
  }

  private skip(): boolean {
    const input = this.ctx.input;
    return input.pressed('strike') || input.pressed('interact') || input.pressed('sidestep');
  }

  /**
   * The glade's clock: the ground mends from where the Warden fell, then (with a keeper to
   * befriend) the ring draws, closes, and the creature steps out. The ring waits for the
   * banner to clear and the Warden's own ring to reach the traveller's hand.
   */
  private mendBeat(dt: number): void {
    const g = this.glade;
    if (g.phase !== 'mending' && g.phase !== 'ring') return;
    const v = this.view;
    const ready =
      this.s.status === 'cleared' && this.bannerT <= 0 && this.ringWait <= 0 && v.ringFly <= 0;
    const entered = stepGlade(g, dt, {
      cleared: ready,
      creature: this.gladeOn,
      reducedMotion: this.ctx.settings.reducedMotion,
    });
    v.mend = g.mend;
    if (g.mend >= MEND_FRONT) v.freed = true;
    if (entered === 'ring') {
      // Beside where the Warden kneels, away from the traveller: there is a walk in.
      gladeSeat(this.s, this.fallAt.x, this.fallAt.y, this.seat);
      this.startFriend(this.tookRing ? line('expedition.ring.taken') : '');
    }
    if (g.closed) {
      // The ring closes: a short, proud sound, and a wash of warm light.
      this.ctx.sfx('befriended', { gain: 0.7, rate: 1.26 });
      this.fx.add(FX.wash, this.seat.x, this.seat.y - 60, 1.1);
      this.fx.add(FX.motes, this.seat.x, this.seat.y - 70, 1, 10);
    }
    if (entered === 'befriend') this.friend?.begin();
  }

  /** The expedition's page comes down and the befriending's goes up, on the same ground. */
  private startFriend(note: string): void {
    const dest = this.s.stage.destination as RegionId;
    this.restoreRetreat?.();
    this.restoreRetreat = null;
    this.hud.dispose();
    this.hudGone = true;
    this.view.glade = true;
    this.view.ringFly = 0;
    const friend = new Befriending({ region: dest, keeper: KEEPER_OF_REGION[dest] }, this.host);
    friend.open(this.ctx, note);
    // A tap to walk goes round the glade's rocks here too.
    (friend.element as HollowPick).hwWayTo = this.wayTo;
    this.friend = friend;
  }

  /** The befriending, hosted: its rules and page are its own; the feet and camera are ours. */
  private befriend(dt: number): void {
    const friend = this.friend;
    if (!friend) return;
    this.draw.remember();
    friend.update(dt);
    this.view.offer = friend.offering;
    this.follow(dt);
  }

  /**
   * The fight is over and a creature is coming: the fight's rules are not stepped again (no
   * strike, step, blessing or berry does anything, and nothing can harm). The traveller walks.
   */
  private mendWalk(dt: number): void {
    const s = this.s;
    this.draw.remember();
    let mx = 0;
    let my = 0;
    if (!this.bot) {
      this.ctx.input.stick('moveLeft', 'moveRight', 'moveUp', 'moveDown', this.stick);
      mx = this.stick[0];
      my = this.stick[1];
    }
    walkGlade(s, mx, my, TRAVELLER.speed, Math.min(dt, MAX_STEP));
    this.view.ringHold = 0;
    this.lowFlame(dt);
    this.ringBeat(dt);
  }

  /**
   * The Warden's ground is cleared with a keeper to befriend: the fight is settled for good
   * (what was left to gather goes in the pack), the stage is banked, and the flow is told the
   * befriending follows here.
   */
  private settle(): void {
    const s = this.s;
    settleGlade(s);
    for (const e of s.events) this.on(e);
    s.events.length = 0;
    if (!wardenFell(this.ctx, resultOf(s))) return;
    this.gladeOn = true;
    this.view.glade = true;
    // Walking home from here is the meadow's question now (the stage is already banked).
    this.restoreRetreat?.();
    this.restoreRetreat = null;
  }

  private play(dt: number): void {
    const s = this.s;
    if (this.gladeOn) {
      this.mendWalk(dt);
      return;
    }
    const input = this.readInput();
    this.draw.remember();
    if (this.hitStop > 0) {
      // A beat of stillness on a blow that matters: the sim simply waits. A press made in
      // that beat is kept, so a sidestep is never eaten by a hit.
      this.hitStop -= dt;
      if (!this.bot) {
        if (input.sidestep) this.keptStep = true;
        if (input.eat) this.keptEat = true;
        if (input.blessing >= 0) this.keptBlessing = input.blessing;
      }
      return;
    }
    if (this.keptStep || this.keptEat || this.keptBlessing >= 0) {
      if (this.keptStep) input.sidestep = true;
      if (this.keptEat) input.eat = true;
      if (input.blessing < 0) input.blessing = this.keptBlessing;
      this.keptStep = false;
      this.keptEat = false;
      this.keptBlessing = -1;
    }
    if (this.strikeKeep > 0) this.strikeKeep -= dt;
    let step = Math.min(dt, MAX_STEP);
    if (
      this.teach &&
      !this.bot &&
      !this.stepped &&
      this.slowLeft > 0 &&
      this.tgShown > 0 &&
      !this.ctx.settings.reducedMotion
    ) {
      this.slowLeft -= dt;
      step *= FIRST_FROST_PACE;
    }
    this.snapshotTelegraphs();
    const t = s.traveller;
    // An Eat press the rules will drop says why, so the key is never silent.
    if (input.eat && !this.bot && s.status === 'active') {
      if (t.eating) this.packNote('expedition.pack.eating');
      else if (!t.nextEat) this.packNote('expedition.pack.empty');
      else if (t.flame >= t.maxFlame) this.packNote('expedition.pack.flameFull');
    }
    if (input.blessing >= 0 && !this.bot && s.status === 'active')
      this.blessingPress(input.blessing);
    stepCombat(s, input, step);
    for (const e of s.events) this.on(e);
    if (s.status === 'cleared' && this.glade.phase === 'mending' && creatureWaits(this.ctx))
      this.settle();
    // The eat lesson, once a berry would do some good.
    if (this.eatOwed && t.nextEat && t.flame <= t.maxFlame - TRAVELLER.berry.flame) {
      this.eatOwed = false;
      this.eatLesson();
    }
    // A lesson owed since the traveller walked into its ground is said when its subject is
    // on the page; one whose subject has gone comes down.
    if (this.owedId && !hintStale(this.owedId, s)) {
      const id = this.owedId;
      this.owedId = '';
      if (id === 'hint.sidestep') this.hint(id, this.hintLine(id), 12);
      else if (!this.taught.includes(id)) {
        // The glade's own lesson goes ahead of anything else waiting to be said.
        this.taught += `${id} `;
        if (this.hintT <= 0) this.hint(id, this.hintLine(id), HINT_SECONDS);
        else {
          if (this.pendId) this.pendNext = this.pendId;
          this.pendId = id;
        }
      }
    }
    if (this.hintT > STALE_SECONDS && hintStale(this.hintId, s)) this.hintT = STALE_SECONDS;
    // The ring given back fills and drains as the rules say.
    this.view.ringHold = s.status === 'ringReturn' ? t.holdProgress : 0;
    this.lowFlame(dt);
    this.ringBeat(dt);
  }

  /** How to eat; and, on the first road, that a berry is also a gift (said once, after). */
  private eatLesson(): void {
    this.hint('hint.eat', this.hintLine('hint.eat'), HINT_SECONDS);
    if (this.s.stage.destination === 'highDraught') this.teachOnce('expedition.pack.keep');
  }

  /** The flame is low: say what to do about it, and keep a slow beat while it lasts. */
  private lowFlame(dt: number): void {
    const t = this.s.traveller;
    const low = this.s.status === 'active' && flameLow(t.flame, t.maxFlame);
    if (this.lowT > 0) this.lowT -= dt;
    if (low !== this.low) {
      this.low = low;
      this.hud.low(low);
      if (low) this.lowT = LOW_SECONDS;
      else this.lowT = 0;
    }
    // The low flame has its own sound; the audio layer spaces it out (once every 6 s).
    if (low) this.ctx.sfx('flameLow');
  }

  /**
   * A blessing key never goes silent: a press on a cooling slot says it is not ready (with a soft
   * "no"); the first cast of a dimmed one says what dimmed means and how to undo it.
   */
  private blessingPress(i: number): void {
    const t = this.s.traveller;
    const slot = t.slots[i];
    if (!slot || t.dashT > 0 || t.sidestepT > 0) return;
    const note = blessingPressNote(slot, this.taught.includes('expedition.slot.dimmed'));
    if (!note) return;
    const blessing = line(`blessing.${slot.blessing}.name`);
    if (note === 'expedition.slot.cooling') {
      this.hint(note, line(note, { blessing }), 1.6);
      this.ctx.sfx('deny', { gain: 0.4, rate: 1.3 });
      return;
    }
    this.taught += `${note} `;
    const keeper = line(`ui.keeper.${KEEPER_OF_BLESSING[slot.blessing]}.name`);
    this.hint(note, line(note, { blessing, keeper }), HINT_SECONDS);
  }

  /** A word beside the pack, with a soft "no" (the key did nothing, and this is why). */
  private packNote(id: string): void {
    this.hud.packNote(line(id));
    this.ctx.sfx('deny', { gain: 0.4, rate: 1.3 });
  }

  /** The Warden's cracked ring comes to the traveller's hand: seen, heard and said. */
  private ringBeat(dt: number): void {
    const v = this.view;
    if (this.ringWait > 0) {
      this.ringWait -= dt;
      if (this.ringWait <= 0) v.ringFly = 0.001;
      return;
    }
    if (v.ringFly <= 0) return;
    v.ringFly += dt / RING_FLY;
    if (v.ringFly < 1) return;
    v.ringFly = 0;
    const t = this.s.traveller;
    this.fx.add(FX.warm, t.x, t.y - 50, 0.6, 90);
    this.fx.add(FX.motes, t.x, t.y - 50, 0.8, 6);
    this.ctx.sfx('lightReturned');
    this.hud.pulse();
    this.hint('expedition.ring.taken', this.pRingTaken, 5);
  }

  /** The Ringwright's ring is broken and the ember is in your hands: say so, then ask. */
  private choice(dt: number): void {
    const ctx = this.ctx;
    this.phaseT += dt;
    const ready = this.phaseT > 2.5;
    if (!ready) return;
    const holding = this.bot !== null || ctx.input.held('interact');
    // The one hold: it fills while the key is down and drains (as a gather ring does) when
    // it is let go, so a slip costs a moment, not the whole hold.
    this.choiceHold = holding
      ? this.choiceHold + dt / CHOICE_HOLD
      : Math.max(0, this.choiceHold - dt / GATHER.drain);
    this.view.choice = Math.min(1, this.choiceHold);
    if (this.choiceHold >= 1) {
      this.view.choice = 0;
      ctx.sfx('confirm');
      this.phase = 'leave';
      this.phaseT = 0;
    }
  }

  private snapshotTelegraphs(): void {
    const list = this.s.telegraphs;
    const n = Math.min(list.length, this.tgId.length);
    for (let i = 0; i < n; i++) {
      const tg = list[i]!;
      const sh = tg.shape;
      this.tgId[i] = tg.id;
      if (sh.kind === 'band') {
        this.tgX[i] = sh.x + sh.dx * sh.len * 0.5;
        this.tgY[i] = sh.y + sh.dy * sh.len * 0.5;
        this.tgR[i] = sh.half;
      } else if (sh.kind === 'cone') {
        this.tgX[i] = sh.x + Math.cos(sh.dir) * sh.r * 0.55;
        this.tgY[i] = sh.y + Math.sin(sh.dir) * sh.r * 0.55;
        this.tgR[i] = sh.r * 0.45;
      } else {
        this.tgX[i] = sh.x;
        this.tgY[i] = sh.y;
        this.tgR[i] = sh.r;
      }
    }
    this.tgN = n;
  }

  private telegraphAt(id: number): number {
    for (let i = 0; i < this.tgN; i++) if (this.tgId[i] === id) return i;
    for (let i = 0; i < this.s.telegraphs.length && i < this.tgId.length; i++) {
      if (this.s.telegraphs[i]!.id === id) {
        this.snapshotTelegraphs();
        return i;
      }
    }
    return -1;
  }

  private hollow(id: number): Hollow | null {
    for (const h of this.s.hollows) if (h.id === id) return h;
    return null;
  }

  private pan(x: number): number {
    return Math.max(-1, Math.min(1, (x - (this.camX + VIEW_W / 2)) / (VIEW_W / 2))) * 0.7;
  }

  private stop(seconds: number): void {
    if (this.ctx.settings.reducedMotion) return;
    if (seconds > this.hitStop) this.hitStop = seconds;
  }

  private shake(amount: number): void {
    if (!this.ctx.settings.screenShake) return;
    if (amount > this.trauma) this.trauma = Math.min(1, amount);
  }

  private banner(title: string, body: string, seconds: number): void {
    this.hud.banner(title, body);
    this.bannerT = seconds;
  }

  // ---- every event, answered ----

  private on(e: CombatEvent): void {
    const ctx = this.ctx;
    const s = this.s;
    const t = s.traveller;
    const fx = this.fx;
    switch (e.type) {
      case 'strike':
        this.strikeKeep = 0;
        ctx.sfx(STRIKE_SFX[e.step] ?? 'strike1');
        break;
      case 'whiff':
        // Nothing was there: thin air, heard as air (no spark, no stop, no knock).
        ctx.sfx('sidestep', { gain: 0.3, rate: 1.9 });
        this.swept(fx.add(FX.whiff, t.x + t.fx * 80, t.y + t.fy * 50 - 44, 0.34, 34));
        break;
      case 'sidestep':
        ctx.sfx('sidestep');
        this.stepped = true;
        // The lesson is learnt: its words can go.
        if (this.hintId === 'hint.sidestep' && this.hintT > 1.5) this.hintT = 1.5;
        break;
      case 'hit': {
        const struck = this.hollow(e.id);
        const big = struck?.boss || struck?.companion || struck?.kind === 'brute';
        this.draw.flash(e.id, t.x, t.y, e.x, e.y, (e.heavy ? 26 : 16) * (big ? 0.5 : 1));
        if (e.source === 'burning') {
          fx.add(FX.spark, e.x, e.y - 40, 0.2);
          break;
        }
        this.struck = true;
        // What the strike took, in gold, where it landed.
        this.hud.number(e.amount, e.x - this.camX, e.y - this.camY - (big ? 190 : 120), e.heavy);
        this.hits += 1;
        this.hud.fact('hits', this.hits);
        fx.add(FX.spark, e.x, e.y - 40, e.heavy ? 0.4 : 0.3);
        fx.add(FX.warm, e.x, e.y - 40, 0.18, e.heavy ? 54 : 38);
        this.swept(fx.add(FX.slash, e.x, e.y - 50, e.heavy ? 0.26 : 0.2, e.heavy ? 78 : 56));
        ctx.sfx('hit', { pan: this.pan(e.x), rate: e.heavy ? 0.8 : 1, gain: e.heavy ? 1 : 0.85 });
        this.stop(e.heavy ? 0.08 : 0.05);
        this.shake(e.heavy ? 0.3 : 0.12);
        // The Warden's frost bar jumps with every blow that lands on it.
        if (struck?.boss) this.hud.chipped();
        break;
      }
      case 'shielded':
        // It cannot be hurt right now, and says so: a frost shell rings and the swing skids.
        fx.add(FX.deflect, e.x, e.y - 40, 0.45, 60);
        ctx.sfx('deny', { pan: this.pan(e.x), gain: 0.9 });
        {
          const h = this.hollow(e.id);
          // On the Warden the bar shudders and its reason swells: nothing was taken off it.
          if (h?.boss) this.hud.blocked();
          // The lesson names what truly turned the swing: a wick's light, or a stone shell.
          this.teachOnce(h?.shielded || !h?.boss ? 'hint.wick' : 'hint.shell');
        }
        break;
      case 'broken': {
        const m = fx.add(FX.shatter, e.x, e.y, 0.55);
        m.sprite = this.draw.forget(e.id) || e.kind;
        ctx.sfx('broken', { pan: this.pan(e.x) });
        if (s.twist === 'discharge' && s.stage.index === 0) this.teachOnce('twist.discharge');
        this.stop(0.07);
        this.shake(0.25);
        break;
      }
      case 'lightReturned':
        fx.add(FX.motes, e.x, e.y - 40, 0.9, 6);
        ctx.sfx('lightReturned', { delay: 0.3, gain: 0.7 });
        this.hud.pulse();
        // The flame a broken Hollow gives back is named, so the rise has a reason.
        if (e.flame > 0 && t.flame < t.maxFlame) this.hud.gain(e.flame);
        break;
      case 'spawn':
        if (s.stage.index === 0) {
          if (e.kind === 'spitter' && s.stage.destination === 'greenwake') {
            this.teachOnce('hint.spitter');
          } else if (s.twist === 'plated' && this.hollow(e.id)?.plated) {
            this.teachOnce('twist.plated');
          }
        }
        fx.add(FX.rise, e.x, e.y, 0.6, 70);
        ctx.sfx('telegraph', { pan: this.pan(e.x), gain: 0.25, rate: 0.6 });
        break;
      case 'telegraphStart':
        if (s.wardenId >= 0 && MOVE_SOUND[e.attack]) {
          const snd = MOVE_SOUND[e.attack]!;
          ctx.sfx('telegraph', { gain: 0.9, rate: snd[0] });
          ctx.sfx(snd[1] as Parameters<typeof ctx.sfx>[0], { gain: 0.45, rate: snd[2] });
        } else ctx.sfx('telegraph', { gain: e.heavy ? 0.9 : 0.5, rate: e.heavy ? 0.8 : 1 });
        // The first frost the player ever sees: say what it is while it is on the ground.
        if (e.attack === 'charge' && !this.taught.includes(CHARGE_LESSON)) {
          // The lesson before the first Warden: named while its lane is on the ground.
          this.taught += `${CHARGE_LESSON} `;
          this.hint(CHARGE_LESSON, this.hintLine(CHARGE_LESSON), 10);
        } else if (s.wardenId >= 0 && answerLesson(e.attack)) {
          // A Warden's move: what to do about it, with its frost, until it is answered once.
          const id = answerLesson(e.attack)!;
          this.lastMove = e.attack;
          if (!this.answered.includes(`${e.attack} `)) {
            if (this.hintId !== id || this.hintT <= 0) this.hint(id, this.hintLine(id), 10);
            this.hud.fact('answer', e.attack);
          } else if (companionMood(s) === 'free' && this.companionUp())
            this.teachOnce('expedition.lesson.lure');
        } else if (this.teach && !this.stepped && this.hintId !== 'hint.sidestep') {
          this.hint('hint.sidestep', this.hintLine('hint.sidestep'), 12);
        } else if (s.twist === 'gusts' && s.stage.index === 0 && e.attack === 'gust') {
          this.teachOnce('twist.gusts');
        }
        break;
      case 'telegraphLand': {
        const i = this.telegraphAt(e.id);
        if (i >= 0) {
          fx.add(FX.land, this.tgX[i]!, this.tgY[i]!, 0.3, this.tgR[i]!);
          ctx.sfx('telegraphLand', { pan: this.pan(this.tgX[i]!), gain: e.hit ? 1 : 0.6 });
        } else ctx.sfx('telegraphLand', { gain: 0.6 });
        break;
      }
      case 'telegraphCancel': {
        const i = this.telegraphAt(e.id);
        if (i >= 0) fx.add(FX.fizzle, this.tgX[i]!, this.tgY[i]!, 0.35, this.tgR[i]!);
        ctx.sfx('chip', { gain: 0.3, rate: 0.7 });
        break;
      }
      case 'blessingCast': {
        const m = fx.add(FX.flare, t.x, t.y, 0.5);
        m.element = BLESSING_META[e.blessing].element;
        ctx.sfx(e.blessing);
        this.stop(0.03);
        break;
      }
      case 'hurt':
        fx.add(FX.cold, t.x, t.y - 44, 0.32);
        ctx.sfx('hurt');
        this.stop(0.06);
        this.shake(e.source === 'burning' ? 0.15 : 0.55);
        this.hurtFlash = e.source === 'burning' ? 0.4 : 1;
        if (this.low) this.lowT = Math.max(this.lowT, 4);
        // A Warden's blow costs a lot at once: say once what it was and how to keep clear.
        if (hurtLesson(e.source)) this.teachOnce(hurtLesson(e.source)!);
        break;
      case 'evaded':
        fx.add(FX.warm, t.x, t.y - 44, 0.3, 60);
        ctx.sfx('sidestep', { gain: 0.5, rate: 1.5 });
        break;
      case 'shieldAbsorb': {
        const m = fx.add(FX.flare, t.x, t.y, 0.35);
        m.element = 'stone';
        ctx.sfx('stoneSkin', { rate: 1.4, gain: 0.8 });
        this.stop(0.04);
        break;
      }
      case 'shieldCracked': {
        const m = fx.add(FX.flare, t.x, t.y, 0.5);
        m.element = 'stone';
        ctx.sfx('broken', { rate: 1.5, gain: 0.7 });
        break;
      }
      case 'shieldFaded':
        ctx.sfx('deny', { gain: 0.4, rate: 0.8 });
        fx.add(FX.fizzle, t.x, t.y, 0.4, 60);
        break;
      case 'status':
        if (e.target === 'traveller') {
          ctx.sfx('telegraphLand', { gain: 0.35, rate: 1.4 });
          fx.add(FX.cold, t.x, t.y - 30, 0.25);
        } else {
          const h = this.hollow(e.target);
          if (h) fx.add(FX.warm, h.x, h.y - 30, 0.25, h.radius + 14);
          ctx.sfx('chip', { gain: 0.25, rate: 1.3 });
        }
        break;
      case 'ate':
        ctx.sfx(e.food === 'tonic' ? 'tonic' : 'eat');
        fx.add(FX.warm, t.x, t.y - 44, 0.6, 110);
        fx.add(FX.motes, t.x, t.y - 44, 0.8, 5);
        this.hud.healed();
        // The berry works over a moment: said, so a second press is no mystery.
        this.hud.packNote(line('expedition.pack.working'), TRAVELLER[e.food].over);
        break;
      case 'stagger': {
        const h = this.hollow(e.id);
        if (h) fx.add(FX.spark, h.x, h.y - 60, 0.4);
        ctx.sfx('hit', { rate: 0.65 });
        this.stop(0.09);
        this.shake(0.3);
        break;
      }
      case 'plateCracked': {
        const h = this.hollow(e.id);
        if (h) fx.add(FX.cold, h.x, h.y - 50, 0.4);
        ctx.sfx('broken', { rate: 1.3, gain: 0.6 });
        break;
      }
      case 'hesitate': {
        const h = this.hollow(e.id);
        if (h) fx.add(FX.warm, h.x, h.y - 60, 0.6, 50);
        ctx.sfx('trustUp', { gain: 0.5 });
        this.hint('beat.hesitate', line('beat.hesitate'), 4);
        break;
      }
      case 'encounterStart':
        ctx.sfx('telegraph', { gain: e.hunted ? 0.8 : 0.4, rate: 0.5 });
        break;
      // The shape of the road. Warm things sound warm; wind and water are only air and wash.
      case 'stoneLit':
        fx.add(FX.warm, e.x, e.y - 60, 0.7, 120);
        fx.add(FX.motes, e.x, e.y - 60, 0.6, 5);
        // A kiln banked is iron going down, then the small flame of the ember kept behind it.
        if (e.skin === 'kilnPlate') {
          ctx.sfx('roadClank', { pan: this.pan(e.x) });
          ctx.sfx('lampsOn', { pan: this.pan(e.x), gain: 0.45, delay: 0.12 });
        } else ctx.sfx('lampsOn', { pan: this.pan(e.x), gain: 0.9 });
        break;
      case 'gateOpening':
        ctx.sfx('buildKnock', { pan: this.pan(e.x), rate: 0.8, gain: 0.7 });
        break;
      case 'gateOpened':
        fx.add(FX.warm, e.x, e.y, 0.6, 140);
        ctx.sfx('buildDone', { pan: this.pan(e.x), gain: 0.7 });
        break;
      case 'pulseWarn': {
        // Heard only where it can be seen: a breath in before the gust, a draw before the swell.
        const p = s.stage.pulses?.[e.pulse];
        if (!p || Math.hypot(p.shape.x - t.x, p.shape.y - t.y) > 1100) break;
        // Each thing warns in its own voice, and lands in another (never the same one bent):
        // air in, then a gust; a draw, then the swell; the cold tone, then the spark; grit, then
        // the stone; steam, then the roar.
        if (e.kind === 'wind')
          ctx.sfx('sidestep', { pan: this.pan(p.shape.x), rate: 0.5, gain: 0.35 });
        else if (e.kind === 'wave')
          ctx.sfx('gather', { pan: this.pan(p.shape.x), rate: 0.6, gain: 0.5 });
        else if (e.kind === 'bolt')
          ctx.sfx('telegraph', { pan: this.pan(p.shape.x), rate: 1.8, gain: 0.4 });
        else if (e.kind === 'stone') ctx.sfx('roadGrit', { pan: this.pan(p.shape.x), gain: 0.8 });
        else if (e.kind === 'vent' || e.kind === 'kiln')
          ctx.sfx('roadHiss', {
            pan: this.pan(p.shape.x),
            rate: e.kind === 'kiln' ? 0.8 : 1,
            gain: e.kind === 'kiln' ? 0.5 : 0.8,
          });
        break;
      }
      case 'pulseLand': {
        const p = s.stage.pulses?.[e.pulse];
        if (!p || (!e.hit && Math.hypot(p.shape.x - t.x, p.shape.y - t.y) > 1100)) break;
        if (e.kind === 'wind') {
          ctx.sfx('galeStep', { pan: this.pan(p.shape.x), rate: 0.6, gain: e.hit ? 0.6 : 0.35 });
          if (e.hit) this.teachOnce('expedition.lesson.wind');
        } else if (e.kind === 'wave') {
          ctx.sfx('tideWall', { pan: this.pan(p.shape.x), rate: 0.8, gain: e.hit ? 0.7 : 0.4 });
          if (e.hit) this.teachOnce('expedition.lesson.wave');
        } else if (e.kind === 'bolt') {
          ctx.sfx('chainSpark', { pan: this.pan(p.shape.x), rate: 0.8, gain: e.hit ? 0.8 : 0.45 });
          if (e.hit) this.teachOnce('expedition.lesson.bolt');
        } else if (e.kind === 'stone' || e.kind === 'vent' || e.kind === 'kiln') {
          if (e.kind !== 'kiln' || e.hit)
            ctx.sfx(e.kind === 'stone' ? 'stoneSkin' : 'kilnBreath', {
              pan: this.pan(p.shape.x),
              rate: e.kind === 'stone' ? 0.7 : e.kind === 'vent' ? 1.25 : 0.9,
              gain: e.hit ? 0.8 : 0.4,
            });
          if (e.hit) this.teachOnce(`expedition.lesson.${e.kind}`);
        }
        break;
      }
      case 'front':
        // The slide: a crack as it lets go, a blow when it catches, a settling when it is done.
        this.hud.fact('front', e.what);
        ctx.sfx(
          e.what === 'catch' ? 'telegraphLand' : e.what === 'settle' ? 'buildDone' : 'stoneSkin',
          {
            pan: this.pan(e.x),
            rate: 0.6,
            gain: e.what === 'settle' ? 0.5 : 0.85,
          },
        );
        if (e.what === 'warn') this.teachOnce('expedition.lesson.slide');
        break;
      case 'stray':
        // The moth: two rising notes when it takes wing after you, one low one when it hides.
        this.hud.fact('stray', e.what);
        if (e.what === 'hide') ctx.sfx('curious', { pan: this.pan(e.x), rate: 0.6, gain: 0.5 });
        else ctx.sfx(e.what === 'home' ? 'trustUp' : 'curious', { pan: this.pan(e.x), gain: 0.6 });
        if (e.what === 'follow') this.teachOnce('expedition.lesson.moth');
        break;
      case 'chilled':
        ctx.sfx('flameLow', { rate: 0.8, gain: 0.7 });
        this.teachOnce('expedition.lesson.murk');
        break;
      case 'waveStart':
        if (e.wave > 0) ctx.sfx('telegraph', { gain: 0.4, rate: 0.6 });
        break;
      case 'encounterCleared':
        fx.add(FX.warm, t.x, t.y - 44, 0.6, 110);
        ctx.sfx('chip');
        break;
      case 'hazard':
        if (s.stage.index === 0) {
          if (e.kind === 'thorns') this.teachOnce('twist.thorns');
          else if (e.kind === 'puddle') this.teachOnce('twist.puddles');
          else if (e.kind === 'burning') this.teachOnce('twist.cinders');
        }
        ctx.sfx('telegraph', { gain: 0.3, rate: 1.3 });
        break;
      case 'gathered': {
        const n = s.nodes[e.node];
        if (n) fx.add(FX.motes, n.x, n.y - 20, 0.6, 4);
        ctx.sfx('gatherDone');
        this.hud.gathered(t.loot);
        break;
      }
      case 'wardenKnock': {
        // A closed guard: the swing stops dead on it, every time, and says so at once. A dull
        // knock, grey dust, the bar shudders; no spark, no number, no stop.
        const h = this.hollow(e.id);
        this.draw.flash(e.id, t.x, t.y, e.x, e.y, 4);
        fx.add(FX.knock, e.x, e.y - (h ? drawnTall(h) * 0.4 : 60), 0.4, 46);
        ctx.sfx('buildKnock', { pan: this.pan(e.x), rate: 0.62, gain: 1 });
        this.hud.blocked();
        this.knocks += 1;
        this.hud.fact('knocks', this.knocks);
        this.teachOnce('hint.warden');
        break;
      }
      case 'wardenOpened': {
        // Open: gold thrown wide from its feet, and a sound of its own. Tiring is only a breath.
        fx.add(FX.open, e.x, e.y, 0.5, 150);
        if (e.cause === 'tired') ctx.sfx('sidestep', { pan: this.pan(e.x), rate: 0.55, gain: 0.8 });
        else ctx.sfx('trustUp', { pan: this.pan(e.x), rate: 1.25, gain: 0.8 });
        this.opens += 1;
        this.hud.fact('opens', this.opens);
        if (!this.causes.includes(`${e.cause} `)) {
          this.causes += `${e.cause} `;
          this.hud.fact('causes', this.causes.trim());
        }
        this.hud.fact('opened', e.cause);
        if (answersMove(e.cause) && this.lastMove && !this.answered.includes(`${this.lastMove} `)) {
          this.answered += `${this.lastMove} `;
          this.hud.fact('answered', this.answered.trim());
          this.hud.fact('answer', '');
          // Answered: its words go now, even if more of that frost is still on the ground.
          // (At once: the Warden speaks now, and a held hint would come back after its line.)
          if (this.hintId === `expedition.answer.${this.lastMove}`) this.hintT = 0;
        }
        this.ringLesson();
        break;
      }
      case 'companionCaught': {
        // Its own blow threw its Hollow: frost off the Hollow, a crack, and the page says why
        // the guard is suddenly wide.
        fx.add(FX.cold, e.x, e.y - 50, 0.5);
        fx.add(FX.land, e.x, e.y, 0.5, 90);
        ctx.sfx('broken', { pan: this.pan(e.x), rate: 1.3, gain: 0.8 });
        this.stop(0.08);
        this.caught += 1;
        this.hud.fact('caught', this.caught);
        this.teachOnce('expedition.lesson.caught');
        break;
      }
      case 'companionCalled': {
        const h = this.hollow(e.id);
        if (h) fx.add(FX.rise, h.x, h.y, 0.8, 90);
        ctx.sfx('telegraph', { gain: 0.6, rate: 0.5 });
        this.called += 1;
        this.hud.fact('called', this.called);
        if (e.carries) this.teachOnce('expedition.lesson.carrier');
        break;
      }
      case 'ringAnswered': {
        const h = this.hollow(s.wardenId);
        if (h) fx.add(FX.flare, h.x, h.y - 90, 0.6, 160);
        ctx.sfx('trustUp', { rate: 1.5 });
        this.ringsAnswered += 1;
        this.hud.fact('rings', this.ringsAnswered);
        break;
      }
      case 'wardenClosed': {
        const h = this.hollow(e.id);
        if (h && h.state !== 'kneel') {
          fx.add(FX.shut, h.x, h.y, 0.3, h.radius + 16);
          ctx.sfx('move', { pan: this.pan(h.x), rate: 0.7, gain: 0.6 });
        }
        break;
      }
      case 'wardenPhase': {
        this.ringHintOff();
        this.ringLesson();
        const h = this.hollow(s.wardenId);
        // A round is won: warm light off the Warden, never a frost ring (frost is a blow coming,
        // and none comes until its line has been read).
        if (h) {
          fx.add(FX.warm, h.x, h.y - 80, 0.7, 180);
          fx.add(FX.motes, h.x, h.y - 80, 0.9, 8);
        }
        ctx.sfx('broken', { rate: 0.7 });
        // A rising run marks the change: the ground and the light turn with it (`draw.arena`).
        ctx.sfx('rankUp', { gain: 0.5 });
        this.stop(0.12);
        this.shake(0.6);
        // A round whose Hollow carries the wick says so, called back or still standing.
        for (const o of s.hollows) if (o.carries) this.teachOnce('expedition.lesson.carrier');
        break;
      }
      case 'ringBroken': {
        const h = this.hollow(s.wardenId);
        if (h) {
          fx.add(FX.warm, h.x, h.y - 80, 0.8, 200);
          fx.add(FX.motes, h.x, h.y - 80, 1, 8);
        }
        ctx.sfx('lightReturned');
        break;
      }
      case 'shellUp': {
        const h = this.hollow(e.id);
        if (h) fx.add(FX.land, h.x, h.y, 0.5, h.radius + 40);
        ctx.sfx('stoneSkin', { rate: 0.7 });
        break;
      }
      case 'shellCrack': {
        const h = this.hollow(e.id);
        if (h) fx.add(FX.cold, h.x, h.y - 70, 0.35);
        ctx.sfx('hit', { rate: 0.6 });
        this.stop(0.06);
        break;
      }
      case 'shellBroken': {
        const h = this.hollow(e.id);
        if (h) {
          fx.add(FX.spark, h.x, h.y - 70, 0.5);
          fx.add(FX.land, h.x, h.y, 0.4, h.radius + 60);
        }
        ctx.sfx('broken', { rate: 0.85 });
        this.stop(0.1);
        this.shake(0.5);
        break;
      }
      case 'companionStilled': {
        const h = this.hollow(e.id);
        if (h) fx.add(FX.warm, h.x, h.y - 50, 0.6, 80);
        ctx.sfx('trustUp');
        break;
      }
      case 'wardenBroken':
        fx.add(FX.wash, e.x, e.y - 60, 1.4);
        fx.add(FX.motes, e.x, e.y - 80, 1.2, 10);
        ctx.sfx('wardenFreed');
        ctx.sound?.ambience(null);
        ctx.music(s.stage.ground === 'finale' ? 'finale' : 'meadow');
        this.stop(0.25);
        this.shake(1);
        if (s.stage.destination === 'ringworks') {
          this.freeIn = this.ctx.settings.reducedMotion ? 0.01 : 0.7;
        } else {
          // A region's Warden: the ground mends outward from where it fell (`./mend`).
          gladeFall(this.glade);
          this.fallAt.x = this.view.mendX = e.x;
          this.fallAt.y = this.view.mendY = e.y;
          this.draw.mend.place(s, e.x, e.y);
        }
        this.warmTo = 1;
        this.focusX = e.x;
        this.focusY = e.y;
        this.focusT = 2.2;
        this.view.over = true;
        // Walked again, the ring is at home already: nothing breaks and nothing is taken.
        this.banner(line(this.again ? 'ui.stage.wardenAgain' : 'ui.stage.wardenBroken'), '', 2.6);
        // The ring is yours to carry home (the Cinder Steps give theirs back; the Ringworks
        // ends on the ember).
        if (
          !this.again &&
          WARDEN_DEFS[e.warden].ending !== 'ringReturn' &&
          s.stage.ground !== 'finale'
        ) {
          this.view.ringX = e.x;
          this.view.ringY = e.y;
          this.ringWait = RING_WAIT;
          this.tookRing = true;
        }
        break;
      case 'ringReturned': {
        const h = this.hollow(e.id);
        if (h) {
          fx.add(FX.wash, h.x, h.y - 40, 1.2);
          fx.add(FX.warm, h.x, h.y - 40, 0.8, 140);
        }
        ctx.sfx('befriended');
        break;
      }
      case 'choice':
        this.phase = 'choice';
        this.phaseT = 0;
        this.choiceHold = 0;
        break;
      case 'say':
        this.say(e.id, e.warden);
        break;
      case 'hint':
        // "Eat a berry" waits until eating one would not waste it.
        if (e.id === 'hint.eat' && t.flame > t.maxFlame - TRAVELLER.berry.flame)
          this.eatOwed = true;
        else if (e.id === 'hint.eat') this.eatLesson();
        else if (hintStale(e.id, s)) {
          // Nothing on the page to point at yet (no frost on the ground, no Flit risen): it
          // waits for its subject.
          this.owedId = e.id;
        } else if (this.hintT > 0 && this.hintId === 'expedition.slot.dimmed' && !this.pendId) {
          // A dimmed blessing has just said why (said once a stage): a lesson from the fight
          // waits its turn, and not for long.
          this.pendId = e.id;
          if (this.hintT > DIMMED_HOLD) this.hintT = DIMMED_HOLD;
        } else if (this.hud.captionLeft > 0 && !this.pendId) {
          // The Warden is speaking: the glade's lesson waits for its words to clear.
          this.pendId = e.id;
          if (!this.taught.includes(`${e.id} `)) this.taught += `${e.id} `;
        } else {
          if (!this.taught.includes(`${e.id} `)) this.taught += `${e.id} `;
          this.hint(e.id, this.hintLine(e.id), HINT_SECONDS);
        }
        break;
      case 'stageCleared': {
        ctx.sfx('stageClear');
        ctx.sound?.ambience(null);
        this.warmTo = 1;
        if (!this.view.freed && this.freeIn <= 0 && this.glade.phase === 'fight') {
          // A glade with no Warden: the colour comes back here too, under a wash of light.
          fx.add(FX.wash, t.x, t.y - 60, 1.2);
          fx.add(FX.motes, t.x, t.y - 80, 1, 8);
          ctx.music('meadow');
          this.freeIn = ctx.settings.reducedMotion ? 0.01 : 0.45;
        }
        const region = s.wardenId >= 0 && s.stage.destination !== 'ringworks';
        this.banner(
          region && !this.again
            ? line('ui.stage.regionFreed', { region: line(regionName(s.stage.destination)) })
            : line('ui.stage.cleared'),
          '',
          2.8,
        );
        break;
      }
      case 'exitReached':
        ctx.sfx('pageTurn');
        this.phase = 'leave';
        this.phaseT = 0;
        break;
      case 'fell':
        ctx.sfx('fall');
        ctx.music(null);
        ctx.sound?.ambience(null);
        this.phase = 'fall';
        this.phaseT = 0;
        this.banner(line('ui.fall.title'), line('expedition.fall.body'), 99);
        break;
    }
  }

  /**
   * Where a Warden's line stands: the top third, under the strip, unless the Warden, the
   * traveller or a frost mark of the Warden's is up there and the foot of the page is clear
   * (or holds only the Warden, never the traveller).
   */
  private sayTop(): boolean {
    // The banner of a region waking stands in the top third too.
    const top = Math.max(this.sayBand(SAY_TOP, SAY_BOTTOM), this.bannerT > 0 ? 1 : 0);
    if (top === 0) return true;
    const k = this.hud.keep;
    // With the hands on the page the line stands lower, between them.
    const foot = k.lw > 0 || k.rw > 0 ? SAY_FOOT_PHONE : SAY_FOOT;
    const low = this.sayBand(foot, foot + SAY_FOOT_TALL);
    // Both taken: it covers the lesser thing (the Warden before its frost, never the traveller).
    return top < low;
  }

  /**
   * What stands in a band of the page a line could take: 0 nothing, 1 the Warden, 2 a frost
   * mark, 3 the traveller.
   */
  private sayBand(y0: number, y1: number): number {
    const t = this.s.traveller;
    if (this.inBand(t.x, t.y - 60, 80, 90, y0, y1)) return 3;
    for (let i = 0; i < this.tgN; i++) {
      if (this.inBand(this.tgX[i]!, this.tgY[i]!, this.tgR[i]!, this.tgR[i]! * 0.6, y0, y1))
        return 2;
    }
    const w = this.s.wardenId >= 0 ? this.hollow(this.s.wardenId) : null;
    if (w) {
      const tall = drawnTall(w);
      // Its gold name stands over its head: a line never covers that either.
      if (this.inBand(w.x, w.y - tall / 2 - 50, w.radius + 40, tall / 2 + 50, y0, y1)) return 1;
    }
    return 0;
  }

  /** A world box (centre, half sizes) touches a band of the page a line could stand in. */
  private inBand(x: number, y: number, hw: number, hh: number, y0: number, y1: number): boolean {
    const sx = x - this.camX;
    const sy = y - this.camY;
    return (
      sx + hw > VIEW_W / 2 - SAY_HALF &&
      sx - hw < VIEW_W / 2 + SAY_HALF &&
      sy + hh > y0 &&
      sy - hh < y1
    );
  }

  /** Give a mark the way the swing went (the traveller's facing, as a unit vector). */
  private swept(m: { dx: number; dy: number }): void {
    const t = this.s.traveller;
    const d = Math.hypot(t.fx, t.fy) || 1;
    m.dx = t.fx / d;
    m.dy = t.fy / d;
  }

  private say(id: string, warden: keyof typeof WARDEN_DEFS): void {
    const hud = this.hud;
    const round = id.includes('.phase') || id.includes('.ring.') || id.endsWith('.all');
    // A round's line is never talked over; anything else gives way to a newer line.
    if (!round && this.sayHeld && hud.captionLeft > 0 && !id.endsWith('.after')) return;
    // A line said in the fight is short and is up for a set time (`WARDEN_RULES.lineSeconds`):
    // it never stops the fight, and the rules start no move until a round's line has gone.
    let seconds: number = WARDEN_RULES.lineSeconds;
    if (id.endsWith('.before')) seconds = INTRO_SECONDS + 0.6;
    else if (id.includes('.ring.') || id.endsWith('.all')) seconds = WARDEN_RULES.ringLineSeconds;
    else if (id.endsWith('.after') || id.endsWith('.returned')) seconds = 4;
    this.sayHeld = round;
    hud.caption(line(`warden.${warden}.name`), line(id), seconds, this.sayTop());
    hud.fact('sayId', id);
    this.sayAtTop = this.sayTop();
    this.sayMoved = false;
    if (id.endsWith('.before')) {
      const name = line(`companion.${warden}.name`);
      this.pDown = line('expedition.companion.down', { name });
      this.pRefuses = line('expedition.companion.refuses', { name });
      this.pStands = line('expedition.companion.stands', { name });
      this.pLured = line('expedition.companion.lured', { name });
      this.pThrown = line('expedition.companion.thrown', { name });
      this.pCarries = line('expedition.companion.carries', { name });
      this.hud.downName(this.pDown);
      // Its way of fighting, said once as the fight opens (where the glade has no words for it).
      const lesson = WARDEN_LESSON[warden];
      if (lesson) this.teachOnce(lesson);
      const h = this.hollow(this.s.wardenId);
      this.ctx.music(this.s.stage.ground === 'finale' ? 'finale' : 'warden');
      if (h) {
        this.focusX = h.x;
        this.focusY = h.y;
        this.focusT = INTRO_SECONDS;
      }
      this.phase = 'intro';
      this.phaseT = INTRO_SECONDS;
    }
  }

  /**
   * A thing met for the first time says what it is, once, as it appears: a region's twist, a
   * new kind of Hollow, a Warden's way of fighting. Only where the journey first shows it (a
   * region's first glade, a Warden's own), and after whatever the prompt is saying now.
   */
  private teachOnce(id: string): void {
    if (this.taught.includes(id)) return;
    this.taught += `${id} `;
    // A lesson is for the region that first shows its subject: on later roads the strip and
    // the chip carry the reminder, and the words are not said again.
    const home = LESSON_HOME[id];
    if (home && home !== this.s.stage.destination) return;
    if (this.hintT <= 0 && this.hud.captionLeft <= 0)
      this.hint(id, this.hintLine(id), HINT_SECONDS);
    else if (!this.pendId) this.pendId = id;
    else this.pendNext = id;
  }

  private hint(id: string, text: string, seconds: number): void {
    this.hintId = id;
    this.hintText = text;
    this.hintT = seconds;
    this.ctx.sfx('chip', { gain: 0.5 });
  }

  private hintLine(id: string): string {
    let action: Action = 'interact';
    if (
      id === 'hint.sidestep' ||
      id === CHARGE_LESSON ||
      id.startsWith('expedition.hurt.') ||
      id.startsWith('expedition.answer.')
    )
      action = 'sidestep';
    else if (id === 'hint.eat') action = 'eat';
    else if (id === 'hint.bramble') {
      // Only name a key that holds Gale Step: without it, say how to get past instead.
      const gale = this.slotAction('galeStep');
      if (!gale) return line('expedition.hint.bramble.none');
      action = gale;
    }
    return line(id, { key: keyText(this.ctx, action) });
  }

  /** A companion of the Warden's stands and can be struck or thrown. */
  private companionUp(): boolean {
    for (const h of this.s.hollows) {
      if (h.companion && !h.broken && h.state !== 'still' && h.state !== 'rising') return true;
    }
    return false;
  }

  /** A companion standing in a Warden's blow that is on the ground now (the blow will throw it). */
  private lured(h: Hollow): boolean {
    if (h.state === 'stagger' || h.state === 'rising') return false;
    for (const tg of this.s.telegraphs) {
      if (tg.t < 0 || tg.damage <= 0 || !answerLesson(tg.attack)) continue;
      if (pointInShape(tg.shape, h.x, h.y)) return true;
    }
    return false;
  }

  /**
   * The Ringwright's ring is one whose blessing is in hand: say which key cracks it. Said when
   * that ring's round begins and when its guard opens, until the line has been on the page long
   * enough to read (a Warden's words, a low flame and frost all come before it) or a ring has
   * been cracked that way. The slot itself lights for every such opening (`hud.sync`).
   */
  private ringLesson(): void {
    const s = this.s;
    const w = s.wardenId >= 0 ? this.hollow(s.wardenId) : null;
    const b = w?.boss;
    if (!b || this.ringsAnswered > 0 || this.ringRead >= RING_READ) return;
    if (b.phase >= b.phases - 1) return;
    const ring = WARDEN_DEFS[b.warden].phases[b.phase]?.ring;
    if (!ring) return;
    const slots = s.traveller.slots;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      if (!slot || BLESSING_META[slot.blessing].element !== ring) continue;
      const action = SLOT_ACTIONS[i];
      if (!action) return;
      const name = line(`blessing.${slot.blessing}.name`);
      const text = line(RING_LESSON, { name, key: keyText(this.ctx, action) });
      this.hint(RING_LESSON, text, 5);
      return;
    }
  }

  /** The line names one ring's blessing: it goes when that ring does. */
  private ringHintOff(): void {
    if (this.hintId === RING_LESSON) this.hintT = 0;
  }

  /** The key that casts `blessing`, or null when it is not carried. */
  private slotAction(blessing: BlessingId): Action | null {
    const slots = this.s.traveller.slots;
    for (let i = 0; i < slots.length; i++) {
      if (slots[i]?.blessing === blessing) return SLOT_ACTIONS[i] ?? null;
    }
    return null;
  }

  // ---- camera ----

  private target(): void {
    const s = this.s;
    const t = s.traveller;
    let x = t.x + t.fx * 70;
    let y = t.y + t.fy * 40 - 40;
    const friend = this.friend;
    if (friend) {
      // The traveller and the creature, both on the page: the middle of the two, as far as the
      // traveller stays clear of the page's edges and its top and bottom rows.
      x = Math.max(t.x - PAIR_X, Math.min(t.x + PAIR_X, (t.x + friend.creatureX) / 2));
      y = Math.max(
        t.y - PAIR_UP,
        Math.min(t.y + PAIR_DOWN, (t.y + friend.creatureY) / 2 - (friend.done ? PAIR_DONE : 70)),
      );
      // A creature up the page from the traveller keeps its head and its thought clear of the
      // prompt and the trust bar, as far as the traveller stays off the foot of the page.
      y = Math.max(t.y - PAIR_FLOOR, Math.min(y, friend.creatureY - PAIR_FEET));
      const maxX = Math.max(-160, s.stage.width - VIEW_W + 160);
      const maxY = Math.max(-TOP_ROOM, s.stage.height - VIEW_H + 150);
      this.focusX2 = Math.max(-160, Math.min(maxX, x - VIEW_W / 2));
      this.focusY2 = Math.max(-TOP_ROOM, Math.min(maxY, y - VIEW_H / 2));
      return;
    }
    if (this.focusT > 0) {
      // Look toward what is speaking, without losing the traveller.
      x = (x + this.focusX) / 2;
      y = (y + this.focusY) / 2;
    }
    // A Warden above the traveller is never lost under the top of the HUD: the camera rises to
    // keep its head and name in view, as far as it can while the traveller stays clear of the
    // bottom bar.
    const w = s.wardenId >= 0 ? this.hollow(s.wardenId) : null;
    if (w?.boss && w.state !== 'kneel') {
      const head = w.y - drawnTall(w) - WARDEN_HEAD_ROOM;
      const lowest = t.y - VIEW_H / 2 + HERO_FLOOR;
      y = Math.min(y, Math.max(lowest, head + VIEW_H / 2));
      // And one below the traveller is never lost under the hands and the prompt.
      const foot = w.y + FOE_FOOT_ROOM;
      const highest = t.y + VIEW_H / 2 - HERO_CEILING;
      if (foot > y + VIEW_H / 2) y = Math.min(highest, foot - VIEW_H / 2);
    } else {
      // The nearest Hollow in the fight stays clear of the HUD too: its head under the top
      // chips, its feet over the prompt and the hands at the bottom (as far as the traveller
      // allows: the traveller always stays in the clear band itself).
      const near = this.nearestFoe();
      if (near) {
        const head = near.y - drawnTall(near) - FOE_HEAD_ROOM;
        const foot = near.y + FOE_FOOT_ROOM;
        const lowest = t.y - VIEW_H / 2 + HERO_FLOOR;
        const highest = t.y + VIEW_H / 2 - HERO_CEILING;
        if (head < y - VIEW_H / 2) y = Math.max(lowest, head + VIEW_H / 2);
        else if (foot > y + VIEW_H / 2) y = Math.min(highest, foot - VIEW_H / 2);
      }
    }
    if (s.status === 'cleared') {
      // The ones given back stand clear of the hands at the foot of the page, as far as the
      // traveller allows.
      const highest = t.y + VIEW_H / 2 - HERO_CEILING;
      for (const h of s.hollows) {
        if (!h.boss && !h.companion) continue;
        if (Math.abs(h.x - x) > VIEW_W / 2 || Math.abs(h.y - t.y) > VIEW_H * 0.6) continue;
        const foot = h.y + FOE_FOOT_ROOM;
        if (foot > y + VIEW_H / 2) y = Math.min(highest, foot - VIEW_H / 2);
      }
    }
    const maxX = Math.max(-160, s.stage.width - VIEW_W + 160);
    const maxY = Math.max(-TOP_ROOM, s.stage.height - VIEW_H + 150);
    this.focusX2 = Math.max(-160, Math.min(maxX, x - VIEW_W / 2));
    this.focusY2 = Math.max(-TOP_ROOM, Math.min(maxY, y - VIEW_H / 2));
  }
  private focusX2 = 0;
  private focusY2 = 0;

  /** The nearest Hollow still in the fight within a screen's reach of the traveller, or null. */
  private nearestFoe(): Hollow | null {
    const t = this.s.traveller;
    let best: Hollow | null = null;
    let bestD = FOE_FRAME_REACH * FOE_FRAME_REACH;
    for (const h of this.s.hollows) {
      if (h.broken || h.state === 'still' || h.state === 'warmed' || h.state === 'kneel') continue;
      const d = (h.x - t.x) * (h.x - t.x) + (h.y - t.y) * (h.y - t.y);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  private snap(): void {
    this.target();
    this.camX = this.camPX = this.focusX2;
    this.camY = this.camPY = this.focusY2;
  }

  private follow(dt: number): void {
    this.target();
    const k = 1 - Math.exp(-dt * 5);
    this.camX += (this.focusX2 - this.camX) * k;
    this.camY += (this.focusY2 - this.camY) * k;
  }

  // ---- HUD ----

  private syncHud(dt: number): void {
    const s = this.s;
    const t = s.traveller;
    const hud = this.hud;
    const boss = s.wardenId >= 0 ? this.hollow(s.wardenId) : null;
    hud.sync(s, boss, dt);
    hud.touchKeep(dt);
    // The ring on the ground is on the prompt too: the bar under the words fills with the hold.
    hud.hold(
      this.phase === 'choice'
        ? this.view.choice
        : s.status === 'ringReturn'
          ? this.view.ringHold
          : t.holdProgress,
    );
    hud.fact('status', s.status);
    hud.fact('scene', this.phase);
    hud.fact('glade', this.glade.phase);

    let live = 0;
    for (const h of s.hollows) {
      if (!h.broken && h.state !== 'still' && h.state !== 'kneel' && h.state !== 'warmed') live++;
    }
    if (live !== this.liveShown) {
      this.liveShown = live;
      hud.fact('hollows', live);
    }
    let shown = 0;
    let attack = '';
    for (const tg of s.telegraphs) {
      if (tg.t < 0) continue;
      shown++;
      if (!attack) attack = tg.attack;
    }
    if (shown !== this.tgShown) {
      this.tgShown = shown;
      hud.fact('telegraphs', shown);
    }
    // What the first wind-up on the ground is (a test reads it; `fact` writes only on change).
    hud.fact('attack', attack);
    const flame = Math.ceil(t.flame);
    if (flame !== this.flameShown) {
      this.flameShown = flame;
      hud.fact('flame', flame);
    }
    const face = t.fx < 0 ? 'left' : 'right';
    if (face !== this.faceShown) {
      this.faceShown = face;
      hud.fact('face', face);
    }
    const qx = Math.round(t.x / 10);
    const qy = Math.round(t.y / 10);
    if (qx !== this.txShown || qy !== this.tyShown) {
      this.txShown = qx;
      this.tyShown = qy;
      hud.fact('tx', qx * 10);
      hud.fact('ty', qy * 10);
    }
    // Things left to gather here, and the nearest one (for tests and the dev bot).
    let left = 0;
    let near: (typeof s.nodes)[number] | null = null;
    let nearD = Number.POSITIVE_INFINITY;
    for (const n of s.nodes) {
      if (n.taken) continue;
      left++;
      const d = (n.x - t.x) * (n.x - t.x) + (n.y - t.y) * (n.y - t.y);
      if (d < nearD) {
        nearD = d;
        near = n;
      }
    }
    hud.fact('nodes', left);
    if (near) {
      hud.fact('nodex', Math.round(near.x / 10) * 10);
      hud.fact('nodey', Math.round(near.y / 10) * 10);
    }

    // The way on: gold once it is open; an arrow when it is off the page.
    // (Not while a creature is coming: the befriending is here, and home follows it.)
    const open = (s.status === 'cleared' || s.status === 'left') && !this.gladeOn;
    this.view.exitOpen = open;
    const ex = s.stage.exit;
    const dExit = Math.hypot(t.x - ex.x, t.y - ex.y);
    const mark = open ? ex : s.status === 'active' ? s.pathMarker : null;
    let arrow = false;
    if (mark && this.phase === 'play') {
      const sx = mark.x - this.camX;
      const sy = mark.y - this.camY;
      // Under a thumb (the touch controls in a bottom corner) counts as off the page.
      if (
        sx < 40 ||
        sx > VIEW_W - 40 ||
        sy < 150 ||
        sy > VIEW_H - 220 ||
        this.underThumb(sx, sy, 60)
      ) {
        const cx = VIEW_W / 2;
        const cy = VIEW_H / 2 - 30;
        const a = Math.atan2(sy - cy, sx - cx);
        const k = Math.min(
          (VIEW_W / 2 - 110) / Math.max(0.001, Math.abs(Math.cos(a))),
          (VIEW_H / 2 - 250) / Math.max(0.001, Math.abs(Math.sin(a))),
        );
        const px = cx + Math.cos(a) * k;
        const py = cy + Math.sin(a) * k;
        this.clearOfThumbs(px, py);
        const ax = ARROW_AT.x;
        const ay = ARROW_AT.y;
        // Moved off the edge, it still points at the marker from where it now stands.
        hud.point(true, ax, ay, ax === px && ay === py ? a : Math.atan2(sy - ay, sx - ax));
        arrow = true;
      } else if (s.objective.id === 'followPath' || s.objective.id === 'wayOpen') {
        // On the page but a walk away: the arrow stands by the traveller and points the way.
        if (Math.hypot(mark.x - t.x, mark.y - t.y) > ARROW_FAR) {
          // Round a wall, not through it: the arrow points down the way the feet can take.
          wayToward(s, t.x, t.y, mark.x, mark.y, WAY);
          const dx = WAY.x - t.x;
          const dy = WAY.y - t.y;
          const d = Math.max(1, Math.hypot(dx, dy));
          const px = t.x - this.camX + (dx / d) * 130;
          const py = t.y - this.camY - 50 + (dy / d) * 130;
          this.clearOfThumbs(px, py);
          hud.point(true, ARROW_AT.x, ARROW_AT.y, Math.atan2(dy, dx));
          arrow = true;
        }
      }
    }
    if (!arrow) hud.point(false);

    // The Warden wears its name in gold while its ring holds: that one is the goal.
    if (boss?.boss && boss.state !== 'kneel' && s.status === 'active' && this.phase === 'play') {
      const tall = drawnTall(boss);
      const gx = Math.max(150, Math.min(VIEW_W - 150, boss.x - this.camX));
      const gy = Math.max(250, Math.min(VIEW_H - 330, boss.y - this.camY - tall - 78));
      // Its line, standing at the top, carries its name too: the tag gives way under the plate.
      const under =
        hud.captionLeft > 0 &&
        this.sayAtTop &&
        gy > SAY_TOP - 60 &&
        gy < SAY_BOTTOM + 30 &&
        Math.abs(gx - VIEW_W / 2) < SAY_HALF + 120;
      hud.goal(!under, gx, gy);
    } else hud.goal(false);
    // A stilled companion says it is out of the fight, for as long as the fight lasts.
    let down: Hollow | null = null;
    if (s.status === 'active' && this.phase === 'play') {
      // The same plain grey word says a companion that will not strike: it is no threat either.
      const mood = companionMood(s);
      const refuses = mood === 'refuses';
      let lured = 0;
      for (const h of s.hollows) {
        if (!h.companion) continue;
        if (h.state === 'still' || (refuses && !h.broken)) {
          down = h;
          hud.downName(h.state === 'still' ? this.pDown : this.pRefuses);
        } else if (mood === 'free' && !h.broken && h.state !== 'rising') {
          // Standing, it wears its name; and says so when the Warden's frost is on it, when
          // it has been thrown, and when it carries the wick.
          const inFrost = this.lured(h);
          if (inFrost) lured = 1;
          const text = inFrost
            ? this.pLured
            : h.state === 'stagger'
              ? this.pThrown
              : h.carries
                ? this.pCarries
                : this.pStands;
          // On a phone the plain name is left off: only what changes the fight is said.
          if (text !== this.pStands || (hud.keep.lw <= 0 && hud.keep.rw <= 0)) {
            down = h;
            hud.downName(text);
          }
        }
      }
      hud.fact('lured', lured);
    }
    // A line gives way once if the fight comes under it (it does not go back and forth).
    if (!this.sayMoved && hud.captionLeft > 0 && this.sayTop() !== this.sayAtTop) {
      this.sayMoved = true;
      this.sayAtTop = !this.sayAtTop;
      hud.captionPlace(this.sayAtTop);
    }
    if (down) {
      const sx = down.x - this.camX;
      const sy = down.y - this.camY - 150 * (down.scale || 1) * 0.8;
      if (sx > 80 && sx < VIEW_W - 80 && sy > 240 && sy < VIEW_H - 300) hud.down(true, sx, sy);
      else hud.down(false);
    } else hud.down(false);
    // An empty pack is said once, the first time it happens here.
    if (!this.packEmptySaid && !t.nextEat && !t.eating && s.status === 'active' && this.started) {
      this.packEmptySaid = true;
      hud.packNote(line('expedition.pack.empty'), 4);
    }
    if (t.nextEat) this.started = true;
    if (t.target !== this.targetShown) {
      this.targetShown = t.target;
      hud.fact('target', t.target);
    }

    const device = this.ctx.input.lastDevice;
    if (device !== this.device) {
      this.device = device;
      const key = keyText(this.ctx, 'interact');
      this.pChoice = line('expedition.choice.prompt', { key });
      this.pRing = line('prompt.returnRing', { key });
      for (const id of Object.keys(RESOURCE_NAMES) as ResourceId[]) {
        // The key stays a slot: the prompt puts the key's own glyph there.
        this.pGather[id] = line('expedition.prompt.gather', {
          key: '{key}',
          what: RESOURCE_NAMES[id][1],
        });
      }
      this.pRingTaken = line('expedition.ring.taken');
      this.pShut = line(this.hasWarden ? 'expedition.exit.warden' : 'expedition.exit.notYet');
      this.pWait = line('expedition.exit.gather');
      this.pLight = line('expedition.prompt.light', { key: '{key}' });
      this.pBank = line('expedition.prompt.bank', { key: '{key}' });
      this.pGate = line(
        this.s.stage.edge === 'works' ? 'expedition.exit.door' : 'expedition.exit.lamps',
      );
      this.pMending = line('befriend.prompt.mending');
      this.pNextMeadow = line('expedition.next.meadow');
      this.pNextOn = line('expedition.next.on');
      this.pStrike = line(
        device === 'keyboard' || device === 'mouse'
          ? 'expedition.lesson.strike.mouse'
          : 'expedition.lesson.strike',
      );
      this.pLowEat = line('expedition.low.eat', { key: keyText(this.ctx, 'eat') });
      this.pLowDrink = line('expedition.low.drink', { key: keyText(this.ctx, 'eat') });
      this.pLowHome = line('expedition.low.home', { key: keyText(this.ctx, 'pause') });
      // A lesson on the page names a key too.
      if (
        this.hintT > 0 &&
        (this.hintId.startsWith('hint.') ||
          this.hintId === CHARGE_LESSON ||
          this.hintId.startsWith('expedition.hurt.'))
      ) {
        this.hintText = this.hintLine(this.hintId);
      }
    }
    // One prompt: what your hands can do here, then why the way is shut, then a lesson.
    if (this.gladeOn) {
      // The fight is over and nothing is asked: say so, while the ground mends.
      hud.prompt('glade.mending', null, this.pMending, 'lantern');
      return;
    }
    if (this.phase === 'choice') {
      if (this.phaseT > 2.5) {
        hud.prompt('choice', null, this.pChoice, 'lantern');
      } else hud.prompt(null);
      return;
    }
    if (this.phase !== 'play') {
      hud.prompt(null);
      return;
    }
    if (s.status === 'ringReturn') {
      hud.prompt('returnRing', null, this.pRing, 'lantern');
      return;
    }
    // Frost on the ground comes first; then a low flame; then what your hands can take; then
    // how to strike; then a lesson.
    const frost = shown > 0 && this.hintT > 0 && this.hintId === 'hint.sidestep';
    if (this.low && !frost && t.nextEat) {
      // Said for as long as it is true: the flame is low and there is food in the pack.
      const drink = t.nextEat === 'tonic';
      hud.prompt(
        drink ? 'low.drink' : 'low.eat',
        null,
        drink ? this.pLowDrink : this.pLowEat,
        'lantern',
      );
      return;
    }
    // A Warden fight is no time to be offered fibre: the hold still works, it is just not said.
    const guard = wardenGuard(s);
    const reach = gatherOffered(guard) ? GATHER.reach : 0;
    // With a lamp and a gather spot both in reach the hold takes the nearer (the rule): the
    // prompt names that one, so what is offered is what the hold will do.
    const lamps = s.stage.stones;
    const lampsLive = lamps && (s.status === 'active' || s.status === 'cleared');
    let lampD = Number.POSITIVE_INFINITY;
    if (lampsLive) {
      for (let i = 0; i < lamps.length; i++) {
        if (s.stones[i]?.lit || this.spentPlate(i)) continue;
        const d = Math.hypot(lamps[i]!.x - t.x, lamps[i]!.y - t.y);
        if (d <= GATHER.reach && d < lampD) lampD = d;
      }
    }
    for (const n of s.nodes) {
      const d = Math.hypot(n.x - t.x, n.y - t.y);
      if (n.taken || d > reach || d >= lampD) continue;
      hud.prompt('gather', 'interact', this.pGather[n.resource] ?? '', 'lantern');
      return;
    }
    // A lamp to light, at hand: the same hold.
    if (lamps && lampsLive) {
      for (let i = 0; i < lamps.length; i++) {
        const st = lamps[i]!;
        if (s.stones[i]?.lit || Math.hypot(st.x - t.x, st.y - t.y) > GATHER.reach) continue;
        if (this.spentPlate(i)) continue;
        // Lit out of turn, they have just gone out: the rule stands here before the offer.
        if (this.hintT > 0 && this.hintId === 'expedition.order.wrong') break;
        // A kiln's plate is not a lamp: the hold banks the kiln, and the words say so.
        const bank = st.skin === 'kilnPlate';
        hud.prompt(bank ? 'bank' : 'light', 'interact', bank ? this.pBank : this.pLight, 'lantern');
        return;
      }
      // A shut hedge, stood at: what opens it.
      const gates = s.stage.gates;
      if (gates) {
        for (let i = 0; i < gates.length; i++) {
          const g = gates[i]!.wall;
          if ((s.gates[i]?.open ?? 1) > 0) continue;
          if (t.x < g.x - 70 || t.x > g.x + g.w + 70 || t.y < g.y - 70 || t.y > g.y + g.h + 70)
            continue;
          hud.prompt('gateShut', null, this.pGate);
          return;
        }
      }
    }
    if (dExit < 200 && !this.gladeOn) {
      if (s.status === 'active') {
        hud.prompt('exitShut', null, this.pShut);
        return;
      }
      if (s.status === 'cleared' && !s.exitArmed) {
        hud.prompt('exitGather', null, this.pWait);
        return;
      }
    }
    if (this.lowT > 0 && !frost) {
      hud.prompt('low.home', null, this.pLowHome, 'lantern');
    } else if (this.teach && !this.struck && live > 0 && !frost) {
      hud.prompt('lesson.strike', 'strike', this.pStrike, 'lantern');
    } else if (this.hintT > 0 && hud.captionLeft <= 0) {
      hud.prompt(this.hintId, null, this.hintText);
      if (this.hintId === RING_LESSON) this.ringRead += dt;
    } else if (s.status === 'cleared' && this.bannerT <= 0 && hud.captionLeft <= 0) {
      // Won, and nothing else to say: what to do next, for as long as it is true.
      hud.prompt('next', null, this.hasWarden ? this.pNextMeadow : this.pNextOn, 'lantern');
    } else hud.prompt(null);
  }

  /** A frame point lies under the touch controls (a bottom corner, or any one box) within `margin`. */
  private underThumb(x: number, y: number, margin: number): boolean {
    const k = this.hud.keep;
    if (k.lw > 0 && x < k.lw + margin && y > VIEW_H - k.lh - margin) return true;
    if (k.rw > 0 && x > VIEW_W - k.rw - margin && y > VIEW_H - k.rh - margin) return true;
    const b = k.boxes;
    for (let i = 0; i < 16; i += 4) {
      if (
        b[i + 2]! > b[i]! &&
        x > b[i]! - margin &&
        x < b[i + 2]! + margin &&
        y > b[i + 1]! - margin &&
        y < b[i + 3]! + margin
      )
        return true;
    }
    return false;
  }

  /**
   * The arrow's place, moved clear of every touch control (the buttons, Use in its own place,
   * the stick, pause) when it would sit on one: it steps toward the middle of the page, where
   * nothing is, until it is free. Writes `ARROW_AT`.
   */
  private clearOfThumbs(x: number, y: number): void {
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2 - 30;
    const d = Math.hypot(cx - x, cy - y);
    let ax = x;
    let ay = y;
    if (d > 1) {
      const ux = (cx - x) / d;
      const uy = (cy - y) / d;
      for (let at = 0; at < d && this.underThumb(ax, ay, ARROW_CLEAR); at += 24) {
        ax = x + ux * (at + 24);
        ay = y + uy * (at + 24);
      }
    }
    ARROW_AT.x = ax;
    ARROW_AT.y = ay;
  }

  private get hasWarden(): boolean {
    return this.s.stage.ground !== 'glade';
  }

  // ---- render ----

  render(
    frame: Parameters<NonNullable<GameScene['render']>>[0],
    camera: Camera,
    alpha: number,
  ): void {
    const stage = this.ctx.art?.stage;
    if (!this.camera) {
      this.camera = camera;
      this.camWas.x = camera.x;
      this.camWas.y = camera.y;
      this.camWas.zoom = camera.zoom;
    }
    if (!stage) {
      frame.clear(0.16, 0.14, 0.2);
      return;
    }
    const a = this.phase === 'done' ? 1 : alpha;
    let x = this.camPX + (this.camX - this.camPX) * a;
    let y = this.camPY + (this.camY - this.camPY) * a;
    if (this.trauma > 0) {
      const k = this.trauma * this.trauma * 16;
      x += Math.sin(stage.time * 71) * k;
      y += Math.cos(stage.time * 59) * k;
    }
    camera.x = Math.round(x);
    camera.y = Math.round(y);
    camera.zoom = 1;
    stage.begin(
      camera,
      AMBIENT.blight,
      this.s.stage.ground === 'finale' ? AMBIENT.dusk : AMBIENT.gold,
      this.view.warm,
    );
    this.draw.draw(stage, a, this.view);
    const friend = this.friend;
    if (friend) {
      const calm = stage.reducedMotion;
      friend.draw(
        stage,
        a,
        this.draw.tx,
        this.draw.ty,
        ringDrawn(this.glade, calm),
        steppedOut(this.glade, calm),
      );
    }
    this.fx.draw(stage, this.draw.tx + this.s.traveller.fx * 18, this.draw.ty - 58);
    // A blow is a breath of frost over the page: brief, thin, and the traveller shows through.
    if (this.hurtFlash > 0) {
      stage.fx.wash(PALETTE.frost, this.hurtFlash * (stage.reducedMotion ? 0.07 : 0.14));
    }
    stage.end(frame);
  }
}

export function createScene(ctx: GameCtx, params: SceneParams['expedition']): GameScene {
  void ctx;
  return new ExpeditionScene(params);
}

export { spriteOf };
