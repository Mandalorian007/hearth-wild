/**
 * The expedition HUD: the lantern flame, the pack, the blessing slots, the Warden's ring, one
 * objective, one prompt. DOM over the canvas; every write is cached, so a quiet frame touches
 * nothing.
 */
import { h } from '@thunderclap-engine/engine/ui';
import { BLESSING_META } from '../../content/blessings';
import { line } from '../../content/lines';
import { blessingName, regionName } from '../../content/lines/ui';
import { STAGES } from '../../content/regions';
import type { Action } from '../../game/actions';
import type { GameCtx } from '../../game/ctx';
import {
  type CombatState,
  type Hollow,
  hollowsLeft,
  type WardenGuard,
  wardenAct,
  wardenActs,
  wardenGuard,
  wardenOpenLeft,
  wardenPhase,
  wardenPhases,
  wardenRingOpen,
  wardenRoundLeft,
  wardenSnagged,
} from '../../rules/combat';
import { MAX_SLOTS, type ResourceId } from '../../rules/types';
import {
  chip,
  keyGlyph,
  keyLabel,
  lanternMeter,
  mountScreen,
  objectiveChip,
  padLabel,
  promptChip,
} from '../../ui/kit';
import { touchKeepOut } from '../../ui/touch';
import { lootLine } from './carry';
import type { Banked } from './run-seam';
import { ensureSceneStyles } from './styles';

/** Hit numbers on screen at once (the oldest is reused). */
const HIT_NUMBERS = 10;
/** The numbers a strike can show, as text made once. */
const DIGITS: readonly string[] = Array.from({ length: 400 }, (_, i) => String(i));
const SLOT_ACTIONS: readonly Action[] = ['blessing1', 'blessing2', 'blessing3', 'blessing4'];
const STATUSES = ['rooted', 'soaked', 'burning', 'slowed', 'bramble', 'shield', 'murk'] as const;

/** The key for an action as plain text, for the device in the player's hands. */
export function keyText(ctx: GameCtx, action: Action): string {
  const pad = ctx.input.lastDevice === 'gamepad' ? padLabel(ctx, action) : null;
  return pad ?? keyLabel(ctx, action) ?? padLabel(ctx, action) ?? '';
}

/** A px length the touch layer set on the overlay root, or 0. */
function cssLength(el: HTMLElement | null, name: string): number {
  return el ? Number.parseFloat(el.style.getPropertyValue(name)) || 0 : 0;
}

function setAttr(el: HTMLElement, name: string, on: boolean): void {
  if (el.hasAttribute(name) !== on) el.toggleAttribute(name, on);
}

interface SlotEl {
  root: HTMLElement;
  tag: HTMLElement;
  state: string;
  /** The blessing is dimmed (its keeper hungry or tired): it works, a tier lower. */
  dimmed: boolean;
  /** Lit: the open ring is this blessing's own. */
  ring: boolean;
  cd: number;
}

export class Hud {
  readonly root: HTMLElement;
  private readonly screen: { dispose(): void };
  private readonly meter = lanternMeter(line('ui.hud.flame'));
  private readonly flameN = h('span', { class: 'hwx-flame-n' });
  private readonly berries: HTMLElement;
  private readonly tonics: HTMLElement;
  private readonly berriesN = h('span', null, '0');
  private readonly tonicsN = h('span', null, '0');
  private readonly eatKey: HTMLElement;
  private readonly statusEls: HTMLElement[] = [];
  private readonly objective = objectiveChip('');
  private readonly warden: HTMLElement;
  private readonly wardenName = h('div', { class: 'hwx-warden-name' });
  private readonly guard = h('div', { class: 'hwx-guard', role: 'meter' }, h('span'));
  /** How long the opening has left: a gold line under the bar that runs out. */
  private readonly openBar = h('div', { class: 'hwx-open', 'data-off': '' }, h('span'));
  private readonly pips = h('div', { class: 'hwx-pips' });
  /** "Round 1 of 2": what the dots count. */
  private readonly round = h('span', { class: 'hwx-round' });
  /** Why a swing does nothing right now and what to do; or that hits count. */
  private readonly guardNote = h('div', { class: 'hwx-guard-note', 'data-hide': '' });
  private readonly packNoteEl = h('span', { class: 'hwx-pack-note', 'data-hide': '' });
  private readonly gainEl = h('span', { class: 'hwx-flame-gain', 'data-hide': '' });
  private readonly downEl = h(
    'div',
    { class: 'hwx-down', 'data-hide': '', 'aria-hidden': 'true' },
    h('span', null, ''),
  );
  private readonly light = h('span', null, '0');
  private readonly loot = h('span', null, '');
  private readonly carry: HTMLElement;
  private readonly slots: SlotEl[] = [];
  private readonly sidestep: SlotEl;
  private readonly promptBox = h('div', { class: 'hwx-prompt' });
  private readonly captionEl = h('div', { class: 'hwx-caption', 'data-hide': '' });
  /** Where a Warden's line stands when it is said at the top of the page. */
  private readonly sayTop = h('div', { class: 'hwx-say-top' });
  private bottomEl!: HTMLElement;
  /** Gold numbers where strikes land: a fixed handful, reused. */
  private readonly nums: HTMLElement[] = [];
  private numNext = 0;
  private readonly bannerEl = h('div', { class: 'hwx-banner', 'data-hide': '' });
  private readonly veil = h('div', { class: 'hwx-veil' });
  /** The cold of the murk closing in round the page: frost, because at the full it takes flame. */
  private readonly chillEl = h('div', { class: 'hwx-chill', 'aria-hidden': 'true' });
  private chillShown = -1;
  /** One pip a lamp, under "Light the way": gold once it burns. */
  private readonly lamps = h('span', { class: 'hwx-lamps', 'data-hide': '' });
  private lampsShown = -1;
  private stonesShown = -1;
  private goalShown = -1;
  private readonly dim = h('div', { class: 'hwx-dim', 'aria-hidden': 'true' });
  private readonly arrow = h('div', { class: 'hwx-arrow', 'data-hide': '', 'aria-hidden': 'true' });
  private readonly goalName = h('span');
  private readonly goalEl = h(
    'div',
    { class: 'hwx-goal', 'data-hide': '', 'aria-hidden': 'true' },
    this.goalName,
  );
  private readonly flameRow: HTMLElement;

  // Caches of what is on screen.
  private flameShown = -1;
  private berriesShown = -1;
  private tonicsShown = -1;
  private nextShown = '';
  private statusShown = 0;
  private objectiveShown = '';
  private leftShown = -1;
  private deviceShown = '';
  private promptText = '';
  private arrowX = -1;
  private arrowY = -1;
  private arrowA = -99;
  private guardShown = -1;
  private phaseShown = -1;
  private brokenShown = -1;
  private wardenShown = false;
  private roundT = 0;
  private lightShown = -1;
  private lootShown = '';
  private promptShown = '';
  private holdShown = 0;
  private captionT = 0;
  private openShown = -1;
  private numbersShown = 0;
  private captionTop = false;
  private veilShown = -1;
  private pulseT = 0;
  private chipT = 0;
  private healT = 0;
  private goalX = -1;
  private goalY = -1;
  private downX = -1;
  private downY = -1;
  private noteShown = '';
  private blockT = 0;
  private packNoteT = 0;
  private busyShown = false;
  private nextTitled = '';
  private packNoteShown = '';
  private gainT = 0;
  private gainShown = 0;
  private promptEl: HTMLElement | null = null;
  private readonly data: Record<string, string | number> = {};

  constructor(
    private readonly ctx: GameCtx,
    s: CombatState,
    /** Loot and Light banked by the run's earlier stages: the carry line counts them too. */
    private readonly banked: Banked = { loot: {}, light: 0 },
  ) {
    ensureSceneStyles();
    const screen = mountScreen(ctx, 'expedition');
    this.screen = screen;
    this.root = screen.element;
    const art = ctx.art;
    const icon = (id: string, size: number): HTMLElement =>
      art ? h('img', { src: art.iconUrl(id, size), alt: '' }) : h('span');

    // Top left: the flame, the pack, what ails you.
    this.berries = h('span', { class: 'hwx-item' }, icon('resource:berries', 80), this.berriesN);
    this.tonics = h('span', { class: 'hwx-item' }, icon('resource:tonics', 80), this.tonicsN);
    this.berries.title = line('expedition.pack.berries');
    this.tonics.title = line('expedition.pack.tonics');
    this.eatKey = keyGlyph(ctx, 'eat');
    const pack = chip(
      h('span', { class: 'hwx-row' }, this.eatKey, this.berries, this.tonics, this.packNoteEl),
    );
    this.packNoteEl.setAttribute('role', 'status');
    pack.classList.add('hwx-pack');
    pack.setAttribute('aria-label', line('ui.hud.pack'));
    const statusRow = h('div', { class: 'hwx-row' });
    for (const id of STATUSES) {
      const el = chip(line(`expedition.status.${id}`));
      el.classList.add('hwx-status');
      if (id !== 'shield') el.dataset.harm = '';
      el.dataset.hide = '';
      el.dataset.status = id;
      this.statusEls.push(el);
      statusRow.append(el);
    }
    // A tonic is shown once there is one to drink (an empty bottle means nothing yet).
    this.tonics.dataset.hide = '';
    this.flameRow = h(
      'div',
      { class: 'hwx-row hwx-flame-row' },
      this.meter.element,
      this.flameN,
      this.gainEl,
    );
    const tl = h('div', { class: 'hwx-tl' }, this.flameRow, pack, statusRow);

    // Top centre: the one objective; on a Warden's ground, one strip in its place that says
    // everything about the fight: whose ring, which round, how much is left, whether hits count.
    this.guardNote.setAttribute('role', 'status');
    this.warden = h(
      'div',
      { class: 'hwx-warden', 'data-hide': '' },
      h('div', { class: 'hwx-warden-head' }, this.wardenName, this.pips, this.round),
      this.guard,
      this.openBar,
      this.guardNote,
    );
    this.objective.element.append(this.lamps);
    const tc = h('div', { class: 'hwx-tc' }, this.objective.element, this.warden);

    // Top right: where you are and what you carry home.
    const dest = s.stage.destination;
    const total = STAGES[dest].length;
    // "Stage", the map's word; a Warden's stage says whose ground it is.
    const stageId =
      dest === 'ringworks'
        ? 'expedition.stage.ringworks'
        : s.stage.ground === 'glade'
          ? 'expedition.stage'
          : 'expedition.stage.warden';
    const where = chip(
      `${line(regionName(dest))} · ${line(stageId, { stage: s.stage.index + 1, total })}`,
      'dusk',
    );
    where.classList.add('hwx-where');
    this.carry = chip(
      h(
        'span',
        { class: 'hwx-row' },
        icon('mote', 68),
        h('span', { class: 'hwx-carry-label' }, line('ui.hud.light')),
        this.light,
        this.loot,
      ),
    );
    this.carry.classList.add('hwx-carry');
    this.carry.setAttribute('aria-label', line('ui.hud.light'));
    const tr = h('div', { class: 'hwx-tr' }, where, this.carry);

    // Bottom: one prompt, a line of speech, and the hands.
    const bar = h('div', { class: 'hwx-bar', role: 'group' });
    bar.append(this.act('strike', line('expedition.action.strike')).root);
    this.sidestep = this.act('sidestep', line('expedition.action.sidestep'));
    bar.append(this.sidestep.root);
    // All four blessing slots, always: carried, open and empty, or not open yet. A slot that
    // is not open has no key (the key would do nothing).
    const slots = s.traveller.slots;
    const row = h('div', { class: 'hwx-row' });
    let carried = 0;
    for (let i = 0; i < MAX_SLOTS; i++) {
      const slot = slots[i] ?? null;
      const open = i < slots.length;
      const tag = h('span', { class: 'hwx-slot-tag', 'data-hide': '' });
      const root = h(
        'div',
        { class: 'hwx-slot', 'data-kind': 'blessing', 'data-slot': String(i) },
        slot
          ? icon(`blessing:${slot.blessing}`, 152)
          : h(
              'span',
              { class: 'hwx-slot-word' },
              line(open ? 'expedition.slot.empty.word' : 'expedition.slot.shut.word'),
            ),
        h('span', { class: 'hwx-sweep' }),
        tag,
      );
      if (open) root.append(keyGlyph(ctx, SLOT_ACTIONS[i]!));
      else root.dataset.state = 'shut';
      root.title = slot
        ? line(blessingName(slot.blessing))
        : line(open ? 'expedition.slot.empty' : 'expedition.slot.shut');
      root.setAttribute('aria-label', root.title);
      if (slot) {
        root.dataset.blessing = slot.blessing;
        carried++;
      }
      row.append(root);
      if (open) this.slots.push({ root, tag, state: '', dimmed: false, ring: false, cd: -1 });
    }
    const blessings = h(
      'div',
      { class: 'hwx-blessings', role: 'group' },
      h(
        'span',
        { class: 'hwx-blessings-label' },
        line(carried > 0 ? 'expedition.slots' : 'expedition.slots.none'),
      ),
      row,
    );
    blessings.dataset.carried = String(carried);
    blessings.dataset.open = String(slots.length);
    bar.append(blessings);
    const bottom = h('div', { class: 'hwx-bottom' }, this.captionEl, this.promptBox, bar);
    this.bottomEl = bottom;
    const numbers = h('div', { class: 'hwx-nums', 'aria-hidden': 'true' });
    for (let i = 0; i < HIT_NUMBERS; i++) {
      const el = h('span', { class: 'hwx-num', 'data-hide': '' });
      this.nums.push(el);
      numbers.append(el);
    }

    this.root.append(
      this.dim,
      this.veil,
      this.chillEl,
      this.arrow,
      this.goalEl,
      this.downEl,
      numbers,
      this.sayTop,
      tl,
      tc,
      tr,
      bottom,
      this.bannerEl,
    );
    this.root.dataset.destination = dest;
    this.root.dataset.stage = String(s.stage.index + 1);
    this.root.dataset.of = String(total);
  }

  private act(action: Action, word: string): SlotEl {
    const root = h(
      'div',
      { class: 'hwx-slot', 'data-kind': 'act', 'data-act': action },
      h('span', { class: 'hwx-slot-word' }, word),
      h('span', { class: 'hwx-sweep' }),
      keyGlyph(this.ctx, action),
    );
    return { root, tag: root, state: '', dimmed: false, ring: false, cd: -1 };
  }

  /** A `data-*` fact on the screen root (tests and tools read these). */
  fact(name: string, value: string | number): void {
    if (this.data[name] === value) return;
    this.data[name] = value;
    this.root.dataset[name] = typeof value === 'number' ? String(value) : value;
  }

  /** Bring every readout up to the sim. */
  sync(s: CombatState, boss: Hollow | null, dt: number): void {
    const t = s.traveller;
    const flame = Math.max(0, Math.ceil(t.flame));
    if (flame !== this.flameShown) {
      this.flameShown = flame;
      this.meter.set(t.flame / t.maxFlame);
      this.flameN.textContent = `${flame} / ${Math.round(t.maxFlame)}`;
    }
    if (t.berries !== this.berriesShown) {
      this.berriesShown = t.berries;
      this.berriesN.textContent = String(t.berries);
      setAttr(this.berries, 'data-none', t.berries === 0);
    }
    if (t.tonics !== this.tonicsShown) {
      this.tonicsShown = t.tonics;
      this.tonicsN.textContent = String(t.tonics);
      setAttr(this.tonics, 'data-none', t.tonics === 0);
      if (t.tonics > 0) setAttr(this.tonics, 'data-hide', false);
    }
    const next = t.nextEat ?? '';
    if (next !== this.nextShown) {
      this.nextShown = next;
      setAttr(this.berries, 'data-next', next === 'berry');
      setAttr(this.tonics, 'data-next', next === 'tonic');
      setAttr(this.eatKey, 'data-hide', next === '');
    }
    // A berry still working: the Eat key waits, and looks it.
    const busy = t.eating !== null && t.eatT > 0;
    if (busy !== this.busyShown) {
      this.busyShown = busy;
      setAttr(this.eatKey, 'data-busy', busy);
      this.fact('eating', busy ? 1 : 0);
    }
    if (next !== this.nextTitled) {
      this.nextTitled = next;
      this.eatKey.title =
        next === 'tonic'
          ? line('expedition.pack.drink')
          : next === 'berry'
            ? line('expedition.pack.eat')
            : line('ui.hud.packEmpty');
    }

    const bits =
      (t.rooted > 0 ? 1 : 0) |
      (t.soaked > 0 ? 2 : 0) |
      (t.burning > 0 ? 4 : 0) |
      (t.slowed > 0 ? 8 : 0) |
      (t.inBramble ? 16 : 0) |
      (t.shieldHits > 0 ? 32 : 0) |
      (s.chill > 0 ? 64 : 0);
    if (bits !== this.statusShown) {
      this.statusShown = bits;
      for (let i = 0; i < this.statusEls.length; i++) {
        setAttr(this.statusEls[i]!, 'data-hide', (bits & (1 << i)) === 0);
      }
    }

    // The objective: one line, always.
    const o = s.objective;
    const device = this.ctx.input.lastDevice;
    // A true countdown: every Hollow still to break in the stage, waves not yet risen included.
    // It only ever falls (rules/combat `hollowsLeft`); `o.left` counts the ones standing now.
    const left = o.id === 'breakHollows' ? hollowsLeft(s) : 0;
    if (o.id !== this.objectiveShown || left !== this.leftShown || device !== this.deviceShown) {
      this.objectiveShown = o.id;
      this.leftShown = left;
      this.deviceShown = device;
      // A glade that is reached, not cleared (the slide), says where to: the marker alone does
      // not say that standing to fight is not the point.
      const reach = o.id === 'followPath' && s.stage.goal === 'reach';
      let text =
        o.id === 'lightWay'
          ? line('expedition.objective.lightWay')
          : reach
            ? line('expedition.objective.reach')
            : line(`objective.${o.id}`, {
                warden: o.warden ? line(`warden.${o.warden}.name`) : '',
                key: keyText(this.ctx, 'interact'),
              });
      if (o.id === 'breakHollows' && left > 0) {
        text = line('expedition.objective.left', { objective: text, left });
      }
      this.objective.set(text);
      // The way on is the next thing to do, so it is gold (yours), not struck through.
      if (o.id === 'wayOpen') this.objective.element.dataset.tone = 'lantern';
      else delete this.objective.element.dataset.tone;
      this.fact('objective', o.id);
      this.fact('reach', reach ? 1 : 0);
      this.fact('left', left);
    }

    // "Light the way": a pip a lamp this gate waits for, gold once it burns.
    const of = o.id === 'lightWay' ? (o.of ?? 0) : 0;
    const pipKey = of * 16 + (o.id === 'lightWay' ? (o.lit ?? 0) : 0);
    if (pipKey !== this.lampsShown) {
      this.lampsShown = pipKey;
      setAttr(this.lamps, 'data-hide', of === 0);
      while (this.lamps.childElementCount < of) this.lamps.append(h('i', null));
      for (let i = 0; i < this.lamps.childElementCount; i++) {
        const el = this.lamps.children[i] as HTMLElement;
        setAttr(el, 'data-hide', i >= of);
        setAttr(el, 'data-lit', i < (o.lit ?? 0));
      }
    }
    // The shape of the road, for tests and the cold rim: lamps lit, the chill, the way on.
    let lit = 0;
    for (const st of s.stones) if (st.lit) lit++;
    if (lit !== this.stonesShown) {
      this.stonesShown = lit;
      this.fact('stones', `${lit}/${s.stones.length}`);
    }
    const chill = Math.round(s.chill * 20);
    if (chill !== this.chillShown) {
      this.chillShown = chill;
      this.chillEl.style.opacity = String(chill / 20);
      this.fact('chill', chill * 5);
    }
    const m = s.pathMarker;
    const goal = m ? Math.round(m.x / 10) * 4096 + Math.round(m.y / 10) : -1;
    if (goal !== this.goalShown) {
      this.goalShown = goal;
      this.fact('goal', m ? `${Math.round(m.x / 10) * 10},${Math.round(m.y / 10) * 10}` : '');
    }

    // The Warden's ring, while it holds. Once it breaks there is nothing left to empty.
    const show = boss !== null && boss.boss !== null && boss.state !== 'kneel';
    if (show !== this.wardenShown) {
      this.wardenShown = show;
      setAttr(this.warden, 'data-hide', !show);
      // The strip names the Warden and the goal: the objective chip would only say it twice.
      setAttr(this.objective.element, 'data-hide', show);
      if (boss?.boss) {
        const id = boss.boss.warden;
        this.wardenName.textContent = line(`warden.${id}.name`);
        this.goalName.textContent = line(`warden.${id}.name`);
        this.guard.setAttribute(
          'aria-label',
          id === 'ringwright'
            ? line('ui.hud.ringwrightRing')
            : line('ui.hud.wardenRing', { warden: line(`warden.${id}.name`) }),
        );
        this.pips.replaceChildren();
        for (let i = 0; i < boss.boss.phases; i++)
          this.pips.append(h('span', { class: 'hwx-pip' }));
        this.phaseShown = -1;
      }
    }
    if (boss?.boss) {
      const quiet = boss.state === 'kneel';
      // This round's bar: full when the round starts, empty when it ends (rules: wardenRoundLeft).
      const g = quiet ? 0 : Math.round(wardenRoundLeft(s) * 200);
      if (g !== this.guardShown) {
        this.guardShown = g;
        this.guard.style.setProperty('--v', String(g / 200));
        this.guard.setAttribute('aria-valuenow', String(Math.round(g / 2)));
        // The ring is broken: no frost left to show, so the bar and its pips go.
        setAttr(this.guard, 'data-hide', quiet);
        setAttr(this.pips, 'data-hide', quiet);
      }
      const phase = quiet ? boss.boss.phases : boss.boss.phase;
      if (phase !== this.phaseShown) {
        this.phaseShown = phase;
        this.round.textContent = quiet
          ? ''
          : wardenActs(s) > 0
            ? line('expedition.warden.act', { n: wardenAct(s), m: wardenActs(s) })
            : line('expedition.warden.round', { n: wardenPhase(s), m: wardenPhases(s) });
        const pips = this.pips.children;
        for (let i = 0; i < pips.length; i++) {
          setAttr(pips[i] as HTMLElement, 'data-broken', i < phase);
          setAttr(pips[i] as HTMLElement, 'data-now', i === phase);
        }
        // A new round: the strip says so, so a full bar again is no surprise.
        if (phase > 0 && !quiet) {
          setAttr(this.round, 'data-new', true);
          this.roundT = 3;
        }
        this.fact('phase', phase);
      }
      if (boss.boss.ringsBroken.length !== this.brokenShown) {
        this.brokenShown = boss.boss.ringsBroken.length;
        this.fact('rings', this.brokenShown);
      }
    }

    // Can the Warden be hurt right now? Say so in words, beside the bar.
    const guard: WardenGuard = show ? wardenGuard(s) : 'absent';
    let note = '';
    // One word for each state, the same on every Warden: closed (answer its move), open
    // (strike now), or what is in the way (a shell, a wick's light).
    if (guard === 'shell' || guard === 'wick' || guard === 'closed') note = guard;
    else if (guard === 'open') note = wardenSnagged(s) ? 'snagged' : 'open';
    if (boss?.state === 'rising') note = '';
    if (note !== this.noteShown) {
      this.noteShown = note;
      setAttr(this.guardNote, 'data-hide', note === '');
      if (note !== '') {
        this.guardNote.textContent = line(`expedition.warden.${note}`);
        this.guardNote.dataset.guard = note;
      }
      // A shut guard looks shut: the bar is barred over until the shell or the wick is gone.
      setAttr(this.guard, 'data-shut', note === 'shell' || note === 'wick' || note === 'closed');
      const open = note === 'open' || note === 'snagged';
      setAttr(this.guard, 'data-open', open);
      setAttr(this.openBar, 'data-off', !open);
    }
    if (guard === 'open') {
      const left = Math.round(wardenOpenLeft(s) * 60);
      if (left !== this.openShown) {
        this.openShown = left;
        this.openBar.style.setProperty('--v', String(left / 60));
      }
    }
    this.fact('guard', guard);

    const light = t.light + this.banked.light;
    if (light !== this.lightShown) {
      this.lightShown = light;
      this.light.textContent = String(light);
    }

    // Slots: ready, cooling (a sweep) or active (Stone Skin while the shell holds). A dimmed
    // blessing still casts (a tier lower, never below I), so it keeps its sweep and its glow;
    // `data-dimmed` only greys its picture and the tag says so.
    const ringOpen = wardenRingOpen(s);
    let ringSlot = -1;
    for (let i = 0; i < this.slots.length; i++) {
      const el = this.slots[i]!;
      const slot = t.slots[i];
      let state = 'empty';
      let cd = 0;
      const dimmed = !!slot?.dimmed;
      if (slot) {
        const up = slot.blessing === 'stoneSkin' && t.shieldHits > 0;
        if (up) state = 'active';
        else if (slot.cooldown > 0) {
          state = 'cooling';
          cd = Math.ceil((slot.cooldown / Math.max(0.01, slot.cooldownMax)) * 48) / 48;
        } else state = 'ready';
      }
      // The Ringwright's guard is open on this blessing's own ring: cast now and the ring cracks.
      const ring =
        state === 'ready' &&
        ringOpen !== null &&
        BLESSING_META[slot!.blessing].element === ringOpen;
      if (ring) ringSlot = i;
      if (state !== el.state || dimmed !== el.dimmed || ring !== el.ring) {
        el.state = state;
        el.dimmed = dimmed;
        el.ring = ring;
        el.root.dataset.state = state;
        setAttr(el.root, 'data-dimmed', dimmed);
        setAttr(el.root, 'data-ring', ring);
        const word = ring
          ? line('expedition.slot.ring')
          : state === 'active'
            ? line('expedition.slot.active')
            : dimmed
              ? line('ui.hud.blessingDimmed')
              : '';
        el.tag.textContent = word;
        setAttr(el.tag, 'data-hide', word === '');
      }
      if (cd !== el.cd) {
        el.cd = cd;
        el.root.style.setProperty('--cd', String(cd));
      }
    }
    // Which slot is lit for the open ring, counted from 1 (0: none).
    this.fact('ringSlot', ringSlot + 1);
    const sc =
      t.sidestepCooldown > 0
        ? Math.ceil((t.sidestepCooldown / Math.max(0.01, t.sidestepCooldownMax)) * 24) / 24
        : 0;
    if (sc !== this.sidestep.cd) {
      this.sidestep.cd = sc;
      this.sidestep.root.style.setProperty('--cd', String(sc));
    }

    if (this.captionT > 0) {
      this.captionT -= dt;
      if (this.captionT <= 0) {
        setAttr(this.captionEl, 'data-hide', true);
        this.fact('say', '');
      }
    }
    if (this.roundT > 0) {
      this.roundT -= dt;
      if (this.roundT <= 0) setAttr(this.round, 'data-new', false);
    }
    if (this.chipT > 0) {
      this.chipT -= dt;
      if (this.chipT <= 0) setAttr(this.guard, 'data-chip', false);
    }
    if (this.blockT > 0) {
      this.blockT -= dt;
      if (this.blockT <= 0) {
        setAttr(this.guard, 'data-block', false);
        setAttr(this.guardNote, 'data-block', false);
      }
    }
    if (this.packNoteT > 0) {
      this.packNoteT -= dt;
      if (this.packNoteT <= 0) {
        this.packNoteShown = '';
        setAttr(this.packNoteEl, 'data-hide', true);
      }
    }
    if (this.gainT > 0) {
      this.gainT -= dt;
      if (this.gainT <= 0) {
        this.gainShown = 0;
        setAttr(this.gainEl, 'data-hide', true);
      }
    }
    if (this.healT > 0) {
      this.healT -= dt;
      if (this.healT <= 0) setAttr(this.flameRow, 'data-heal', false);
    }
    if (this.pulseT > 0) {
      this.pulseT -= dt;
      if (this.pulseT <= 0) setAttr(this.carry, 'data-pulse', false);
    }
  }

  /** What was gathered: the pack line grows. */
  gathered(loot: Partial<Record<ResourceId, number>>, pulse = true): void {
    const text = lootLine(this.banked.loot, loot);
    if (text !== this.lootShown) {
      this.lootShown = text;
      this.loot.textContent = text;
    }
    if (pulse) this.pulse();
  }

  /** The flame is low: the dark closes in round the page (never frost: nothing here harms). */
  low(on: boolean): void {
    setAttr(this.root, 'data-low', on);
  }

  /** A blow landed on the Warden: its frost bar jumps. */
  chipped(): void {
    this.chipT = 0.14;
    setAttr(this.guard, 'data-chip', true);
  }

  /** A swing the Warden's shell or wick turned away: the bar shudders and its reason shows. */
  blocked(): void {
    this.blockT = 0.3;
    setAttr(this.guard, 'data-block', true);
    setAttr(this.guardNote, 'data-block', true);
  }

  /** A word beside the pack for a moment (still eating, flame full, pack empty). */
  packNote(text: string, seconds = 1.6): void {
    this.packNoteT = seconds;
    if (text === this.packNoteShown) return;
    this.packNoteShown = text;
    this.packNoteEl.textContent = text;
    setAttr(this.packNoteEl, 'data-hide', false);
  }

  /** Flame won back by breaking a Hollow: "+3" beside the flame, so the rise has a reason. */
  gain(n: number): void {
    if (n <= 0) return;
    this.gainShown = this.gainT > 0 ? this.gainShown + n : n;
    this.gainT = 1.1;
    this.gainEl.textContent = line('expedition.flame.gain', { n: this.gainShown });
    setAttr(this.gainEl, 'data-hide', false);
  }

  /** "Out of the fight" over a stilled companion (frame px); hidden when there is none. */
  down(show: boolean, x = 0, y = 0): void {
    const qx = show ? Math.round(x / 6) : -1;
    const qy = show ? Math.round(y / 6) : -1;
    if (qx === this.downX && qy === this.downY) return;
    if (show !== this.downX >= 0) setAttr(this.downEl, 'data-hide', !show);
    this.downX = qx;
    this.downY = qy;
    if (show) {
      this.downEl.style.setProperty('--x', String(qx * 6));
      this.downEl.style.setProperty('--y', String(qy * 6));
    }
  }

  /** Food eaten: the flame meter glows warm for a moment. */
  healed(): void {
    this.healT = 0.9;
    setAttr(this.flameRow, 'data-heal', true);
  }

  /** The Warden's name, in gold, over the Warden (frame px); hidden when there is none. */
  goal(show: boolean, x = 0, y = 0): void {
    const qx = show ? Math.round(x / 6) : -1;
    const qy = show ? Math.round(y / 6) : -1;
    if (qx === this.goalX && qy === this.goalY) return;
    this.goalX = qx;
    this.goalY = qy;
    setAttr(this.goalEl, 'data-hide', !show);
    if (show) {
      // Two small numbers; the transform itself lives in the stylesheet.
      this.goalEl.style.setProperty('--x', String(qx * 6));
      this.goalEl.style.setProperty('--y', String(qy * 6));
    }
  }

  pulse(): void {
    this.pulseT = 0.5;
    setAttr(this.carry, 'data-pulse', true);
  }

  /** The one prompt chip; `null` clears it. `key` names the prompt for tests. */
  prompt(
    key: string | null,
    action: Action | null = null,
    text = '',
    tone: 'parchment' | 'lantern' = 'parchment',
  ): void {
    const id = key ?? '';
    if (id === this.promptShown && text === this.promptText) return;
    this.promptShown = id;
    this.promptText = text;
    if (key === null) {
      this.promptEl = null;
      this.promptBox.replaceChildren();
      delete this.root.dataset.prompt;
      return;
    }
    // "Hold {key} to gather wood": the key's own glyph sits where the line names it (touch reads
    // the glyph and names its button there). Without a {key}, the glyph leads.
    const at = action ? text.indexOf('{key}') : -1;
    let el: HTMLElement;
    if (action && at >= 0) {
      el = chip(h('span', null, text.slice(0, at)), tone);
      el.classList.add('hw-prompt');
      el.append(keyGlyph(this.ctx, action), h('span', null, text.slice(at + 5)));
    } else el = action ? promptChip(this.ctx, action, text, tone) : chip(text, tone);
    el.setAttribute('role', 'status');
    // The hold so far goes on the chip itself (touch reads it there, as at the hearth).
    if (this.holdShown > 0) el.style.setProperty('--hold', String(this.holdShown));
    this.promptEl = el;
    this.promptBox.replaceChildren(el);
    this.root.dataset.prompt = key;
  }

  /** How far a hold has come, 0..1: the bar under the prompt (the same bar as at the hearth). */
  hold(u: number): void {
    const v = Math.round(Math.max(0, Math.min(1, u)) * 50) / 50;
    if (v === this.holdShown) return;
    this.holdShown = v;
    this.promptEl?.style.setProperty('--hold', String(v));
    this.fact('hold', v);
  }

  /**
   * A line of speech. A Warden's line in a fight stands in the top third (`top`), under the
   * strip; anything else, and a line the fight would cover up there, at the foot of the page.
   */
  caption(name: string, text: string, seconds: number, top = false): void {
    this.captionEl.replaceChildren(h('b', null, name), text);
    setAttr(this.captionEl, 'data-hide', false);
    this.captionT = seconds;
    this.captionPlace(top);
    this.fact('say', text);
  }

  /** Move the line that is up to the top or the foot of the page (no-op when it is there). */
  captionPlace(top: boolean): void {
    this.fact('sayAt', top ? 'top' : 'bottom');
    if (top === this.captionTop) return;
    this.captionTop = top;
    if (top) this.sayTop.append(this.captionEl);
    else this.bottomEl.prepend(this.captionEl);
  }

  /**
   * A small gold number rising where a strike landed (frame px). One of a fixed handful of
   * elements is reused; the rise is the stylesheet's, so nothing is touched again per frame.
   */
  number(amount: number, x: number, y: number, heavy: boolean): void {
    const el = this.nums[this.numNext]!;
    this.numNext = (this.numNext + 1) % this.nums.length;
    const n = Math.max(1, Math.round(amount));
    el.textContent = n < DIGITS.length ? DIGITS[n]! : String(n);
    el.style.setProperty('--x', String(Math.round(x)));
    el.style.setProperty('--y', String(Math.round(y)));
    setAttr(el, 'data-heavy', heavy);
    // Two names for the same rise: swapping them restarts it without reading the layout.
    el.dataset.go = el.dataset.go === 'a' ? 'b' : 'a';
    setAttr(el, 'data-hide', false);
    this.numbersShown += 1;
    this.fact('numbers', this.numbersShown);
  }

  /** A line cut short (its beat was skipped): it stays no longer than `seconds`. */
  captionCut(seconds: number): void {
    if (this.captionT > seconds) this.captionT = seconds;
  }

  /** Whose figure "out of the fight" is said over (the Warden's own companion, by name). */
  downName(text: string): void {
    const span = this.downEl.firstElementChild;
    if (span && span.textContent !== text) span.textContent = text;
  }

  get captionLeft(): number {
    return this.captionT;
  }

  /** The big words across the page (a stage cleared, a ring broken, the fall). */
  banner(title: string | null, body = ''): void {
    if (title === null) {
      setAttr(this.bannerEl, 'data-hide', true);
      return;
    }
    this.bannerEl.replaceChildren(h('h2', null, title), ...(body ? [h('p', null, body)] : []));
    this.bannerEl.setAttribute('role', 'status');
    setAttr(this.bannerEl, 'data-hide', false);
  }

  /** Fade the page out (0..1). */
  fade(u: number): void {
    const v = Math.round(Math.max(0, Math.min(1, u)) * 40) / 40;
    if (v === this.veilShown) return;
    this.veilShown = v;
    this.veil.style.opacity = String(v);
  }

  /**
   * How far the touch controls reach into the frame from its bottom corners, in design px (zero
   * when the hands are hidden), and the pause button's box where it sits on the page (`pr` 0 when
   * it is hidden or out in a side bar). Read from the touch layer twice a second: things the
   * scene places itself (the arrow, the Warden's name) keep out of these.
   */
  readonly keep = {
    lw: 0,
    lh: 0,
    rw: 0,
    rh: 0,
    pl: 0,
    pt: 0,
    pr: 0,
    pb: 0,
    /** Buttons, Use, stick, pause: left, top, right, bottom each, frame px; zeros when empty. */
    boxes: new Float64Array(16),
  };
  private keepT = 0;
  private overlay: HTMLElement | null = null;

  touchKeep(dt: number): void {
    this.keepT -= dt;
    if (this.keepT > 0) return;
    this.keepT = 0.5;
    this.overlay ??= this.root.closest<HTMLElement>('.tc-overlay');
    const ov = this.overlay;
    const keep = this.keep;
    const box = this.ctx.surface.canvas.getBoundingClientRect();
    const k = box.width > 0 ? 1920 / box.width : 0;
    keep.lw = cssLength(ov, '--hw-touch-left-w') * k;
    keep.lh = cssLength(ov, '--hw-touch-left-h') * k;
    keep.rw = cssLength(ov, '--hw-touch-right-w') * k;
    keep.rh = cssLength(ov, '--hw-touch-right-h') * k;
    // Every box the touch layer publishes (the buttons, Use in its own place, the stick, pause),
    // in frame px: the arrow to the way on stands clear of each.
    const shown = ov ? touchKeepOut(ov) : null;
    const boxes = keep.boxes;
    for (let i = 0; i < 4; i++) {
      const b = !shown?.shown
        ? null
        : i === 0
          ? shown.buttons
          : i === 1
            ? shown.use
            : i === 2
              ? shown.stick
              : shown.pause;
      const on = !!b && b.right > b.left && b.left < box.right && b.right > box.left;
      boxes[i * 4] = on ? (b.left - box.left) * k : 0;
      boxes[i * 4 + 1] = on ? (b.top - box.top) * k : 0;
      boxes[i * 4 + 2] = on ? (b.right - box.left) * k : 0;
      boxes[i * 4 + 3] = on ? (b.bottom - box.top) * k : 0;
    }
    const out = ov ? touchKeepOut(ov) : null;
    const pause = out?.shown ? out.pause : null;
    // Only where it lies on the picture: in a letterbox bar it covers nothing of the scene's.
    if (pause && pause.right > pause.left && pause.left < box.right && pause.right > box.left) {
      keep.pl = (pause.left - box.left) * k;
      keep.pt = (pause.top - box.top) * k;
      keep.pr = (pause.right - box.left) * k;
      keep.pb = (pause.bottom - box.top) * k;
    } else {
      keep.pl = 0;
      keep.pt = 0;
      keep.pr = 0;
      keep.pb = 0;
    }
  }

  /** The gold arrow toward the way on when it is off the page; frame px, or hidden. */
  point(show: boolean, x = 0, y = 0, angle = 0): void {
    const qx = show ? Math.round(x / 4) : -1;
    const qy = show ? Math.round(y / 4) : -1;
    const qa = show ? Math.round(angle * 20) : -99;
    if (qx === this.arrowX && qy === this.arrowY && qa === this.arrowA) return;
    this.arrowX = qx;
    this.arrowY = qy;
    this.arrowA = qa;
    setAttr(this.arrow, 'data-hide', !show);
    if (show) {
      this.arrow.style.setProperty('--x', String(qx * 4));
      this.arrow.style.setProperty('--y', String(qy * 4));
      this.arrow.style.setProperty('--a', String(qa / 20));
    }
  }

  dispose(): void {
    this.screen.dispose();
  }
}
