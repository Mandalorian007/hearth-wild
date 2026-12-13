/**
 * Making a friend: the freed keeper in its meadow, and the ring of trust. The rules
 * (`rules/befriend`) own the rhythm; this scene is the hand that offers the berry and the
 * picture of how the keeper takes it. One prompt at a time, and it cannot be failed for good.
 *
 * The page shows a cost only when one is charged. While the flow does not take the berries
 * offered out of the pack (`flow.chargesMeadowBerries`, see the Requests in the workstream log)
 * the berry comes from the meadow's own bush: no pack count is shown and nothing is spent. When
 * the flow charges, the berries are the ones in the pack (what the last stage left, or the
 * kit's): each attempt takes one and the count is on the page; with none left the hand is held
 * out empty, so the meadow can always be finished.
 *
 * When the keeper trusts you the naming plate and the hearts stay until the traveller says
 * "Walk home together" (interact, confirm, or a click); nothing leaves the page on a timer.
 *
 * Dev only: `?bot=1` plays it with a steady hand; `?seed=` fixes the keeper's rhythm.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { AMBIENT, effects, PALETTE, PICTURE_BOOK_POST, type SpriteOpts } from '../../art';
import { BEFRIEND_RULES } from '../../content/befriend';
import { line } from '../../content/lines';
import { keeperName } from '../../content/lines/ui';
import type { GameCtx, GameScene } from '../../game/ctx';
import type { SceneParams } from '../../game/flow';
import { ensureSceneCss } from '../../game/scene-css';
import { type BefriendState, createBefriend, stepBefriend } from '../../rules/befriend';
import { button, chip, keyGlyph, lanternMeter, mountScreen } from '../../ui/kit';
import { keyText } from '../expedition/hud';
import { finishBefriend, guardRetreat, packBerries } from '../expedition/run-seam';
import { ensureSceneStyles } from '../expedition/styles';

const VIEW_W = 1920;
const HORIZON = 330;
const START_X = 520;
const START_Y = 760;
const HOME_X = 1210;
const HOME_Y = 730;
const WALK_SPEED = 300;
const MAX_STEP = 1 / 20;
/** The plate is read before the way home is offered (and before a press can take it). */
const READ_SECONDS = 1.6;
/** The dev bot stands by the plate this long after the way home is offered. */
const BOT_READ_SECONDS = 1.4;
const FADE_SECONDS = 0.7;
const NOTE_SECONDS = 2.4;
/** Drawn a little further off than the rules' distance, so two round bodies never overlap. */
const BODY_GAP = 56;

const CSS = /* css */ `
.tc-overlay .hw-befriend .hwx-veil { pointer-events: none; }
.tc-overlay .hwm-walk { display: flex; align-items: center; gap: 14px; font-size: 30px; padding: 12px 34px; }
.tc-overlay .hwm-walk[hidden] { display: none; }
.tc-overlay .hwm-walk .hw-key { min-width: 42px; height: 42px; font-size: 22px; }
`;

let visits = 0;

function setAttr(el: HTMLElement, name: string, on: boolean): void {
  if (el.hasAttribute(name) !== on) el.toggleAttribute(name, on);
}

class BefriendScene implements GameScene {
  readonly name = 'befriend';
  private ctx!: GameCtx;
  private s!: BefriendState;
  private root!: HTMLElement;
  private dispose: (() => void) | null = null;
  private hum: ReturnType<NonNullable<GameCtx['sound']>['trustHum']> | null = null;
  private readonly meter = lanternMeter(line('ui.befriend.trust'), 0);
  private readonly mood = chip(line('ui.befriend.calm'));
  private readonly promptBox = h('div', { class: 'hwx-prompt' });
  private readonly captionEl = h('div', { class: 'hwx-caption', 'data-hide': '' });
  private readonly bannerEl = h('div', { class: 'hwx-banner', 'data-hide': '' });
  private readonly veil = h('div', { class: 'hwx-veil' });
  private readonly stick: [number, number] = [0, 0];
  private readonly heroOpts: SpriteOpts = { pose: 'idle', flip: false };
  private readonly keeperOpts: SpriteOpts = { pose: 'idle', flip: true, hop: 0 };
  private bot = false;
  private botSince = 0;
  // The traveller and the keeper, now and a step ago (render interpolates).
  private tx = START_X;
  private ty = START_Y;
  private tpx = START_X;
  private tpy = START_Y;
  private kx = HOME_X;
  private ky = HOME_Y;
  private kpx = HOME_X;
  private kpy = HOME_Y;
  private moving = false;
  private faceLeft = false;
  private engaged = false;
  private near = false;
  private hop = 0;
  private startleT = 0;
  private noteId = '';
  private noteT = 0;
  private captionT = 0;
  private doneT = -1;
  private leaveT = -1;
  private left = false;
  private walk: HTMLButtonElement | null = null;
  /** Whether the flow takes the berries offered here out of the pack. */
  private charges = false;
  private promptShown = '';
  private trustShown = -1;
  private moodShown = '';
  private device = '';
  private pOffer = '';
  private pOpenHand = '';
  private readonly pHolding = line('meadow.holding');
  private readonly berriesN = h('span', null, '0');
  private berries = 0;
  private berriesShown = -1;
  private spent = 0;
  private release: (() => void) | null = null;

  constructor(private readonly params: SceneParams['befriend']) {}

  enter(ctx: GameCtx): void {
    this.ctx = ctx;
    let seed = (Math.imul(++visits, 2654435761) ^ 0x51ed) >>> 0;
    if (import.meta.env.DEV) {
      const q = new URLSearchParams(location.search);
      this.bot = q.get('bot') === '1';
      const fixed = Number(q.get('seed'));
      if (q.has('seed') && Number.isFinite(fixed)) seed = fixed >>> 0;
    }
    this.s = createBefriend(this.params.keeper, seed);
    ensureSceneStyles();
    ensureSceneCss('befriend', CSS);
    const screen = mountScreen(ctx, 'befriend');
    this.root = screen.element;
    this.dispose = screen.dispose;
    this.root.dataset.keeper = this.params.keeper;
    this.root.dataset.region = this.params.region;
    this.mood.classList.add('hwm-mood');
    this.charges =
      (ctx.flow as unknown as { chargesMeadowBerries?: boolean }).chargesMeadowBerries === true;
    this.berries = this.charges ? packBerries(ctx, this.params.region) : 0;
    const art = ctx.art;
    const walk = button(ctx, line('ui.befriend.walkHome'), () => this.leave(), {
      variant: 'primary',
    });
    walk.classList.add('hwm-walk');
    walk.dataset.action = 'walk-home';
    walk.prepend(keyGlyph(ctx, 'interact'));
    walk.hidden = true;
    this.walk = walk;
    const pack = chip(
      h(
        'span',
        { class: 'hwx-row' },
        line('meadow.berries'),
        art ? h('img', { src: art.iconUrl('resource:berries', 80), alt: '' }) : h('span'),
        this.berriesN,
      ),
    );
    pack.classList.add('hwx-pack', 'hwm-pack');
    this.root.append(
      // A pack count is a cost: it is on the page only when the berries really leave the pack.
      ...(this.charges ? [h('div', { class: 'hwx-tl' }, pack)] : []),
      // The one prompt, and under it the two things it is about: trust and mood.
      h(
        'div',
        { class: 'hwx-tc' },
        this.promptBox,
        h(
          'div',
          { class: 'hwm-trust' },
          h('span', { class: 'hwm-label' }, line('ui.befriend.trust')),
          this.meter.element,
          this.mood,
        ),
      ),
      h('div', { class: 'hwx-bottom' }, this.captionEl, walk),
      this.bannerEl,
      this.veil,
    );
    ctx.post?.set(PICTURE_BOOK_POST);
    ctx.music('meadow');
    ctx.sound?.ambience(null);
    // Walking home from the meadow asks first, as it does from a stage.
    this.release = guardRetreat(ctx, {
      body: line('meadow.retreat.body', { keeper: line(keeperName(this.params.keeper)) }),
    });
    this.sync();
  }

  exit(): void {
    this.release?.();
    this.release = null;
    this.hum?.stop(0.2);
    this.hum = null;
    this.dispose?.();
    this.dispose = null;
    this.walk = null;
  }

  pause(): void {
    this.hum?.stop(0.2);
    this.hum = null;
  }

  // ---- update ----

  update(dt: number): void {
    const ctx = this.ctx;
    const s = this.s;
    ctx.art?.stage.tick(dt);
    if (ctx.ui.stack.hasModal) return;
    const step = Math.min(dt, MAX_STEP);
    this.tpx = this.tx;
    this.tpy = this.ty;
    this.kpx = this.kx;
    this.kpy = this.ky;
    if (this.noteT > 0) this.noteT -= dt;
    if (this.startleT > 0) this.startleT -= dt;
    if (this.hop > 0) this.hop = Math.max(0, this.hop - dt * 3);
    if (this.captionT > 0) {
      this.captionT -= dt;
      if (this.captionT <= 0) setAttr(this.captionEl, 'data-hide', true);
    }

    if (this.doneT >= 0) {
      this.doneT += dt;
      if (this.leaveT >= 0) {
        this.leaveT += dt;
        this.veil.style.opacity = String(Math.min(1, this.leaveT / FADE_SECONDS));
        if (this.leaveT >= FADE_SECONDS && !this.left) {
          this.left = true;
          finishBefriend(ctx, this.spent);
        }
      } else if (this.doneT >= READ_SECONDS) {
        // The way home is offered once the plate has been up long enough to read; the press
        // must be a new one (interact is still held from the last offer when trust fills).
        if (this.walk?.hidden) {
          this.walk.hidden = false;
          this.root.dataset.prompt = 'ui.befriend.walkHome';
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

    const dx = HOME_X - this.tx;
    const dy = HOME_Y - this.ty;
    const gap = Math.hypot(dx, dy);
    this.near = this.engaged || gap <= BEFRIEND_RULES.offerRange;

    let want = this.bot ? this.botHolds() : ctx.input.held('interact');
    this.moving = false;
    if (!this.engaged) {
      // Walk up first. Once the berry is out, you stay where you knelt.
      let mx = 0;
      let my = 0;
      if (this.bot) mx = this.near ? 0 : 1;
      else {
        ctx.input.stick('moveLeft', 'moveRight', 'moveUp', 'moveDown', this.stick);
        mx = this.stick[0];
        my = this.stick[1];
      }
      if (!want && (mx !== 0 || my !== 0)) {
        this.moving = true;
        if (mx !== 0) this.faceLeft = mx < 0;
        this.tx = Math.max(120, Math.min(HOME_X - 280, this.tx + mx * WALK_SPEED * step));
        this.ty = Math.max(560, Math.min(960, this.ty + my * WALK_SPEED * step));
      }
      if (want && !this.near) {
        want = false;
        this.note('befriend.tooFar');
      }
      if (want) {
        this.engaged = true;
        this.faceLeft = false;
        this.caption(line(keeperName(s.keeper)), line(`befriend.rhythm.${s.keeper}`), 7);
        this.hum = ctx.sound?.trustHum() ?? null;
      }
    }

    if (this.engaged) {
      for (const e of stepBefriend(s, want, step)) {
        switch (e.type) {
          case 'attemptStart':
            // A berry from the pack, while there is one.
            if (!this.charges) ctx.sfx('eat', { gain: 0.5, rate: 1.3 });
            else if (this.berries > 0) {
              this.berries -= 1;
              this.spent += 1;
              ctx.sfx('eat', { gain: 0.5, rate: 1.3 });
            } else ctx.sfx('chip', { gain: 0.4 });
            break;
          case 'startle':
            // The tell: it hops back, the ring pales, the hum drops away.
            this.hop = 1;
            this.startleT = 0.5;
            if (this.hum) this.hum.startle();
            else ctx.sfx('startle');
            break;
          case 'sprung':
            ctx.sfx('trustDown');
            this.note('befriend.sprung');
            break;
          case 'settled':
            ctx.sfx('trustUp', { gain: 0.6 });
            this.note('befriend.settled');
            break;
          case 'restart':
            this.note('befriend.restart');
            break;
          case 'done':
            ctx.sfx('befriended');
            this.hum?.stop(0.6);
            this.hum = null;
            this.doneT = 0;
            this.bannerEl.replaceChildren(h('h2', null, line('befriend.done')));
            setAttr(this.bannerEl, 'data-hide', false);
            this.caption(line(keeperName(s.keeper)), line(`befriend.plate.${s.keeper}`), 99);
            setAttr(this.mood, 'data-hide', true);
            break;
        }
      }
      if (this.hum && s.mood === 'calm' && !s.done) this.hum.set(s.trust);
      // The keeper stands as far off as it trusts you.
      const nx = gap > 1 ? dx / gap : 1;
      const ny = gap > 1 ? dy / gap : 0;
      const k = 1 - Math.exp(-step * (s.mood === 'startled' ? 14 : 5));
      this.kx += (this.tx + nx * (s.distance + BODY_GAP) - this.kx) * k;
      this.ky += (this.ty + ny * (s.distance + BODY_GAP) - this.ky) * k;
    }
    this.sync();
  }

  /** A steady hand: let go a beat after the startle, offer again once it has settled. */
  private botHolds(): boolean {
    const s = this.s;
    if (!this.near) return false;
    if (s.mood === 'startled') {
      this.botSince += 1;
      return this.botSince < 12;
    }
    this.botSince = 0;
    return true;
  }

  /** "Walk home together": the page fades and the flow takes everyone home. Once. */
  private leave(): void {
    if (this.doneT < READ_SECONDS || this.leaveT >= 0) return;
    this.leaveT = 0;
    if (this.walk) this.walk.disabled = true;
  }

  private note(id: string): void {
    this.noteId = id;
    this.noteT = NOTE_SECONDS;
  }

  private caption(name: string, text: string, seconds: number): void {
    this.captionEl.replaceChildren(h('b', null, name), text);
    setAttr(this.captionEl, 'data-hide', false);
    this.captionT = seconds;
  }

  /** One prompt, and the facts on the root. */
  private sync(): void {
    const s = this.s;
    const root = this.root;
    const pct = Math.round(s.trust * 100);
    if (pct !== this.trustShown) {
      this.trustShown = pct;
      this.meter.set(s.trust);
      root.dataset.trust = String(pct);
    }
    const mood = s.done ? 'friends' : s.mood;
    if (mood !== this.moodShown) {
      this.moodShown = mood;
      root.dataset.mood = mood;
      this.mood.dataset.mood = mood;
      this.mood.textContent = line(
        s.mood === 'startled' ? 'ui.befriend.startled' : 'ui.befriend.calm',
      );
    }
    if (this.charges && this.berries !== this.berriesShown) {
      this.berriesShown = this.berries;
      this.berriesN.textContent = String(this.berries);
      root.dataset.berries = String(this.berries);
      this.promptShown = '';
    }
    setAttr(root, 'data-near', this.near);
    setAttr(root, 'data-holding', s.holding && !s.done);

    const device = this.ctx.input.lastDevice;
    if (device !== this.device) {
      this.device = device;
      this.pOffer = line('befriend.objective', { key: keyText(this.ctx, 'interact') });
      this.pOpenHand = line('meadow.offer.none', { key: keyText(this.ctx, 'interact') });
      this.promptShown = '';
    }
    let id = 'befriend.objective';
    if (s.done) id = '';
    else if (s.mood === 'startled')
      id = this.noteT > 0 && this.noteId === 'befriend.sprung' ? this.noteId : 'befriend.startled';
    else if (s.holding) id = 'befriend.holding';
    else if (this.noteT > 0) id = this.noteId;
    else if (!this.near) id = 'meadow.walk';
    if (id === this.promptShown) return;
    this.promptShown = id;
    if (id === '') {
      this.promptBox.replaceChildren();
      delete root.dataset.prompt;
      return;
    }
    // The offer names what is in the hand: a berry, or nothing once the pack is empty (a
    // berry already on offer stays on offer).
    let text = !this.charges || this.berries > 0 || s.offering ? this.pOffer : this.pOpenHand;
    if (id === 'meadow.walk') text = line(id, { keeper: line(keeperName(s.keeper)) });
    else if (id === 'befriend.holding') text = this.pHolding;
    else if (id !== 'befriend.objective') text = line(id);
    const el = chip(text, id === 'befriend.objective' ? 'lantern' : 'parchment');
    el.setAttribute('role', 'status');
    this.promptBox.replaceChildren(el);
    root.dataset.prompt = id;
  }

  // ---- render ----

  render(
    frame: Parameters<NonNullable<GameScene['render']>>[0],
    camera: Parameters<NonNullable<GameScene['render']>>[1],
    alpha: number,
  ): void {
    const stage = this.ctx.art?.stage;
    if (!stage) {
      frame.clear(0.5, 0.42, 0.25);
      return;
    }
    const s = this.s;
    const time = stage.time;
    const calm = stage.reducedMotion;
    const tx = this.tpx + (this.tx - this.tpx) * alpha;
    const ty = this.tpy + (this.ty - this.tpy) * alpha;
    const kx = this.kpx + (this.kx - this.kpx) * alpha;
    const ky = this.kpy + (this.ky - this.kpy) * alpha;
    camera.x = 0;
    camera.y = 0;
    camera.zoom = 1;
    stage.begin(camera, AMBIENT.gold, AMBIENT.gold, 0);
    const palette = `${this.params.region}:gold`;
    stage.field(palette, HORIZON);
    effects.pollen(stage, time, 22, 0, 0, VIEW_W, 1080);

    // The ring of trust, at the keeper's feet: gold closes as it trusts you; it pales and
    // jumps wide when the keeper startles, and a cream arc shows it settling.
    if (this.near && !s.done) {
      const wide = this.startleT > 0 && !calm ? 1 + this.startleT * 0.5 : 1;
      stage.ground.trustRing(kx, ky, s.mood === 'startled' ? 0 : s.trust, 120 * wide);
      if (s.mood === 'startled') {
        const r = 120 * wide;
        stage.ground.ring(
          kx,
          ky + 3,
          r,
          r * 0.35,
          PALETTE.page,
          7,
          0,
          0,
          0,
          0.9,
          Math.max(0.02, s.settle),
        );
      }
    } else if (!s.done) {
      // Too far to offer: show how close is close enough.
      stage.ground.ring(
        HOME_X,
        HOME_Y,
        BEFRIEND_RULES.offerRange,
        BEFRIEND_RULES.offerRange * 0.35,
        PALETTE.glow,
        5,
        18,
        16,
        calm ? 0 : time * 12,
        0.5,
      );
    }

    const ko = this.keeperOpts;
    ko.flip = kx > tx;
    ko.hop = calm ? 0 : Math.sin(Math.min(1, this.hop) * Math.PI) * 34;
    if (s.done) ko.pose = 'happy';
    else if (s.mood === 'startled') ko.pose = 'startled';
    else if (s.holding && Math.abs(this.kx - this.kpx) + Math.abs(this.ky - this.kpy) > 0.15)
      ko.pose = 'walk';
    else ko.pose = 'idle';
    stage.sprite(s.keeper, kx, ky, ko);

    const ho = this.heroOpts;
    ho.flip = this.faceLeft;
    ho.pose = this.moving ? 'walk' : s.done ? 'idle' : s.holding || this.engaged ? 'offer' : 'idle';
    stage.sprite('hero', tx, ty, ho);
    stage.light(tx + (this.faceLeft ? -18 : 18), ty - 58, 420, 'warm', 0.8);
    if (s.done) {
      stage.light(kx, ky - 50, 300, 'warm', 0.7);
      effects.hearts(stage, kx, ky - 130, time, 4);
    }
    stage.end(frame);
  }
}

export function createScene(ctx: GameCtx, params: SceneParams['befriend']): GameScene {
  void ctx;
  return new BefriendScene(params);
}
