/**
 * Making a friend: the freed creature, on its own ground, and reading it. Played where the
 * Warden fell (D-064): the expedition scene hosts this once the glade has mended and the ring
 * has brought the creature, and lends it the traveller's feet, the ground's collision and the
 * camera. The rules (`rules/befriend`) own the looks and what an offer is worth; this is the
 * traveller's hand, the page (prompt, trust, reason), and the picture of what the creature is
 * doing. Everything shown (which way it faces, the thought over its head, the word on the chip,
 * the prompt and the ring) is read from one view of the look (`viewBefriend`), filled once per
 * step, so none of it can lag the rest.
 *
 * - Arriving: a ring of warm light draws itself on the ground, closes, and the creature steps
 *   out of it. The prompt says to watch; the traveller may walk; nothing is counted yet.
 * - Curious (gold): it perks up with a chime, faces you, a berry in its thought (an open hand
 *   when the pack is empty: a berry is never drawn that the traveller does not have). One gold
 *   ring on the ground: stand inside it and tap Use. Its solid part runs down with the look.
 * - Looking away (paper and ink): three dots count down. Stand still.
 * - Startled (paper and ink): an ink "!" and a hop back. Stand still; it settles.
 * - Glad (gold): hearts. It chews.
 *
 * One prompt at a time says the same thing in words, the trust bar moves on every beat with
 * the reason beside it, and it cannot be failed. The berries are the ones in the pack
 * (`flow.berries()`): one leaves it only when the creature takes it (or it is set down); with
 * none the hand is held out empty, and the page says on arrival that a hand works too.
 *
 * The line beside the bar is kept true (`./why`): a number in it is what the bar just moved by,
 * a line goes when what it is about is over, and standing still shows as the bar creeping and
 * a line with no number, never beside a press.
 *
 * On touch the Use button is dimmed while a tap would not be taken (it is lit only with the
 * "offer" prompt), so on arrival it is plainly not yet live.
 *
 * Anything held when the creature steps out (a stick, the Use key) is ignored until it is let go.
 *
 * When the creature trusts you the naming plate and the hearts stay until the traveller says
 * "Walk home together" (interact, confirm, or a click); nothing leaves the page on a timer.
 *
 * Dev only: `?bot=1` plays it attentively; `?seed=` fixes the looks; `?berries=` fills the
 * pack shown here (the flow still charges no more than the real pack holds).
 */
import { h } from '@thunderclap-engine/engine/ui';
import { effects, PALETTE, type SpriteOpts, type Stage } from '../../art';
import { BEFRIEND, BEFRIEND_RULES, type Temperament } from '../../content/befriend';
import { line } from '../../content/lines';
import { keeperName } from '../../content/lines/ui';
import type { GameCtx } from '../../game/ctx';
import { ensureSceneCss } from '../../game/scene-css';
import {
  type BefriendInput,
  type BefriendState,
  createBefriend,
  createBefriendView,
  inReach,
  stepBefriend,
  takes,
  trustPercent,
  usedTo,
  viewBefriend,
} from '../../rules/befriend';
import type { KeeperId, RegionId } from '../../rules/types';
import { button, chip, keyGlyph, mountScreen } from '../../ui/kit';
import { finishBefriend } from '../expedition/run-seam';
import { ensureSceneStyles } from '../expedition/styles';
import { tallyLines } from './tally';
import { type StandingFacts, shownDelta, standing, stillTrue, type WhyFacts } from './why';

const MAX_STEP = 1 / 20;
/**
 * The traveller does not wander off the page the creature is on: past this far from its seat
 * (flattened like the rings) a step that would take them farther is not taken.
 */
export const LEASH = 860;
const SQ = BEFRIEND_RULES.squash;
/** The plate is read before the way home is offered (and before a press can take it). */
const READ_SECONDS = 1.6;
/** The dev bot stands by the plate this long after the way home is offered. */
const BOT_READ_SECONDS = 1.4;
const FADE_SECONDS = 0.7;
/** How long a reason stays beside the trust bar. */
const WHY_SECONDS = 2.6;
/** The one-time lesson (a mistimed offer that cost nothing) stays up long enough to read. */
const TAUGHT_SECONDS = 5;
/** The hand stays out this long after an offer. */
const OFFER_SECONDS = 0.45;
const FLY_SECONDS = 0.28;
/** How long the creature perks up when it turns to look, and how long a berry's glow lasts. */
const PERK_SECONDS = 0.55;
const GIFT_SECONDS = 1.4;
/** With an empty pack, "an open hand works too" is the standing line for this long at most. */
const EMPTY_SECONDS = 18;
/** The traveller's skin, as the hero painter has it: the open hand is drawn in it. */
const SKIN = '#ecd0a8';
/** How far over the feet the thought sits: just clear of each one's head. */
const THOUGHT_Y: Record<KeeperId, number> = {
  twigjack: 292,
  tumblemoss: 228,
  pailican: 222,
  grubble: 206,
  kilnback: 300,
  glimmoth: 262,
};
/** The ones whose picture is drawn facing left. */
const DRAWN_LEFT: Partial<Record<KeeperId, boolean>> = { kilnback: true };

const CSS = /* css */ `
.tc-overlay .hw-befriend .hwx-veil { pointer-events: none; }
.tc-overlay .hwm-walk { display: flex; align-items: center; gap: 14px; font-size: 30px; padding: 12px 34px; }
.tc-overlay .hwm-walk[hidden] { display: none; }
.tc-overlay .hwm-walk .hw-key { min-width: 42px; height: 42px; font-size: 22px; }
.tc-overlay .hwm-prompt .hw-chip { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: center; }
.tc-overlay .hwm-prompt .hw-key { min-width: 40px; height: 40px; font-size: 22px; }
.tc-overlay .hwm-bar { position: relative; width: 460px; height: 26px; border: 3px solid var(--hw-ink); border-radius: 14px; background: rgba(31, 26, 40, 0.8); overflow: hidden; }
.tc-overlay .hwm-fill { position: absolute; left: 0; top: 0; bottom: 0; width: calc(var(--v, 0) * 100%); background: linear-gradient(90deg, var(--hw-lantern), var(--hw-glow)); transition: width 260ms ease-out; }
.tc-overlay .hwm-pct { min-width: 78px; font-size: 26px; color: var(--hw-text); text-shadow: 0 2px 0 rgba(0,0,0,0.55); text-align: right; }
.tc-overlay .hwm-trust[data-beat="up"] .hwm-bar { animation: hwm-up 420ms ease-out; }
.tc-overlay .hwm-trust[data-beat="down"] .hwm-bar { animation: hwm-down 420ms ease-out; }
.tc-overlay .hwm-trust[data-beat="big"] .hwm-bar { animation: hwm-big 760ms ease-out; }
@keyframes hwm-big { 0% { transform: scale(1); box-shadow: 0 0 0 rgba(255, 217, 131, 0); } 30% { transform: scale(1.12, 1.6); box-shadow: 0 0 46px 8px rgba(255, 217, 131, 1); } 100% { transform: scale(1); box-shadow: 0 0 0 rgba(255, 217, 131, 0); } }
@keyframes hwm-up { 0% { transform: scale(1); box-shadow: 0 0 0 rgba(255, 217, 131, 0); } 35% { transform: scale(1.06, 1.3); box-shadow: 0 0 26px rgba(255, 217, 131, 0.95); } 100% { transform: scale(1); box-shadow: 0 0 0 rgba(255, 217, 131, 0); } }
@keyframes hwm-down { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-9px); } 45% { transform: translateX(8px); } 70% { transform: translateX(-5px); } }
.tc-overlay .hwm-mood { min-width: 170px; text-align: center; }
.tc-overlay .hwm-mood[data-mood="curious"], .tc-overlay .hwm-mood[data-mood="glad"], .tc-overlay .hwm-mood[data-mood="friends"] { background: linear-gradient(168deg, var(--hw-glow), var(--hw-lantern)); }
.tc-overlay .hwm-why { min-height: 36px; padding: 3px 22px; border-radius: 18px; background: rgba(31, 26, 40, 0.62); font-size: 25px; color: var(--hw-text); text-align: center; }
.tc-overlay .hwm-why:empty { background: none; }
.tc-overlay .hwm-why[data-tone="up"] { color: var(--hw-glow); }
.tc-overlay .hwm-why[data-big] { font-size: 30px; background: rgba(74, 52, 22, 0.78); box-shadow: 0 0 22px rgba(255, 217, 131, 0.55); }
.tc-overlay .hwm-streak { display: flex; gap: 8px; align-items: center; min-width: 78px; }
.tc-overlay .hwm-streak span { font-size: 20px; font-weight: 700; color: var(--hw-text); white-space: nowrap; margin-right: 2px; text-shadow: 0 2px 0 rgba(0,0,0,0.55); }
/* The row counts berries: with none to give and none given, there is nothing to count. */
.tc-overlay .hw-befriend[data-berries="0"][data-streak="0"] .hwm-streak { display: none; }
/* An empty pack is said plainly, not dimmed. */
.tc-overlay .hw-befriend[data-berries="0"] .hwx-pack.hwm-pack { opacity: 1; }
.tc-overlay .hwm-pack [hidden] { display: none; }
.tc-overlay .hwm-streak i { width: 16px; height: 16px; border-radius: 50%; border: 3px solid var(--hw-ink); background: rgba(31, 26, 40, 0.6); }
.tc-overlay .hwm-streak i[data-on] { background: var(--hw-glow); box-shadow: 0 0 10px rgba(255, 217, 131, 0.9); }
.tc-overlay[data-reduced-motion] .hwm-trust .hwm-bar { animation: none; }
.tc-overlay[data-reduced-motion] .hwm-fill { transition: none; }
`;

let visits = 0;

function setAttr(el: HTMLElement, name: string, on: boolean): void {
  if (el.hasAttribute(name) !== on) el.toggleAttribute(name, on);
}

/** 0..1..0 over u = 0..1. */
function bell(u: number): number {
  return Math.sin(Math.max(0, Math.min(1, u)) * Math.PI);
}

/** What the ground lends the befriending: the traveller's feet, the seat, and how to walk. */
export interface GladeHost {
  /** The traveller, in world px: read every step; written only to keep off the creature's spot. */
  readonly feet: { x: number; y: number; fx: number; fy: number; moving: boolean };
  /** Where the creature sits. */
  readonly seat: { readonly x: number; readonly y: number };
  /** Walk the traveller by a stick at `speed` px a second, stopped by whatever the ground has. */
  walk(mx: number, my: number, speed: number, dt: number): void;
}

export interface BefriendingParams {
  region: RegionId;
  keeper: KeeperId;
}

export class Befriending {
  private ctx!: GameCtx;
  private s!: BefriendState;
  private t!: Temperament;
  private root!: HTMLElement;
  private dispose: (() => void) | null = null;
  private hum: ReturnType<NonNullable<GameCtx['sound']>['trustHum']> | null = null;
  private readonly fill = h('span', { class: 'hwm-fill' });
  private readonly bar = h(
    'div',
    { class: 'hwm-bar', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100' },
    this.fill,
  );
  private readonly pct = h('span', { class: 'hwm-pct' }, '0%');
  private readonly pips = [h('i'), h('i'), h('i')];
  private readonly streakEl = h('span', { class: 'hwm-streak', role: 'img' });
  private readonly trustRow = h('div', { class: 'hwm-trust' });
  private readonly mood = chip('');
  private readonly why = h('div', { class: 'hwm-why', role: 'status' });
  private readonly promptBox = h('div', { class: 'hwx-prompt hwm-prompt' });
  private readonly captionEl = h('div', { class: 'hwx-caption', 'data-hide': '' });
  private readonly bannerEl = h('div', { class: 'hwx-banner', 'data-hide': '' });
  private readonly veil = h('div', { class: 'hwx-veil' });
  private readonly prompts = new Map<string, HTMLElement>();
  private readonly stick: [number, number] = [0, 0];
  private readonly input: BefriendInput = { offer: false, moving: false, gap: 0 };
  private readonly keeperOpts: SpriteOpts = { pose: 'idle', flip: true, hop: 0, scale: 1 };
  private readonly markOpts: SpriteOpts = { scale: 1, alpha: 1 };
  /** What the creature shows, filled once per step: the one source for picture and page. */
  private readonly view = createBefriendView();
  /** Something was held as the meadow opened: ignore it until it is let go. */
  private hold = true;
  private bot = false;
  private botSince = 0;
  private botPress = 9;
  private botMood = '';
  /** The ring is still bringing the creature: the feet walk, the rules have not begun. */
  private arriving = true;
  // The traveller (the host's, read each step) and the creature, now and a step ago.
  private tx = 0;
  private ty = 0;
  private kx = 0;
  private ky = 0;
  private kpx = 0;
  private kpy = 0;
  private gap = 0;
  private moving = false;
  private heroX = Number.NaN;
  private heroY = Number.NaN;
  private faceLeft = false;
  private near = false;
  // Short beats, each running 1 → 0.
  private hop = 0;
  private back = 0;
  private squash = 0;
  private lunge = 0;
  private offerT = 0;
  private flyT = 0;
  /** It has just turned to look (1 → 0). */
  private perk = 0;
  /** A berry was just taken gladly (1 → 0): the warm burst. */
  private gift = 0;
  /** Where a berry set down lies. */
  private lx = 0;
  private ly = 0;
  private whyT = 0;
  private whyShown = '';
  private doneT = -1;
  private leaveT = -1;
  private left = false;
  private walk: HTMLButtonElement | null = null;
  private promptShown = '';
  private trustShown = -1;
  private moodShown = '';
  private streakShown = -1;
  private startlesShown = -1;
  private readonly berriesN = h('span', null, '0');
  private readonly packLabel = h('span', null, '');
  private packIcon: HTMLElement = h('span');
  private berriesShown = -1;
  private thoughtShown = '';
  private handShown = '';
  /** The hand held out is empty: the pack was, or the berry has just left it. */
  private offerEmpty = false;
  private offered = false;
  /** The last thing it was glad of was an open hand: it nods, it does not chew. */
  private gladHand = false;
  private readonly whyFacts: WhyFacts = {
    mood: 'wary',
    done: false,
    looks: 0,
    near: false,
    laid: false,
  };
  private readonly standFacts: StandingFacts = {
    mood: 'wary',
    done: false,
    moving: false,
    hushed: false,
    onFloor: false,
    emptyHanded: false,
  };
  private release: (() => void) | null = null;

  constructor(
    private readonly params: BefriendingParams,
    private readonly host: GladeHost,
  ) {}

  /** The screen root (`data-screen="befriend"`): the host may hang its own answers on it. */
  get element(): HTMLElement {
    return this.root;
  }

  /** The traveller's hand is out (the host draws the traveller). */
  get offering(): boolean {
    return this.offerT > 0 && !this.s.done && !this.moving;
  }

  /** The creature trusts the traveller: the plate is up. */
  get done(): boolean {
    return this.doneT >= 0;
  }

  /** Where the creature stands now (the camera keeps it on the page). */
  get creatureX(): number {
    return this.kx;
  }
  get creatureY(): number {
    return this.ky;
  }

  /**
   * Put the page up: the ring is about to draw. The rules wait for `begin()`.
   */
  open(ctx: GameCtx, note = ''): void {
    this.ctx = ctx;
    this.tx = this.host.feet.x;
    this.ty = this.host.feet.y;
    this.kx = this.kpx = this.host.seat.x;
    this.ky = this.kpy = this.host.seat.y;
    let seed = (Math.imul(++visits, 2654435761) ^ 0x51ed) >>> 0;
    // The berries are the pack's: what the flow will take them from.
    const flow = ctx.flow as unknown as { berries?: () => number };
    let berries = typeof flow.berries === 'function' ? flow.berries() : 0;
    if (import.meta.env.DEV) {
      const q = new URLSearchParams(location.search);
      this.bot = q.get('bot') === '1';
      const fixed = Number(q.get('seed'));
      if (q.has('seed') && Number.isFinite(fixed)) seed = fixed >>> 0;
      const pack = Number(q.get('berries'));
      if (q.has('berries') && Number.isFinite(pack)) berries = pack;
    }
    const keeper = this.params.keeper;
    // A first meadow teaches the rule before it costs a berry.
    const first = ctx.save.get().progress.befriended.length === 0;
    this.s = createBefriend(keeper, seed, berries, first);
    this.t = BEFRIEND[keeper];
    viewBefriend(this.s, this.view);
    this.hold = false;
    ensureSceneStyles();
    ensureSceneCss('befriend', CSS);
    const screen = mountScreen(ctx, 'befriend');
    this.root = screen.element;
    this.dispose = screen.dispose;
    this.root.dataset.keeper = keeper;
    this.root.dataset.region = this.params.region;
    this.root.dataset.quirk = this.t.quirk;
    // Where the creature sits, in world px (a test, or a tool, can walk to it).
    this.root.dataset.seat = `${Math.round(this.host.seat.x)},${Math.round(this.host.seat.y)}`;
    this.mood.classList.add('hwm-mood');
    this.bar.setAttribute('aria-label', line('ui.befriend.trust'));
    const art = ctx.art;
    const walk = button(ctx, line('befriend.walkHome'), () => this.leave(), {
      variant: 'primary',
    });
    walk.classList.add('hwm-walk');
    walk.dataset.action = 'walk-home';
    walk.prepend(keyGlyph(ctx, 'interact'));
    walk.hidden = true;
    this.walk = walk;
    this.packIcon = art
      ? h('img', { src: art.iconUrl('resource:berries', 80), alt: '' })
      : h('span');
    const pack = chip(
      h('span', { class: 'hwx-row' }, this.packLabel, this.packIcon, this.berriesN),
    );
    pack.classList.add('hwx-pack', 'hwm-pack');
    // The three pips, named: berries it took in a row.
    this.streakEl.replaceChildren(h('span', null, line('befriend.streak.label')), ...this.pips);
    this.trustRow.append(
      h('span', { class: 'hwm-label' }, line('ui.befriend.trust')),
      this.bar,
      this.pct,
      this.streakEl,
      this.mood,
    );
    this.root.append(
      h('div', { class: 'hwx-tl' }, pack),
      // The one prompt, and under it what it is about: trust, the mood, and why trust moved.
      h('div', { class: 'hwx-tc' }, this.promptBox, this.trustRow, this.why),
      h('div', { class: 'hwx-bottom' }, this.captionEl, walk),
      this.bannerEl,
      this.veil,
    );
    // While the ring draws, the foot of the page may say what just happened (the host's words).
    if (note) this.caption('', note);
    ctx.music('meadow');
    ctx.sound?.ambience(null);
    // Walking home from the meadow asks first, as it does from a stage.
    this.release = ctx.panels.walkHome({
      body: line('meadow.retreat.body', { keeper: line(keeperName(keeper)) }),
    });
    this.measure();
    this.sync();
  }

  /** The creature has stepped out of the ring: say who it is, and the rules begin. */
  begin(): void {
    if (!this.arriving) return;
    this.arriving = false;
    const keeper = this.params.keeper;
    this.caption(line(keeperName(keeper)), line(`befriend.hint.${keeper}`));
    // A stick or a key still held from the walk in does nothing until it is let go.
    this.hold = !this.bot;
    this.measure();
    viewBefriend(this.s, this.view);
    this.sync();
  }

  close(): void {
    this.release?.();
    this.release = null;
    this.hum?.stop(0.2);
    this.hum = null;
    this.dispose?.();
    this.dispose = null;
    this.walk = null;
    this.prompts.clear();
  }

  /** The game is paused: the hum stops (it starts again by itself). */
  quiet(): void {
    this.hum?.stop(0.2);
    this.hum = null;
  }

  // ---- update ----

  /** How far the traveller stands from the creature's spot, flattened like the rings. */
  private measure(): void {
    const seat = this.host.seat;
    this.tx = this.host.feet.x;
    this.ty = this.host.feet.y;
    this.gap = Math.hypot(seat.x - this.tx, (seat.y - this.ty) / SQ);
    this.near = inReach(this.s, this.gap);
  }

  update(dt: number): void {
    const ctx = this.ctx;
    const s = this.s;
    const host = this.host;
    const feet = host.feet;
    const seat = host.seat;
    const step = Math.min(dt, MAX_STEP);
    this.kpx = this.kx;
    this.kpy = this.ky;
    if (this.whyT > 0) this.whyT -= dt;
    if (this.hop > 0) this.hop = Math.max(0, this.hop - dt * 3);
    if (this.back > 0) this.back = Math.max(0, this.back - dt / Math.max(0.4, this.t.settle));
    if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 3.2);
    if (this.lunge > 0) this.lunge = Math.max(0, this.lunge - dt * 1.4);
    if (this.offerT > 0) this.offerT -= dt;
    if (this.flyT > 0) this.flyT -= dt;
    if (this.perk > 0) this.perk = Math.max(0, this.perk - dt / PERK_SECONDS);
    if (this.gift > 0) this.gift = Math.max(0, this.gift - dt / GIFT_SECONDS);

    if (this.doneT >= 0) {
      this.doneT += dt;
      feet.moving = false;
      this.place(step);
      if (this.leaveT >= 0) {
        this.leaveT += dt;
        this.veil.style.opacity = String(Math.min(1, this.leaveT / FADE_SECONDS));
        if (this.leaveT >= FADE_SECONDS && !this.left) {
          this.left = true;
          finishBefriend(ctx, s.berriesSpent);
        }
      } else if (this.doneT >= READ_SECONDS) {
        // The way home is offered once the plate has been up long enough to read.
        if (this.walk?.hidden) {
          this.walk.hidden = false;
          this.root.dataset.prompt = 'befriend.walkHome';
        }
        if (
          ctx.input.pressed('interact') ||
          ctx.input.pressed('confirm') ||
          (this.bot && this.doneT >= READ_SECONDS + BOT_READ_SECONDS)
        ) {
          ctx.sfx('confirm');
          this.leave();
        }
      }
      return;
    }

    // Feet.
    let mx = 0;
    let my = 0;
    let offer = false;
    if (this.bot) {
      if (!this.arriving) {
        // Toward the creature, or back from it, along the line between them.
        const dir = this.botWalks(step);
        const d = Math.hypot(seat.x - feet.x, seat.y - feet.y) || 1;
        mx = (dir * (seat.x - feet.x)) / d;
        my = (dir * (seat.y - feet.y)) / d;
        offer = this.botOffers();
      }
    } else {
      ctx.input.stick('moveLeft', 'moveRight', 'moveUp', 'moveDown', this.stick);
      mx = this.stick[0];
      my = this.stick[1];
      offer = ctx.input.pressed('interact');
      // A stick or a key still held from the road does nothing here until it is let go.
      if (this.hold) {
        if (mx === 0 && my === 0 && !ctx.input.held('interact')) this.hold = false;
        mx = 0;
        my = 0;
        offer = false;
      }
    }
    this.moving = mx !== 0 || my !== 0;
    if (this.moving) {
      const x0 = feet.x;
      const y0 = feet.y;
      const was = this.gap;
      host.walk(mx, my, BEFRIEND_RULES.walk, step);
      // Never onto the creature's own spot.
      const dx = feet.x - seat.x;
      const dy = (feet.y - seat.y) / SQ;
      const d = Math.hypot(dx, dy);
      const min = BEFRIEND_RULES.minGap;
      if (d < min) {
        const k = d > 0.001 ? min / d : 1;
        feet.x = seat.x + (d > 0.001 ? dx * k : -min);
        feet.y = seat.y + dy * k * SQ;
      } else if (d > LEASH && d > was) {
        // And not off the page it is on: a step that leads farther away is not taken.
        feet.x = x0;
        feet.y = y0;
      }
    } else feet.moving = false;
    this.faceLeft = feet.fx < 0;
    this.measure();
    if (this.arriving) {
      // The ring is still drawing: the page says to watch, and nothing is counted.
      this.sync();
      return;
    }

    // Hand.
    const input = this.input;
    input.offer = offer;
    input.moving = this.moving;
    input.gap = this.gap;
    if (offer) {
      this.offerT = OFFER_SECONDS;
      this.faceLeft = this.kx < this.tx;
      feet.fx = this.faceLeft ? -1 : 1;
      feet.fy = 0;
    }
    const wasLaid = s.laid;
    const pctBefore = trustPercent(s);
    const packBefore = s.berries;
    const events = stepBefriend(s, input, step);
    // The one number a line may print: what the bar moved by in this step.
    const moved = shownDelta(pctBefore, trustPercent(s));
    // The hand held out has a berry in it only if the pack had one and it is still there.
    if (offer) {
      this.offered = true;
      this.offerEmpty = packBefore <= 0 || s.berries < packBefore;
    }
    for (const e of events) {
      switch (e.type) {
        case 'mood':
          // It perks up and chirps when it looks at you: the moment has come.
          if (e.mood === 'curious') {
            this.perk = 1;
            ctx.sfx('curious');
          }
          break;
        case 'early':
          ctx.sfx('deny', { gain: 0.4 });
          this.say(e.why === 'arriving' ? 'befriend.why.early' : 'befriend.why.notYet', 'flat', 0);
          break;
        case 'tell':
          break;
        case 'glad': {
          const n = moved;
          if (wasLaid) this.lunge = 1;
          else if (!e.hand) this.flyT = FLY_SECONDS;
          this.root.dataset.gift = e.hand ? 'hand' : 'berry';
          this.gladHand = e.hand;
          if (e.hand) {
            // An open hand: a sniff, a small nod, one heart.
            this.squash = 0.5;
            ctx.sfx('eat', { gain: 0.18, rate: 1.3 });
            ctx.sfx('trustUp', { gain: 0.35, rate: 0.9 });
            this.say('befriend.why.hand', 'up', n);
            this.beat('up');
          } else {
            // A berry: it gobbles it, glows, hearts rise, and the chime climbs with the streak.
            this.squash = 1;
            this.gift = 1;
            ctx.sfx('eat', { gain: 0.6, rate: 1.2 });
            ctx.sfx('trustUp', { gain: 0.9, rate: 1 + 0.12 * Math.min(4, e.streak - 1) });
            ctx.sfx('befriended', { gain: 0.25, rate: 1.5, delay: 0.12 });
            if (e.streak > 1) this.say('befriend.why.streak', 'up', n, e.streak);
            else this.say('befriend.why.glad', 'up', n);
            setAttr(this.why, 'data-big', true);
            this.beat('big');
          }
          break;
        }
        case 'kept':
          // Not taken: the hand comes back as it went out. No number, and the bar stays put.
          ctx.sfx('deny', { gain: 0.4 });
          this.say(e.hand ? 'befriend.why.keptHand' : 'befriend.why.kept', 'flat', 0);
          break;
        case 'grudging':
          // Set down and left underfoot: snatched as it turned away.
          if (!e.hand) ctx.sfx('eat', { gain: 0.3, rate: 0.8 });
          if (e.hand) this.say('befriend.why.snatchedHand', 'flat', 0);
          else if (moved > 0) this.say('befriend.why.snatched', 'flat', moved);
          else this.say('befriend.why.snatchedFlat', 'flat', 0);
          break;
        case 'startle':
          // The tell: it hops back and the hum drops away.
          this.hop = 1;
          this.back = 1;
          if (this.hum) this.hum.startle();
          else ctx.sfx('startle');
          ctx.sfx('trustDown', { gain: 0.6 });
          this.say(`befriend.why.${e.why}`, 'down', moved);
          this.beat('down');
          break;
        case 'shied':
          this.hop = Math.max(this.hop, 0.6);
          ctx.sfx('deny', { gain: 0.5 });
          this.say('befriend.why.shied', 'down', moved);
          this.beat('down');
          break;
        case 'laid':
          // Down on the grass, a step toward it.
          this.lx = this.tx + (this.kx - this.tx) * 0.4;
          this.ly = this.ty + (this.ky - this.ty) * 0.4 + 8;
          ctx.sfx('chip', { gain: 0.4 });
          this.say('befriend.why.laid', 'flat', 0);
          break;
        case 'taught': {
          // Said once, and kept up longer than the other reasons: this is the rule.
          const hand = s.berries <= 0 ? 'Hand' : '';
          ctx.sfx('deny', { gain: 0.4 });
          this.say(
            e.mood === 'wary' ? `befriend.why.taught${hand}` : `befriend.why.taughtStartled${hand}`,
            'flat',
            0,
          );
          this.whyT = TAUGHT_SECONDS;
          break;
        }
        case 'tooFar':
          ctx.sfx('deny', { gain: 0.4 });
          this.say('befriend.why.tooFar', 'flat', 0);
          break;
        case 'busy':
          this.say(s.laid ? 'befriend.why.busyLaid' : 'befriend.why.busy', 'flat', 0);
          break;
        case 'done':
          this.finish();
          break;
      }
    }
    if (!s.done) {
      if (!this.hum && this.near) this.hum = ctx.sound?.trustHum() ?? null;
      if (this.hum && s.mood !== 'startled') this.hum.set(s.trust);
    }
    this.near = inReach(s, this.gap);
    viewBefriend(s, this.view);
    this.place(step);
    this.sync();
  }

  /** Where the creature stands: its spot, drawn toward a still lantern, back from a startle. */
  private place(step: number): void {
    const s = this.s;
    const gap = Math.max(1, this.gap);
    // Unit toward the traveller, in the flattened space the rules measure in.
    const seat = this.host.seat;
    const ux = (this.tx - seat.x) / gap;
    const uy = (this.ty - seat.y) / SQ / gap;
    const away = this.ctx.art?.stage.reducedMotion ? 0 : bell(this.back * 0.5) * 70;
    let x = seat.x + ux * (s.come - away);
    let y = seat.y + uy * (s.come - away) * SQ;
    if (this.lunge > 0) {
      const k = bell(this.lunge) * 0.6;
      x += (this.lx - x) * k;
      y += (this.ly - y) * k;
    }
    const k = 1 - Math.exp(-step * 12);
    this.kx += (x - this.kx) * k;
    this.ky += (y - this.ky) * k;
  }

  private finish(): void {
    const ctx = this.ctx;
    const s = this.s;
    ctx.sfx('befriended');
    this.hum?.stop(0.6);
    this.hum = null;
    this.doneT = 0;
    this.squash = 1;
    viewBefriend(s, this.view);
    // How it went, every word true: startles, berries (and any wasted), hands, the time.
    this.bannerEl.replaceChildren(
      h('h2', null, line('befriend.done')),
      h('p', null, tallyLines(s).join(' ')),
    );
    setAttr(this.bannerEl, 'data-hide', false);
    this.caption(line(keeperName(s.keeper)), line(`befriend.plate.${s.keeper}`));
    this.whyT = 0;
  }

  // ---- the dev bot: an attentive traveller ----

  private botWalks(step: number): number {
    const s = this.s;
    if (s.mood !== this.botMood) {
      this.botMood = s.mood;
      this.botSince = 0;
    } else this.botSince += step;
    this.botPress += step;
    const t = this.t;
    const eff = this.gap - s.come;
    if (s.laid) return eff <= t.reach + BEFRIEND_RULES.stepOut + 14 ? -1 : 0;
    const stand = Math.max(BEFRIEND_RULES.minGap + 10, t.reach - 50);
    if (s.mood !== 'curious' || s.turning) return 0;
    if (t.come > 0 && this.near) return 0;
    return eff > stand ? 1 : 0;
  }

  private botOffers(): boolean {
    const s = this.s;
    if (s.mood !== 'curious' || s.laid || !this.near || this.moving) return false;
    if (this.botSince < 0.4 || this.botPress < 0.5) return false;
    this.botPress = 0;
    return true;
  }

  /** "Walk home together": the page fades and the flow takes everyone home. Once. */
  private leave(): void {
    if (this.doneT < READ_SECONDS || this.leaveT >= 0) return;
    this.leaveT = 0;
    if (this.walk) this.walk.disabled = true;
  }

  // ---- the page ----

  /** Why trust just moved (or did not), beside the bar. */
  private say(id: string, tone: 'up' | 'down' | 'flat', n: number, streak = 0): void {
    // A loss too small to count is not printed as "−0".
    if (tone === 'down' && n === 0) id = 'befriend.why.noLoss';
    this.whyT = WHY_SECONDS;
    this.whyShown = id;
    setAttr(this.why, 'data-big', false);
    this.why.textContent = line(id, { n, streak });
    this.why.dataset.tone = tone;
    this.root.dataset.why = id;
  }

  /** The bar jumps (up), leaps and glows (big: a berry), or shakes (down). */
  private beat(kind: 'up' | 'down' | 'big'): void {
    const row = this.trustRow;
    delete row.dataset.beat;
    // Reading a layout value restarts the animation.
    void row.offsetWidth;
    row.dataset.beat = kind;
  }

  private caption(name: string, text: string): void {
    this.captionEl.replaceChildren(h('b', null, name), text);
    setAttr(this.captionEl, 'data-hide', false);
  }

  /** The chip for a prompt id; a `{key}` in the line becomes the button's glyph. */
  private promptFor(id: string): HTMLElement {
    let el = this.prompts.get(id);
    if (el) return el;
    const text = line(id);
    const at = text.indexOf('{key}');
    if (at < 0) el = chip(text);
    else {
      // The words and the glyph are the chip's own children (it is a row itself): the touch
      // layer reads a chip that way to name the glyph by its verb, "Offer", as the button is.
      el = chip('', 'lantern');
      el.replaceChildren(
        h('span', null, text.slice(0, at).trim()),
        keyGlyph(this.ctx, 'interact'),
        h('span', null, text.slice(at + 5).trim()),
      );
    }
    el.setAttribute('role', 'status');
    this.prompts.set(id, el);
    return el;
  }

  private promptId(): string {
    const s = this.s;
    const t = this.t;
    if (s.done) return '';
    if (this.arriving) return 'befriend.prompt.ring';
    if (s.mood === 'startled') return 'befriend.prompt.startled';
    if (s.mood === 'glad') return s.gladHand ? 'befriend.prompt.gladHand' : 'befriend.prompt.glad';
    if (s.laid) return s.laidHand ? 'befriend.prompt.stepBackHand' : 'befriend.prompt.stepBack';
    // It has not looked at the traveller yet: watch first.
    if (s.mood === 'wary' && s.looks === 0) return 'befriend.prompt.arriving';
    if (!this.near) {
      if (t.come > 0) return 'befriend.prompt.drawn';
      if (s.mood === 'wary') return 'befriend.prompt.wait';
      return t.quirk === 'close' ? 'befriend.prompt.walkClose' : 'befriend.prompt.walk';
    }
    if (s.mood === 'curious') {
      if (t.quirk === 'setDown') {
        return s.berries > 0 ? 'befriend.prompt.setDown' : 'befriend.prompt.setDownHand';
      }
      return s.berries > 0 ? 'befriend.prompt.offer' : 'befriend.prompt.offerHand';
    }
    return s.turning ? 'befriend.prompt.turning' : 'befriend.prompt.wary';
  }

  /** One prompt, and the facts on the root. */
  private sync(): void {
    const s = this.s;
    const root = this.root;
    const pct = trustPercent(s);
    if (pct !== this.trustShown) {
      this.trustShown = pct;
      this.fill.style.setProperty('--v', String(pct / 100));
      this.bar.setAttribute('aria-valuenow', String(pct));
      this.pct.textContent = `${pct}%`;
      root.dataset.trust = String(pct);
    }
    const v = this.view;
    const mood = v.look;
    if (mood !== this.moodShown) {
      this.moodShown = mood;
      root.dataset.mood = mood;
      this.mood.dataset.mood = mood;
      this.mood.textContent = line(`befriend.mood.${mood}`);
    }
    if (s.streak !== this.streakShown) {
      this.streakShown = s.streak;
      root.dataset.streak = String(s.streak);
      for (let i = 0; i < this.pips.length; i++) setAttr(this.pips[i]!, 'data-on', i < s.streak);
      this.streakEl.setAttribute('aria-label', line('befriend.streak.aria', { n: s.streak }));
    }
    if (s.startles !== this.startlesShown) {
      this.startlesShown = s.startles;
      root.dataset.startles = String(s.startles);
    }
    if (s.berries !== this.berriesShown) {
      this.berriesShown = s.berries;
      this.berriesN.textContent = s.berries > 0 ? String(s.berries) : '';
      // An empty pack says so, and that a hand will do, where the count was.
      const none = s.berries <= 0;
      this.packLabel.textContent = line(none ? 'befriend.pack.none' : 'befriend.pack.berries');
      this.packIcon.hidden = none;
      this.berriesN.hidden = none;
      root.dataset.berries = String(s.berries);
      root.dataset.spent = String(s.berriesSpent);
    }
    // What the picture shows, as facts: its thought, and what is in the hand held out.
    if (v.thought !== this.thoughtShown) {
      this.thoughtShown = v.thought;
      root.dataset.thought = v.thought;
    }
    // (`data-hand` is the last hand held out, and stays: the pose itself is brief.)
    const hand = this.offered ? (this.offerEmpty ? 'empty' : 'berry') : '';
    if (hand !== this.handShown) {
      this.handShown = hand;
      root.dataset.hand = hand;
    }
    setAttr(root, 'data-hushed', s.hushed && !s.done);
    setAttr(root, 'data-chews', s.mood === 'glad' && !this.gladHand && !s.done);
    // Where the traveller stands, for tap-to-walk and the tests: written only when it changes.
    const hx = Math.round(this.tx);
    const hy = Math.round(this.ty);
    if (hx !== this.heroX || hy !== this.heroY) {
      this.heroX = hx;
      this.heroY = hy;
      root.dataset.hero = `${hx},${hy}`;
    }
    setAttr(root, 'data-near', this.near && !s.done);
    setAttr(root, 'data-turning', s.turning);
    setAttr(root, 'data-open', v.open);
    // An offer now would really be taken: the open look plus its grace at each edge.
    setAttr(root, 'data-takes', this.near && takes(s));
    setAttr(root, 'data-hold', this.hold);
    setAttr(root, 'data-arriving', this.arriving);
    setAttr(root, 'data-laid', s.laid);

    // A line that was said goes as soon as what it is about is over.
    if (this.whyT > 0) {
      const wf = this.whyFacts;
      wf.mood = s.mood;
      wf.done = s.done;
      wf.looks = s.looks;
      wf.near = this.near;
      wf.laid = s.laid;
      if (!stillTrue(this.whyShown, wf)) this.whyT = 0;
    }
    // With nothing just said, the bar's reason is what standing here is doing.
    if (this.whyT <= 0) {
      const sf = this.standFacts;
      sf.mood = s.mood;
      sf.done = s.done;
      sf.moving = this.moving;
      sf.hushed = s.hushed;
      sf.onFloor = s.elapsed > BEFRIEND_RULES.usedFrom && s.trust <= usedTo(s.elapsed);
      sf.emptyHanded =
        s.berries <= 0 && s.berriesSpent === 0 && s.wellTimed === 0 && s.elapsed < EMPTY_SECONDS;
      const id = standing(sf);
      if (id !== this.whyShown) {
        this.whyShown = id;
        this.why.textContent = id ? line(id) : '';
        setAttr(this.why, 'data-big', false);
        const up = id === 'befriend.why.patience' || id === 'befriend.why.usedTo';
        this.why.dataset.tone = up ? 'up' : 'flat';
        if (id) root.dataset.why = id;
        else delete root.dataset.why;
      }
    }

    const id = this.promptId();
    if (id === this.promptShown) return;
    this.promptShown = id;
    if (id === '') {
      this.promptBox.replaceChildren();
      delete root.dataset.prompt;
      return;
    }
    this.promptBox.replaceChildren(this.promptFor(id));
    root.dataset.prompt = id;
  }

  // ---- the picture ----

  /**
   * Draw the creature and everything about it into the ground's own frame (the host has begun
   * the stage and draws the traveller, whose feet are at `tx`, `ty` this frame). `ring` 0..1 is
   * how far round the arriving ring is drawn; `out` 0..1 how far the creature has stepped out.
   */
  draw(stage: Stage, alpha: number, tx: number, ty: number, ring: number, out: number): void {
    const s = this.s;
    const t = this.t;
    const time = stage.time;
    const calm = stage.reducedMotion;
    const kx = this.kpx + (this.kx - this.kpx) * alpha;
    const ky = this.kpy + (this.ky - this.kpy) * alpha;
    if (this.arriving) {
      this.arrival(stage, kx, ky, ring, out);
      return;
    }

    // Everything below reads the one view of the look, filled in `update`.
    const v = this.view;
    const curious = v.look === 'curious';
    const left = v.left;
    const tell = v.tell;

    if (!s.done) {
      // The one ring: how close is close enough. Gold while an offer would be taken, its solid
      // part running down with the look; faint paper while it would not.
      if (v.open) {
        const w = this.near ? 7 : 5;
        stage.ground.ring(kx, ky, t.reach, t.reach * SQ, PALETTE.glow, 3, 18, 14, 0, 0.35);
        stage.ground.ring(kx, ky, t.reach, t.reach * SQ, PALETTE.glow, w, 0, 0, 0, 0.95, left);
      } else {
        stage.ground.ring(kx, ky, t.reach, t.reach * SQ, PALETTE.cream, 4, 10, 22, 0, 0.3);
      }
    }
    if (s.laid) {
      stage.ground.dab(this.lx, this.ly + 4, 16, 6, PALETTE.ink, 0.3, 0.5);
    }

    // The creature faces the traveller exactly while the look says so. The tell never turns
    // it: it blinks and its thought shrinks or fades, and the prompt says "not yet".
    const toward = kx > tx;
    const glance = tell > 0 && ((tell > 0.2 && tell < 0.45) || tell > 0.7);
    const faces = v.faces;
    const ko = this.keeperOpts;
    // Which way its nose points: left when it faces a traveller on its left.
    const noseLeft = faces ? toward : !toward;
    ko.flip = DRAWN_LEFT[s.keeper] ? !noseLeft : noseLeft;
    let lift = calm ? 0 : Math.sin(Math.min(1, this.hop) * Math.PI) * 34;
    // It perks up when it turns to look: a little jump.
    if (!calm && this.perk > 0) lift += bell(1 - this.perk) * 26;
    if (curious && !calm && tell === 0) lift += Math.abs(Math.sin(time * 5)) * 7;
    ko.hop = lift;
    ko.scale = calm ? 1 : 1 + bell(this.squash) * (this.gift > 0 ? 0.18 : 0.12);
    if (s.done) ko.pose = 'happy';
    else if (s.mood === 'startled') ko.pose = 'startled';
    // The eating pose has a berry in its mouth: a hand it only sniffed gets a nod.
    else if (s.mood === 'glad') ko.pose = this.gladHand ? 'blink' : 'eat';
    else if (Math.abs(this.kx - this.kpx) + Math.abs(this.ky - this.kpy) > 0.4) ko.pose = 'walk';
    else ko.pose = glance ? 'blink' : 'idle';
    stage.sprite(s.keeper, kx, ky, ko);

    const emptyHand = this.offering && this.offerEmpty;
    if (s.done) stage.light(kx, ky - 50, 300, 'warm', 0.7);
    else if (this.gift > 0)
      stage.light(kx, ky - 60, 300 + 220 * this.gift, 'warm', 0.7 + 0.7 * this.gift);
    else if (curious)
      stage.light(kx, ky - 60, 260 + 80 * this.perk, 'warm', 0.45 + 0.4 * this.perk);
    else if (s.mood === 'glad') stage.light(kx, ky - 60, 260, 'warm', 0.55);

    // Marks over the picture.
    const fx = stage.fx;
    const mo = this.markOpts;
    mo.alpha = 1;
    if (s.laid && !s.laidHand) {
      mo.scale = 2;
      fx.sprite('fx.berry', this.lx, this.ly, mo);
    }
    // The hand held out with nothing in it: an open palm where the berry would be.
    if (emptyHand) this.hand(tx + (this.faceLeft ? -67 : 67), ty - 48, 0.9, 1);
    if (this.flyT > 0) {
      const u = 1 - this.flyT / FLY_SECONDS;
      const hx = tx + (this.faceLeft ? -34 : 34);
      const hy = ty - 50;
      mo.scale = 2;
      fx.sprite('fx.berry', hx + (kx - hx) * u, hy + (ky - 60 - hy) * u - bell(u) * 40, mo);
    }
    const headY = ky - THOUGHT_Y[s.keeper] * 0.62 - lift;
    if (this.perk > 0 && !s.done) {
      // The picture tell for "it is looking at you now": gold lines spring out round its head.
      const a = this.perk;
      const r0 = 70 + (1 - a) * 30;
      const r1 = r0 + 26 + (1 - a) * 18;
      for (let i = 0; i < 5; i++) {
        const ang = -Math.PI / 2 + (i - 2) * 0.5;
        const c = Math.cos(ang);
        const sn = Math.sin(ang);
        fx.streak(kx + c * r0, headY + sn * r0, kx + c * r1, headY + sn * r1, 7, PALETTE.glow, a);
      }
    }
    if (this.gift > 0 && !s.done) {
      // A berry taken gladly: warm motes rise round it.
      effects.lanternMotes(stage, kx, ky - 90, time, 9);
    }

    if (s.done) {
      effects.hearts(stage, kx, ky - 130, time, s.startles === 0 ? 6 : 4);
    } else {
      // The thought over its head.
      const side = noseLeft ? -1 : 1;
      const bx = kx + side * 78;
      const by = ky - THOUGHT_Y[s.keeper] - lift + (calm ? 0 : Math.sin(time * 2.2) * 4);
      const warm = v.thought === 'berry' || v.thought === 'hand' || v.thought === 'heart';
      const size = tell > 0 ? 1 - tell * 0.3 : 1;
      const rx = 50 * size;
      const ry = 42 * size;
      const edge = warm ? PALETTE.lantern : PALETTE.ink;
      const paper = warm ? PALETTE.cream : PALETTE.parchment;
      fx.dab(bx, by, rx + 5, ry + 5, edge, 1);
      fx.dab(bx - side * 22, by + ry + 14, 10, 9, edge, 1);
      fx.dab(bx, by, rx, ry, paper, 1);
      fx.dab(bx - side * 22, by + ry + 14, 6.5, 5.5, paper, 1);
      if (v.thought === 'berry') {
        // A berry: it would like one now. Blinking as the look runs out.
        mo.scale = (calm ? 3.2 : 3.2 + Math.sin(time * 6) * 0.25) * size;
        mo.alpha = glance ? 0.35 : 1;
        fx.sprite('fx.berry', bx, by + 9 * mo.scale, mo);
      } else if (v.thought === 'hand') {
        // The pack is empty: it would take an open hand. Never a berry the traveller lacks.
        const k = (calm ? 1.25 : 1.25 + Math.sin(time * 6) * 0.06) * size;
        this.hand(bx, by + 2, k, glance ? 0.35 : 1);
      } else if (v.thought === 'heart') {
        const berry = !s.gladHand;
        mo.scale = berry ? 2.4 : 1.7;
        fx.sprite('fx.heart', bx, by + (berry ? 28 : 20), mo);
        if (berry) effects.hearts(stage, kx, ky - 150, time, Math.min(5, 1 + s.streak));
      } else if (v.thought === 'mark') {
        // Startled, or footsteps it hears: an ink "!" (fading in as its nerve runs out).
        const a = s.mood === 'startled' ? 1 : 0.25 + 0.75 * Math.min(1, s.walked / t.nerve);
        fx.streak(bx, by - 22, bx, by + 4, 10, PALETTE.ink, a);
        fx.dab(bx, by + 22, 6, 6, PALETTE.ink, a);
      } else if (v.thought === 'dots') {
        // Looking away: dots that count down.
        const dots = Math.max(1, Math.ceil(left * 3));
        for (let i = 0; i < 3; i++) {
          fx.dab(bx - 22 * size + i * 22 * size, by, 7, 7, PALETTE.ink, i < dots ? 1 : 0.18);
        }
      }
    }
  }

  /**
   * The ring that brings the creature: warm light draws itself round on the ground, closes with
   * a flash, and the creature steps up out of it. Gold and cream only.
   */
  private arrival(stage: Stage, x: number, y: number, ring: number, out: number): void {
    const t = this.t;
    const calm = stage.reducedMotion;
    const time = stage.time;
    const g = stage.ground;
    const rx = t.reach * 0.62;
    const ry = rx * SQ;
    const closed = ring >= 1;
    // A warm floor inside the ring, growing as it is drawn.
    g.dab(x, y, rx, ry, PALETTE.glow, 0.1 + 0.28 * ring, 0.6);
    g.ring(x, y, rx, ry, PALETTE.glow, 16, 0, 0, 0, 0.35, ring);
    g.ring(x, y, rx, ry, PALETTE.cream, 6, 0, 0, 0, 0.95, ring);
    if (!closed && !calm) {
      // The point of light that draws it (the arc runs clockwise from the top).
      const a = -Math.PI / 2 + ring * Math.PI * 2;
      const px = x + Math.cos(a) * rx;
      const py = y + Math.sin(a) * ry;
      stage.fx.dab(px, py, 22, 22, PALETTE.glow, 0.5, 1, 1);
      stage.fx.dab(px, py, 8, 8, PALETTE.cream, 1, 0, 1);
    }
    stage.light(x, y - 30, 260 + 240 * ring, 'warm', 0.35 + 0.5 * ring);
    if (closed) {
      // Closed: a second ring runs outward once, and motes rise where the creature comes up.
      const flash = Math.max(0, 1 - out * 1.6);
      if (flash > 0 && !calm) {
        const r2 = rx * (1 + (1 - flash) * 0.7);
        g.ring(x, y, r2, r2 * SQ, PALETTE.glow, 10, 0, 0, 0, 0.8 * flash);
      }
      effects.lanternMotes(stage, x, y - 60, time, 9);
    }
    if (out > 0) {
      // It comes up out of the light: small and bright, then itself, with a hop.
      const ko = this.keeperOpts;
      const e = out * out * (3 - 2 * out);
      ko.pose = out < 1 ? 'happy' : 'idle';
      ko.flip = DRAWN_LEFT[this.s.keeper] ? !(x > this.tx) : x > this.tx;
      ko.scale = calm ? 1 : 0.35 + 0.65 * e;
      ko.hop = calm ? 0 : bell(out) * 46;
      ko.alpha = Math.min(1, out * 3);
      stage.sprite(this.s.keeper, x, y, ko);
      ko.alpha = 1;
      ko.scale = 1;
    }
  }

  /** An open hand, palm out, in ink and skin: `k` scales it round (x, y). */
  private hand(x: number, y: number, k: number, alpha: number): void {
    const fx = this.ctx.art?.stage.fx;
    if (!fx) return;
    const ink = PALETTE.ink;
    // Ink first, then skin inside it, so the outline is one line round the whole hand.
    for (let pass = 0; pass < 2; pass++) {
      const hex = pass === 0 ? ink : SKIN;
      const w = (pass === 0 ? 11 : 6) * k;
      const pad = pass === 0 ? 3 * k : 0;
      for (let i = 0; i < 4; i++) {
        const fxo = (i - 1.5) * 8.5 * k;
        const tip = (i === 1 || i === 2 ? 25 : 20) * k;
        fx.streak(x + fxo, y, x + fxo * 1.25, y - tip, w, hex, alpha);
      }
      fx.streak(x - 12 * k, y + 8 * k, x - 23 * k, y - 3 * k, w, hex, alpha);
      fx.dab(x, y + 8 * k, 15 * k + pad, 12 * k + pad, hex, alpha);
    }
  }
}
