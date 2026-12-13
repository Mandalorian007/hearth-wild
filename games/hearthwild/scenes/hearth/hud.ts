/**
 * The hearth's heads-up display (hearth-scene): one objective, the day, the store, the hearth's
 * rank, who lives here, the prompt for the nearest thing, and the two buttons. DOM on the HUD
 * layer; every setter is a no-op when nothing changed, so the scene can call them freely.
 */
import { h, NO_RESTORE_FOCUS_ATTR } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import { RESOURCE_LABELS } from '../../content/lines/hearth';
import type { Action } from '../../game/actions';
import type { GameCtx } from '../../game/ctx';
import type { Traveller } from '../../rules/combat';
import type { StockChip } from '../../rules/hearth';
import type { KeeperId, ResourceId } from '../../rules/types';
import {
  chip,
  keyGlyph,
  lanternMeter,
  mountScreen,
  note,
  objectiveChip,
  type Screen,
} from '../../ui/kit';
import { dpx } from '../../ui/styles';
import { ActionBar } from '../combat-kit';
import { ensureHearthStyles } from './styles';
import { type ClockPhase, warmthFill } from './world';

/**
 * The right stick's click is where the plans live on a pad (the top button eats, as on the
 * road). The shared glyph table has no name for it yet, so it is named here.
 */
function padNamed(glyph: HTMLElement): HTMLElement {
  const pad = glyph.querySelector<HTMLElement>('[data-for="pad"]');
  if (pad && /^Button 11$/.test(pad.textContent ?? '')) pad.textContent = 'R3';
  return glyph;
}

/** An art icon as an `<img>`, or null without the art module. */
export function iconImg(ctx: GameCtx, id: string, size: number): HTMLElement | null {
  const art = ctx.art;
  if (!art) return null;
  const img = h('img', { alt: '', 'aria-hidden': 'true', draggable: 'false' }) as HTMLImageElement;
  img.src = art.iconUrl(id, size * 2);
  img.style.width = dpx(size);
  img.style.height = dpx(size);
  return img;
}

export type KeyOf = Action | 'move';

/** Text with `{key}` replaced by the glyph for an action. */
export function withKey(ctx: GameCtx, text: string, action: KeyOf | null): Node[] {
  const at = text.indexOf('{key}');
  if (at < 0 || !action) return [document.createTextNode(text.replace('{key}', '').trim())];
  const out: Node[] = [];
  const before = text.slice(0, at).trimEnd();
  const after = text.slice(at + 5).trimStart();
  if (before) out.push(h('span', null, before));
  out.push(move(ctx, action));
  if (after) out.push(h('span', null, after));
  return out;
}

/** The walk keys are four: show them as one glyph. */
function move(ctx: GameCtx, action: KeyOf): HTMLElement {
  if (action !== 'move') return padNamed(keyGlyph(ctx, action));
  const el = h('span', { class: 'hw-keys' });
  el.append(
    h('kbd', { class: 'hw-key', 'data-for': 'keys' }, 'W A S D'),
    h('kbd', { class: 'hw-key', 'data-for': 'pad' }, 'L'),
  );
  return el;
}

/** `cold` is for harm only (frost): a plan set outside the warm light, a Hollow. */
export type PromptTone = 'gold' | 'plain' | 'quiet' | 'why' | 'cold';

export interface KeeperChip {
  id: KeeperId;
  name: string;
  doing: string;
  care: boolean;
}

export interface HudActions {
  plans(): void;
  ledger(): void;
  keeper(id: KeeperId): void;
  /** A HUD control took a pointer press (so the click is not also a strike). */
  pressed(): void;
}

/** The side of the page the Hollow arrow rides on. */
export type ArrowEdge = 'left' | 'right' | 'top' | 'bottom';

export class HearthHud {
  readonly screen: Screen;
  private readonly objective = objectiveChip('');
  private readonly count = h('span', { class: 'hw-hearth-count' });
  private readonly noteEl = note(null, '');
  private readonly stock = h('div', { class: 'hw-hearth-stock' });
  private readonly clock = chip('', 'parchment');
  private readonly clockText = h('span', null, '');
  private readonly dayMark = h('i');
  private readonly rankBox = h('div', { class: 'hw-hearth-rank' });
  private readonly rankTitle = h('div', { class: 'hw-hearth-rank-title' });
  private readonly rankSub = h('div', { class: 'hw-hearth-rank-sub' });
  /** What the next level lights, while a building is in hand (space-r7). */
  private readonly rankNote = h('div', { class: 'hw-hearth-rank-sub', 'data-role': 'next-lights' });
  private rankNoteText = '';
  private readonly rankMeter = lanternMeter(line('ui.hud.light'), 0);
  private readonly keepers = h('div', { class: 'hw-hearth-keepers' });
  private readonly prompt = chip('', 'parchment');
  private readonly hint = chip('', 'parchment');
  private readonly bar = h('div', { class: 'hw-hearth-bar', [NO_RESTORE_FOCUS_ATTR]: '' });
  private readonly plansBtn: HTMLButtonElement;
  private readonly ledgerBtn: HTMLButtonElement;
  private readonly pack = chip('', 'parchment');
  private readonly packText = h('span', null, '');
  private readonly packHeal = h('small', { class: 'hw-hearth-heal' });
  /** A word beside the pack for a moment, as on the road (still eating, a bite for practice). */
  private readonly packNoteEl = h('small', { class: 'hw-hearth-pack-note', role: 'status' });
  private packNoteT = 0;
  private readonly eatN = h('span', { class: 'hw-hearth-eat-n', hidden: '' });
  private targetShown = -2;
  private eatShown = -1;
  private packNoteShown = '';
  /** The road's own action slots, in the road's place. */
  private readonly fightBar: ActionBar;
  private fightOn = false;
  private hasKey = '';
  private lit = false;
  private hasPack = false;
  private readonly eatKey: HTMLElement;
  private fightOff = false;
  private eatingShown = false;
  private readonly stockLabel = h('span', { class: 'hw-hearth-stock-label' });

  private objectiveKey = '';
  private countKey = '';
  private noteKey = '';
  private stockKey = '';
  private readonly stockN = new Map<ResourceId, number>();
  private clockKey = '';
  private dayF = -1;
  private rankKey = '';
  private keeperKey = '';
  private promptText = '';
  private promptAction: KeyOf | null = null;
  private promptTone: PromptTone = 'plain';
  private hintText = '';
  private hintAction: KeyOf | null = null;
  private hintTone: PromptTone = 'plain';
  private readonly arrow = h('div', { class: 'hw-hearth-arrow', 'aria-hidden': 'true' }, h('i'));
  private arrowX = -1;
  private arrowY = -1;
  private arrowA = -99;
  private hold = -1;
  private packKey = '';
  private packN = 0;
  private want = '';

  constructor(
    private readonly ctx: GameCtx,
    private readonly actions: HudActions,
  ) {
    ensureHearthStyles();
    this.screen = mountScreen(ctx, 'hearth');
    const root = this.screen.element;

    this.objective.element.append(this.count);
    this.noteEl.classList.add('hw-hearth-note');
    // A toast steps down below these rather than cover them (ui/toast-place).
    this.noteEl.dataset.toastClear = '';
    this.keepers.dataset.toastClear = '';
    this.stock.dataset.toastClear = '';
    this.noteEl.hidden = true;
    this.noteEl.setAttribute('role', 'status');
    root.append(
      h(
        'div',
        { class: 'hw-hearth-goal' },
        this.objective.element,
        this.stock,
        h('div', { class: 'hw-hearth-side' }, this.keepers, this.noteEl),
      ),
    );

    this.clock.classList.add('hw-hearth-clock');
    this.clock.append(
      h('span', { class: 'hw-hearth-sun', 'aria-hidden': 'true' }),
      this.clockText,
      h('span', { class: 'hw-hearth-day', 'aria-hidden': 'true' }, this.dayMark),
    );
    this.rankNote.hidden = true;
    this.rankBox.append(this.rankTitle, this.rankMeter.element, this.rankSub, this.rankNote);
    root.append(h('div', { class: 'hw-hearth-home' }, this.clock, this.rankBox));

    this.prompt.classList.add('hw-prompt');
    this.prompt.hidden = true;
    this.prompt.setAttribute('role', 'status');
    this.hint.hidden = true;
    root.append(h('div', { class: 'hw-hearth-prompt' }, this.hint, this.prompt));
    this.arrow.hidden = true;
    root.append(this.arrow);

    this.plansBtn = this.barButton('plans', line('hearthScene.button.plans'), 'build', () =>
      actions.plans(),
    );
    this.ledgerBtn = this.barButton('ledger', line('hearthScene.button.ledger'), 'ledger', () =>
      actions.ledger(),
    );
    this.bar.append(this.plansBtn, this.ledgerBtn);
    root.append(this.bar);

    this.fightBar = new ActionBar(ctx);
    this.fightBar.el.hidden = true;
    root.append(h('div', { class: 'hw-hearth-fight' }, this.fightBar.el));

    // Eat is the road's key here too: the pack wears it.
    this.eatKey = keyGlyph(ctx, 'eat');
    this.eatKey.hidden = true;
    this.pack.append(this.eatKey);
    const bag = iconImg(ctx, 'resource:berries', 34);
    if (bag) this.pack.append(bag);
    // Berries are what mends you out there: the pack says so, with a warm mark.
    this.packHeal.append(
      h('i', { 'aria-hidden': 'true' }, '+'),
      h('span', null, line('hearthScene.hud.heals')),
    );
    this.packNoteEl.hidden = true;
    this.pack.append(
      h('span', { class: 'hw-hearth-pack-words' }, this.packText, this.packHeal, this.packNoteEl),
    );
    this.stockLabel.textContent = line('hearthScene.hud.store');
    this.pack.append(this.eatN);
    root.append(h('div', { class: 'hw-hearth-pack' }, this.pack));
  }

  private barButton(id: string, label: string, action: Action, run: () => void): HTMLButtonElement {
    const b = h(
      'button',
      { class: 'tc-button', type: 'button', tabindex: '-1', 'data-action': id },
      padNamed(keyGlyph(this.ctx, action)),
      h('span', null, label),
    ) as HTMLButtonElement;
    b.addEventListener('pointerdown', () => this.actions.pressed());
    b.addEventListener('click', () => {
      b.blur();
      this.ctx.sfx('confirm');
      run();
    });
    return b;
  }

  get root(): HTMLElement {
    return this.screen.element;
  }

  /**
   * The fighting slots, each frame: shown once the hearth is lit and the first visit is done,
   * dulled while a plan is in both hands. Touches the DOM only when something changed.
   */
  fight(t: Traveller, on: boolean, off: boolean, dt: number): void {
    const el = this.fightBar.el;
    if (on !== this.fightOn) {
      this.fightOn = on;
      el.hidden = !on;
      this.root.toggleAttribute('data-fight', on);
    }
    if (off !== this.fightOff) {
      this.fightOff = off;
      el.toggleAttribute('data-off', off);
    }
    if (on) {
      // Only the slots a keeper can bless are drawn at home (D-054).
      this.fightBar.fit(t, false);
      this.fightBar.update(t);
      // For the touch layer, as the road says them: what a strike would reach, what Eat has.
      if (t.target !== this.targetShown) {
        this.targetShown = t.target;
        this.root.dataset.target = String(t.target);
      }
      const eating = t.eating !== null;
      if (eating !== this.eatingShown) {
        this.eatingShown = eating;
        if (eating) this.root.dataset.eating = '1';
        else delete this.root.dataset.eating;
      }
      const n = t.berries + t.tonics;
      if (n !== this.eatShown) {
        this.eatShown = n;
        this.eatN.textContent = String(n);
      }
    }
    if (this.packNoteT > 0) {
      this.packNoteT -= dt;
      if (this.packNoteT <= 0) {
        this.packNoteShown = '';
        this.packNoteEl.hidden = true;
        this.packHeal.hidden = false;
      }
    }
  }

  /** A word in the pack chip for a moment, in place of its standing line. */
  packNote(text: string, seconds = 1.6): void {
    this.packNoteT = seconds;
    if (text === this.packNoteShown) return;
    this.packNoteShown = text;
    this.packNoteEl.textContent = text;
    this.packNoteEl.hidden = false;
    this.packHeal.hidden = true;
  }

  /** Show or hide the home controls (hidden until the hearthstone is lit). */
  setHome(lit: boolean): void {
    this.lit = lit;
    this.bar.hidden = !lit;
    this.rankBox.hidden = !lit;
    this.stock.hidden = !lit;
    this.pack.hidden = !lit || !this.hasPack;
  }

  /**
   * Nothing is shown before it works (D-054): the scene asks the rules (`shown`) and says here
   * which controls exist yet. A thing that does not is not drawn at all.
   */
  setHas(plans: boolean, ledger: boolean, pack: boolean, bite: boolean): void {
    const key = `${plans ? 1 : 0}${ledger ? 1 : 0}${pack ? 1 : 0}${bite ? 1 : 0}`;
    if (key === this.hasKey) return;
    this.hasKey = key;
    this.plansBtn.hidden = !plans;
    this.ledgerBtn.hidden = !ledger;
    this.hasPack = pack;
    this.pack.hidden = !this.lit || !pack;
    this.eatKey.hidden = !bite;
    const d = this.root.dataset;
    d.hasPlans = plans ? '1' : '0';
    d.hasLedger = ledger ? '1' : '0';
    d.hasPack = pack ? '1' : '0';
    d.hasBite = bite ? '1' : '0';
  }

  setObjective(text: string, done = false): void {
    const key = `${done ? '1' : '0'}${text}`;
    if (key === this.objectiveKey) return;
    this.objectiveKey = key;
    this.objective.set(text);
    this.objective.complete(done);
  }

  setCount(text: string): void {
    if (text === this.countKey) return;
    this.countKey = text;
    this.count.textContent = text;
  }

  /** A one-sentence note under the objective; '' hides it. */
  setNote(text: string): void {
    if (text === this.noteKey) return;
    this.noteKey = text;
    this.noteEl.hidden = text === '';
    const p = this.noteEl.querySelector('p');
    if (p) p.textContent = text;
    if (text) {
      // Restart the entrance.
      this.noteEl.style.animation = 'none';
      void this.noteEl.offsetWidth;
      this.noteEl.style.animation = '';
    }
  }

  setStock(chips: readonly StockChip[]): void {
    let key = '';
    for (const c of chips) key += `${c.res}${c.n}/${c.cap};`;
    if (key === this.stockKey) return;
    const first = this.stockKey === '';
    this.stockKey = key;
    this.stock.textContent = '';
    // These are the store's goods; the pack has its own chip.
    if (chips.length > 0) this.stock.append(this.stockLabel);
    for (const c of chips) {
      const name = RESOURCE_LABELS[c.res];
      const el = chip('', 'parchment');
      const img = iconImg(this.ctx, `resource:${c.res}`, 34);
      if (img) el.append(img);
      el.append(h('span', null, name), h('b', null, String(c.n)));
      el.setAttribute('aria-label', line('hearthScene.hud.stock', { name, n: c.n, cap: c.cap }));
      el.dataset.res = c.res;
      const before = this.stockN.get(c.res);
      if (!first && before !== undefined && c.n > before) el.dataset.bump = '';
      if (!first && before === undefined && c.n > 0) el.dataset.bump = '';
      this.stockN.set(c.res, c.n);
      this.stock.append(el);
    }
  }

  setClock(day: number, phase: ClockPhase, fraction: number): void {
    const key = `${day}${phase}`;
    if (key !== this.clockKey) {
      this.clockKey = key;
      this.clock.dataset.phase = phase;
      this.clockText.textContent = `${line('ui.hud.dayCount', { day })} · ${line(`ui.hud.${phase}`)}`;
    }
    const f = Math.round(fraction * 100) / 100;
    if (f !== this.dayF) {
      this.dayF = f;
      this.dayMark.style.setProperty('--f', String(f));
    }
  }

  /** The hearth's rank, how far to the next, and the light brought home. */
  setRank(rank: number, warmth: number, next: number | null, light: number): void {
    const key = `${rank}/${warmth}/${next}/${light}`;
    if (key === this.rankKey) return;
    const rose = this.rankKey !== '' && !this.rankKey.startsWith(`${rank}/`);
    this.rankKey = key;
    this.rankTitle.textContent = line('hearthScene.hud.level', { rank });
    // The bar says what the words say: "60 of 150" is 40% full.
    this.rankMeter.set(warmthFill(warmth, next));
    this.rankSub.textContent =
      next === null
        ? line('hearthScene.hud.warmthTop')
        : line('hearthScene.hud.warmth', { have: warmth, need: next, next: rank + 1 });
    this.rankBox.title = line('hearthScene.hud.warmthWhy', { light });
    if (rose) {
      delete this.rankBox.dataset.bump;
      void this.rankBox.offsetWidth;
      this.rankBox.dataset.bump = '';
    }
  }

  /** The line under the warmth bar while building ("Level 3 lights 24 more cells"); '' ends it. */
  setRankNote(text: string): void {
    if (text === this.rankNoteText) return;
    this.rankNoteText = text;
    this.rankNote.textContent = text;
    this.rankNote.hidden = text === '';
    // It takes the warmth line's place (the bar still shows the warmth), so the box keeps its size.
    this.rankSub.hidden = text !== '';
  }

  setKeepers(rows: readonly KeeperChip[]): void {
    let key = '';
    for (const r of rows) key += `${r.id}|${r.doing}|${r.care ? 1 : 0};`;
    if (key === this.keeperKey) return;
    this.keeperKey = key;
    this.keepers.textContent = '';
    // A full house takes less room, so the list never reaches the prompt.
    this.keepers.toggleAttribute('data-many', rows.length >= 4);
    for (const r of rows) {
      const b = h(
        'button',
        { class: 'hw-hearth-keeper', type: 'button', tabindex: '-1', 'data-keeper': r.id },
        h('div', null, h('b', null, r.name), h('span', null, r.doing)),
      ) as HTMLButtonElement;
      const img = iconImg(this.ctx, `keeper:${r.id}`, 46);
      if (img) b.prepend(img);
      if (r.care) b.dataset.care = '';
      b.addEventListener('pointerdown', () => this.actions.pressed());
      b.addEventListener('click', () => {
        b.blur();
        this.ctx.sfx('confirm');
        this.actions.keeper(r.id);
      });
      this.keepers.append(b);
    }
  }

  /** The prompt for the nearest thing. `text` may hold `{key}`; '' hides it. */
  setPrompt(text: string, action: KeyOf | null, tone: PromptTone): void {
    // Compared field by field: called every frame, so it must not build a string to do it.
    if (text === this.promptText && action === this.promptAction && tone === this.promptTone) {
      return;
    }
    this.promptText = text;
    this.promptAction = action;
    this.promptTone = tone;
    this.prompt.hidden = text === '';
    this.prompt.textContent = '';
    if (!text) return;
    this.prompt.append(...withKey(this.ctx, text, action));
    if (tone === 'gold') this.prompt.dataset.tone = 'lantern';
    else if (tone === 'plain') delete this.prompt.dataset.tone;
    else this.prompt.dataset.tone = tone;
    this.prompt.dataset.prompt = text;
  }

  /** A second line above the prompt (placement: does it fit, and why not). */
  setHint(text: string, action: KeyOf | null, tone: PromptTone): void {
    if (text === this.hintText && action === this.hintAction && tone === this.hintTone) return;
    this.hintText = text;
    this.hintAction = action;
    this.hintTone = tone;
    this.hint.hidden = text === '';
    this.hint.textContent = '';
    if (!text) return;
    this.hint.append(...withKey(this.ctx, text, action));
    if (tone === 'gold') this.hint.dataset.tone = 'lantern';
    else if (tone === 'plain') delete this.hint.dataset.tone;
    else this.hint.dataset.tone = tone;
  }

  /** 0..1 through a hold, shown as a bar along the prompt's foot. */
  setHold(u: number): void {
    const v = Math.round(Math.max(0, Math.min(1, u)) * 50) / 50;
    if (v === this.hold) return;
    this.hold = v;
    this.prompt.style.setProperty('--hold', String(v));
    this.root.dataset.hold = String(v);
  }

  /**
   * The frost arrow toward a Hollow that is off the page, on the page's `edge` nearest it;
   * frame px, or hidden. Frost because what it points at is harm. Quantised, so a still arrow
   * writes nothing.
   */
  point(show: boolean, x = 0, y = 0, angle = 0, edge: ArrowEdge = 'left'): void {
    const qx = show ? Math.round(x / 4) : -1;
    const qy = show ? Math.round(y / 4) : -1;
    const qa = show ? Math.round(angle * 20) : -99;
    if (qx === this.arrowX && qy === this.arrowY && qa === this.arrowA) return;
    this.arrowX = qx;
    this.arrowY = qy;
    this.arrowA = qa;
    this.arrow.hidden = !show;
    if (show) {
      this.arrow.dataset.edge = edge;
      this.arrow.style.transform = `translate(calc(${qx * 4} * var(--tc-unit, 1px)), calc(${qy * 4} * var(--tc-unit, 1px))) rotate(${(qa / 20).toFixed(2)}rad)`;
    }
  }

  setPack(berries: number, tonics: number, max: number): void {
    const count = berries + tonics;
    const key = `${berries}+${tonics}/${max}`;
    if (key === this.packKey) return;
    const more = this.packKey !== '' && count > this.packN;
    this.packKey = key;
    this.packN = count;
    if (more) {
      delete this.pack.dataset.bump;
      void this.pack.offsetWidth;
      this.pack.dataset.bump = '';
    }
    this.packText.textContent =
      count === 0
        ? line('hearthScene.hud.packNone')
        : line('hearthScene.hud.packCount', { count, max });
    this.pack.toggleAttribute('data-empty', count === 0);
    this.pack.dataset.berries = String(berries);
    this.pack.setAttribute('aria-label', line('hearthScene.hud.packAria', { count, max }));
  }

  /** Glow the button the objective is asking for ('plans', 'ledger' or ''). */
  setWant(which: string): void {
    if (which === this.want) return;
    this.want = which;
    this.plansBtn.toggleAttribute('data-want', which === 'plans');
    this.ledgerBtn.toggleAttribute('data-want', which === 'ledger');
  }

  dispose(): void {
    this.screen.dispose();
  }
}
