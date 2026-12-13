/**
 * The hearth's panels (hearth-scene): plans, a keeper's card, the ledger, the hearthstone
 * (blessings, rank, rest), gear, the store and pack, and the morning report. Each is a kit
 * panel whose content is redrawn in place after every action, so what it shows is always the
 * hearth as it stands. Every disabled button has its reason beside it.
 */
import { h, type PanelHandle } from '@thunderclap-engine/engine/ui';
import { JOB_DEFS } from '../../content/keepers';
import { line } from '../../content/lines';
import {
  BLESSING_NAMES,
  BUILDING_NAMES,
  goodsList,
  hearthLine,
  JOB_NAMES,
  KEEPER_NAMES,
  RESOURCE_LABELS,
} from '../../content/lines/hearth';
import { blessingBlurb, keeperBlurb, tierName } from '../../content/lines/ui';
import type { GameCtx } from '../../game/ctx';
import {
  cancelPlan,
  effortOf,
  type HearthState,
  type HomecomingReport,
  hasNest,
  type LedgerRow,
  type LineRef,
  ledgerRows,
  packCapacity,
  queueUpgrade,
  roadPack,
  setPin,
  shown,
  stockChips,
  supperNeed,
  underWork,
  upgradeBuilding,
} from '../../rules/hearth';
import type { UpgradeView } from '../../rules/hearth/upgrades';
import {
  BLESSING_OF_KEEPER,
  type BuildingId,
  type JobId,
  type KeeperId,
  RESOURCES,
  type Stock,
} from '../../rules/types';
import { button, confirmPanel, openPanel } from '../../ui/kit';
import { upgradeRow } from '../../ui/upgrade-row';
import {
  type Place,
  placeMakes,
  placeOfBuilding,
  placeOfKeeper,
  placeRows,
  placeTitle,
  topLevel,
} from './card';
import { gearPicture } from './gear/picture';
import { iconImg } from './hud';

export type PanelName = 'place' | 'store' | 'morning';

/** What the panels need from the scene. */
export interface PanelHost {
  state(): HearthState;
  /** The hearth changed: save it and refresh the HUD. */
  changed(): void;
  /** Close the panel and carry this plan into the meadow. */
  startPlacing(kind: BuildingId): void;
  /** Close the card and open the book at its Plans page. */
  plans(): void;
  /** Sleep until dawn and show the morning. */
  rest(): void;
  /** The first visit is still running (no rest, no plans yet). */
  tutorial(): boolean;
  opened(name: PanelName): void;
  closed(name: PanelName): void;
  /** What a keeper is doing as the meadow shows it (it may still be on its way there). */
  doing(keeper: KeeperId, said: string): string;
  /** Close the card and carry this standing building to a new spot, free (D-049). */
  move(uid: number): void;
  /** Close the card; the traveller works on this site until it is done or they walk away. */
  help(uid: number): void;
  /** A keeper was looked at: it turns and waves. */
  wave(keeper: KeeperId): void;
  /** Whole seconds left at a site at today's pace, and who is on it (null: nobody). */
  site(uid: number): { seconds: number; keeper: KeeperId | null };
}

const ref = (r: LineRef): string => hearthLine(r.id, r.params);
const p = (cls: string | null, text: string): HTMLElement =>
  h('p', cls ? { class: cls } : null, text);

export class HomePanels {
  private handle: PanelHandle | null = null;
  private name: PanelName | null = null;
  private redraw: (() => void) | null = null;
  /** The line under the open panel that answers the last thing done in it. */
  private said: HTMLElement | null = null;
  /**
   * The panel the open one was opened from (gear from the hearthstone, plans from the ledger):
   * closing the open one goes back to it, so Escape closes one layer at a time.
   */
  private back: (() => void) | null = null;

  constructor(
    private readonly ctx: GameCtx,
    private readonly host: PanelHost,
  ) {}

  get open(): PanelName | null {
    return this.handle?.open ? this.name : null;
  }

  /** Close the open panel and whatever it was opened from. */
  close(): void {
    this.back = null;
    this.handle?.close();
  }

  /** Redraw the open panel (the hearth changed under it). */
  refresh(): void {
    if (this.handle?.open) this.redraw?.();
  }

  // ── Shared pieces ──────────────────────────────────────────────────────────────────────

  private show(
    name: PanelName,
    title: string,
    render: (root: HTMLElement) => void,
    focus?: string,
    back?: () => void,
  ): void {
    this.back = null;
    this.handle?.close();
    const root = h('div', { class: 'hw-live' });
    const draw = (): void => {
      const active = document.activeElement as HTMLElement | null;
      const had = active && root.contains(active) ? active.dataset.action : undefined;
      const top = root.scrollTop;
      root.textContent = '';
      render(root);
      root.scrollTop = top;
      if (had !== undefined) {
        const again =
          root.querySelector<HTMLElement>(`[data-action="${had}"]:not([disabled])`) ??
          root.querySelector<HTMLElement>('button:not([disabled])');
        again?.focus();
      }
    };
    render(root);
    // What an action answers with sits under the panel's content, never over its heading.
    const said = h('p', { class: 'hw-said', role: 'status', 'aria-live': 'polite' });
    said.hidden = true;
    const first = focus
      ? root.querySelector<HTMLElement>(`[data-action="${focus}"]:not([disabled])`)
      : null;
    const handle = openPanel(this.ctx, {
      title,
      content: h('div', { class: 'hw-live-wrap' }, root, said),
      className: `hw-home-panel hw-${name}-panel`,
      initialFocus: first ?? undefined,
      onClose: () => {
        let goBack: (() => void) | null = null;
        if (this.handle === handle) {
          this.handle = null;
          this.name = null;
          this.redraw = null;
          this.said = null;
          goBack = this.back;
          this.back = null;
        }
        this.host.closed(name);
        goBack?.();
      },
    });
    this.handle = handle;
    this.back = back ?? null;
    this.name = name;
    this.redraw = draw;
    this.said = said;
    this.host.opened(name);
  }

  private act(
    id: string,
    label: string,
    run: () => void,
    opts: { primary?: boolean; disabled?: boolean; pressed?: boolean } = {},
  ): HTMLButtonElement {
    const b = button(this.ctx, label, run, {
      variant: opts.primary ? 'primary' : 'default',
      disabled: opts.disabled,
    });
    b.dataset.action = id;
    if (opts.pressed !== undefined) b.setAttribute('aria-pressed', String(opts.pressed));
    return b;
  }

  /** After an action: tell the scene, then redraw what is open. */
  private did(): void {
    this.host.changed();
    this.redraw?.();
  }

  /** Answer an action inside the open panel. */
  private say(text: string, tone: 'info' | 'good' | 'why' = 'info'): void {
    const el = this.said;
    if (!el) return;
    el.textContent = text;
    el.dataset.tone = tone;
    el.hidden = false;
    // Restart the entrance, so a second answer reads as new.
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }

  private refuse(r: LineRef): void {
    this.ctx.sfx('deny');
    this.say(ref(r), 'why');
  }

  private icon(id: string, size: number): HTMLElement {
    return iconImg(this.ctx, id, size) ?? h('span');
  }

  private bar(v: number): HTMLElement {
    const el = h('div', { class: 'hw-bar' }, h('i'));
    el.style.setProperty('--v', String(Math.max(0, Math.min(1, v))));
    return el;
  }

  private closeRow(...extra: HTMLElement[]): HTMLElement {
    return h(
      'div',
      { class: 'hw-row', 'data-end': '' },
      ...extra,
      this.act('close', line('ui.common.close'), () => this.handle?.close()),
    );
  }

  // ── Plans ──────────────────────────────────────────────────────────────────────────────

  // ── A keeper's card ────────────────────────────────────────────────────────────────────

  private pinSeg(row: LedgerRow, prefix: string): HTMLElement {
    const seg = h('div', { class: 'hw-seg', role: 'group' });
    const set = (job: JobId | null): void => {
      const r = setPin(this.host.state(), row.keeper, job);
      if (!r.ok) {
        this.refuse({ id: r.reason, params: r.params });
        return;
      }
      this.ctx.sfx('chip');
      this.say(
        job
          ? line('hearthScene.keeper.pinned', {
              keeper: KEEPER_NAMES[row.keeper],
              job: JOB_NAMES[job].toLowerCase(),
            })
          : line('hearthScene.keeper.auto', { keeper: KEEPER_NAMES[row.keeper] }),
      );
      this.did();
    };
    seg.append(
      this.act(`${prefix}auto`, hearthLine('pin.auto'), () => set(null), {
        pressed: row.pin === null,
      }),
    );
    for (const job of row.jobs) {
      seg.append(
        this.act(`${prefix}${job}`, JOB_NAMES[job], () => set(job), { pressed: row.pin === job }),
      );
    }
    return seg;
  }

  /** What a keeper's jobs need that the hearth does not have yet, in plain words. */
  private jobNotes(row: LedgerRow, _full: boolean): HTMLElement[] {
    const state = this.host.state();
    const out: HTMLElement[] = [];
    for (const job of row.jobs) {
      const site = JOB_DEFS[job].site;
      if (!site || state.buildings.some((b) => b.kind === site && b.built)) continue;
      out.push(
        p(
          'hw-dim',
          line('hearthScene.keeper.jobNeeds', {
            job: JOB_NAMES[job],
            building: BUILDING_NAMES[site],
          }),
        ),
      );
    }
    return out;
  }

  private blessingNote(row: LedgerRow): HTMLElement | null {
    const s = row.blessing;
    if (s.dimmed) {
      return p('hw-why', line('ui.hearthstone.dimmed', { keeper: KEEPER_NAMES[row.keeper] }));
    }
    if (s.mended) return p('hw-good', line('hearthScene.keeper.mended'));
    return null;
  }

  /** A keeper's card is its place's card (menus.md §5). */
  keeper(id: KeeperId): void {
    this.place(placeOfKeeper(this.host.state(), id));
  }

  // ── The place card ─────────────────────────────────────────────────────────────────────

  /** The place the open card is about, found again in the hearth as it stands now. */
  private placeNow(key: string): Place | null {
    const state = this.host.state();
    if (key.startsWith('k:')) {
      const id = key.slice(2) as KeeperId;
      return state.keepers.some((k) => k.id === id) ? placeOfKeeper(state, id) : null;
    }
    const uid = Number(key.slice(2));
    const b = state.buildings.find((x) => x.uid === uid);
    return b ? placeOfBuilding(state, b) : null;
  }

  private startRow(view: UpgradeView): void {
    const state = this.host.state();
    const r =
      view.kind === 'gear' && view.gear
        ? queueUpgrade(state, view.gear)
        : view.kind === 'building' && view.placeUid !== undefined
          ? upgradeBuilding(state, view.placeUid)
          : null;
    if (!r) return;
    if (!r.ok) {
      this.refuse({ id: r.reason, params: r.params });
      return;
    }
    // The row itself turns to "being made": no second line under the card.
    this.ctx.sfx('buildKnock');
    this.did();
  }

  private upRow(view: UpgradeView): HTMLElement {
    // With the clock waiting (the opening), the only true "when" is the homecoming.
    const v =
      this.host.tutorial() && view.when !== undefined
        ? { ...view, when: 'home' as const, maker: view.state === 'making' ? null : view.maker }
        : view;
    return upgradeRow(v, (x) => this.startRow(x), {
      picture: view.gear
        ? gearPicture(view.gear, view.level, 84)
        : view.keeper && view.kind === 'mastery'
          ? this.icon(`blessing:${BLESSING_OF_KEEPER[view.keeper]}`, 84)
          : null,
      resIcon: (res) => iconImg(this.ctx, `resource:${res}`, 26),
    });
  }

  /**
   * One card per place (menus.md §5): a building and the keeper who works there are the same
   * card, always in the same order: who works here, what it makes, what it needs, its level,
   * what the keeper lends and learns. The foot holds the few things the player can do.
   */
  place(first: Place): void {
    const key = first.key;
    const name: PanelName =
      first.building?.kind === 'storeShelf' && !first.site ? 'store' : 'place';
    this.show(
      name,
      placeTitle(first),
      (root) => {
        const state = this.host.state();
        const place = this.placeNow(key);
        // A site that was finished or taken up while its card was open: the card has no place.
        if (!place || place.site !== first.site) {
          queueMicrotask(() => this.handle?.close());
          return;
        }
        root.dataset.place = place.key;
        const b = place.building;
        const rows = placeRows(state, place);
        const row = place.keeper ? ledgerRows(state).find((r) => r.keeper === place.keeper) : null;
        const foot: HTMLElement[] = [];

        // 1. Who works here.
        if (row) {
          const id = row.keeper;
          const body = h('div', { class: 'hw-card-body', 'data-part': 'who' });
          body.append(
            h('h4', null, KEEPER_NAMES[id]),
            p(null, `${this.host.doing(id, ref(row.doing))}. ${ref(row.state)}`),
            p('hw-dim', line(keeperBlurb(id))),
          );
          root.append(h('div', { class: 'hw-card' }, this.icon(`keeper:${id}`, 108), body));
          if (row.jobs.length >= 2) {
            root.append(
              h(
                'div',
                { class: 'hw-card-work', 'data-part': 'work' },
                h('span', null, line('hearthScene.card.work')),
                this.pinSeg(row, 'pin-'),
              ),
            );
          }
        }

        if (place.site && b) {
          // A site: who is on it and when it is done, and what it took.
          const at = this.host.site(b.uid);
          root.append(
            h(
              'div',
              { class: 'hw-card' },
              this.icon(`building:${b.kind}`, 108),
              h(
                'div',
                { class: 'hw-card-body', 'data-part': 'site' },
                p(
                  null,
                  at.keeper && at.seconds > 0
                    ? line('hearthScene.card.site.keeper', {
                        keeper: KEEPER_NAMES[at.keeper],
                        when: whenWords(at.seconds),
                      })
                    : line('hearthScene.card.site.nobody'),
                ),
                this.bar(b.progress / Math.max(1, effortOf(b))),
                paidGoods(b.paid)
                  ? p('hw-dim', line('hearthScene.card.site.took', { goods: paidGoods(b.paid) }))
                  : null,
              ),
            ),
          );
          foot.push(
            this.act(
              'help',
              line('hearthScene.card.help'),
              () => {
                const uid = b.uid;
                this.close();
                this.host.help(uid);
              },
              { primary: true },
            ),
            this.act('take-up', line('hearthScene.card.takeUp'), () => this.takeUp(b.uid, b.kind)),
          );
        } else if (b) {
          // 2. What it makes: the store is a list of what it holds.
          if (b.kind === 'storeShelf') this.storeList(root, state);
          const makes = placeMakes(b);
          if (makes) {
            root.append(
              h(
                'p',
                { class: 'hw-makes', 'data-part': 'makes', 'data-res': makes.res },
                this.icon(`resource:${makes.res}`, 34),
                h(
                  'span',
                  null,
                  line('hearthScene.card.makes', {
                    goods: RESOURCE_LABELS[makes.res].toLowerCase(),
                    n: makes.n,
                  }),
                ),
              ),
            );
          }
          for (const v of rows.gear) root.append(this.upRow(v));

          // 3. What it needs: only when something is stopping it.
          const needs = h('div', { 'data-part': 'needs' });
          const cold = b.cold.findIndex((n) => n > 0);
          if (cold >= 0 && makes) {
            needs.append(
              p(
                'hw-why',
                line('hearthScene.card.cold', { goods: RESOURCE_LABELS[makes.res].toLowerCase() }),
              ),
            );
          }
          if (row?.fix) needs.append(p(fixTone(row.state.id), ref(row.fix)));
          if (needs.childElementCount > 0) root.append(needs);

          // 4. Its level.
          const top = topLevel(b);
          if (top > 1 || rows.level) {
            root.append(
              h(
                'h3',
                { 'data-part': 'level', 'data-level': String(b.level) },
                b.level >= top && !rows.level
                  ? line('hearthScene.card.top', { n: b.level })
                  : line('hearthScene.card.level', { n: b.level, of: top }),
              ),
            );
            if (rows.level) root.append(this.upRow(rows.level));
          }
          if (underWork(b)) {
            // Being made better: the traveller's hands count here as at a site.
            foot.push(
              this.act(
                'help',
                line('hearthScene.card.help'),
                () => {
                  const uid = b.uid;
                  this.close();
                  this.host.help(uid);
                },
                { primary: true },
              ),
            );
          }
          if (!this.host.tutorial()) {
            foot.push(
              this.act('move', line('hearthScene.card.move'), () => {
                const uid = b.uid;
                this.close();
                this.host.move(uid);
              }),
            );
          }
        }

        if (row) {
          // A keeper with nowhere of its own: say so, and where that is put right.
          if (!hasNest(state, row.keeper)) {
            if (!row.fix || !b) {
              root.append(
                p(
                  'hw-advice',
                  line('hearthScene.card.noNest', { keeper: KEEPER_NAMES[row.keeper] }),
                ),
              );
            }
            if (shown(state, 'plans') && !this.host.tutorial()) {
              foot.push(
                this.act('plans', line('hearthScene.card.plans'), () => {
                  this.close();
                  this.host.plans();
                }),
              );
            }
          }
          root.append(...this.jobNotes(row, true));
          // 5. What the keeper lends and learns.
          const bl = row.blessing;
          const bless = h('div', { class: 'hw-card-body', 'data-part': 'lends' });
          bless.append(
            h(
              'h4',
              null,
              line('hearthScene.keeper.lends', { blessing: BLESSING_NAMES[bl.blessing] }),
              h('small', null, line(tierName(bl.effectiveTier))),
            ),
            p(null, line(blessingBlurb(bl.blessing))),
          );
          const note = this.blessingNote(row);
          if (note) bless.append(note);
          if (rows.mastery)
            root.append(h('div', { class: 'hw-card' }, bless), this.upRow(rows.mastery));
          else {
            bless.append(
              h(
                'div',
                { class: 'hw-costs' },
                h('span', null, line('hearthScene.keeper.mastery')),
                this.bar(row.skillProgress),
              ),
            );
            root.append(
              h('div', { class: 'hw-card' }, this.icon(`blessing:${bl.blessing}`, 84), bless),
            );
          }
        }
        root.append(this.closeRow(...foot));
      },
      first.site ? 'help' : 'close',
    );
    if (first.keeper) this.host.wave(first.keeper);
  }

  /** Take a site back up: asked first, and the goods come back. */
  private takeUp(uid: number, kind: BuildingId): void {
    const b = this.host.state().buildings.find((x) => x.uid === uid);
    if (!b) return;
    const goods = paidGoods(b.paid);
    const building = BUILDING_NAMES[kind];
    confirmPanel(this.ctx, {
      title: line('hearthScene.card.takeUp.title', { building }),
      body: goods
        ? line('hearthScene.card.takeUp.body', { goods })
        : line('hearthScene.card.takeUp.bodyFree'),
      yes: line('hearthScene.card.takeUp.yes'),
      no: line('hearthScene.card.takeUp.no'),
      onYes: () => {
        const r = cancelPlan(this.host.state(), uid);
        if (!r.ok) {
          this.refuse({ id: r.reason, params: r.params });
          return;
        }
        this.ctx.sfx('chip');
        this.host.changed();
        this.close();
      },
    });
  }

  // ── The ledger ─────────────────────────────────────────────────────────────────────────

  // ── The hearthstone ────────────────────────────────────────────────────────────────────

  // ── Gear ───────────────────────────────────────────────────────────────────────────────

  // ── The store ──────────────────────────────────────────────────────────────────────────

  /**
   * The store is a list (D-055): what it holds, what supper keeps, and what the road sign will
   * pack. Nothing is taken or put back by hand. It is the store's place card.
   */
  store(): void {
    const state = this.host.state();
    const b = state.buildings.find((x) => x.kind === 'storeShelf' && x.built);
    if (b) this.place(placeOfBuilding(state, b));
  }

  private storeList(root: HTMLElement, state: HearthState): void {
    root.append(p('hw-lead', line('ui.store.lead')));
    const chips = stockChips(state);
    if (chips.length === 0) {
      root.append(p(null, line('hearthScene.store.empty')));
      return;
    }
    const list = h('ul', { class: 'hw-store-list' });
    for (const c of chips) {
      const what =
        c.res === 'berries' || c.res === 'tonics' ? line(`hearthScene.store.${c.res}`) : '';
      list.append(
        h(
          'li',
          { class: 'hw-store-row', 'data-res': c.res, 'data-full': c.n >= c.cap ? '' : null },
          this.icon(`resource:${c.res}`, 40),
          h('span', { class: 'hw-store-name' }, RESOURCE_LABELS[c.res]),
          h('b', null, String(c.n)),
          h('span', { class: 'hw-dim' }, line('hearthScene.store.of', { cap: c.cap })),
          h('span', { class: 'hw-store-what' }, what),
        ),
      );
    }
    root.append(list);
    // What the keepers eat at dusk, said where the food is: the road never takes it.
    const supper = supperNeed(state);
    if (supper > 0) {
      root.append(
        p(
          'hw-supper',
          supper === 1
            ? line('hearthScene.store.supperOne')
            : line('hearthScene.store.supper', { n: supper }),
        ),
      );
    }
    // What the road sign will pack: shown once the store has held food (D-054).
    if (shown(state, 'pack')) {
      const road = roadPack(state);
      const n = road.berries + road.tonics;
      root.append(
        h(
          'p',
          { class: 'hw-road', 'data-road': String(n), 'data-max': packCapacity(state) },
          n > 0 ? line('ui.store.road', { goods: goodsList(road) }) : line('ui.store.roadNone'),
        ),
      );
    }
  }

  // ── Morning ────────────────────────────────────────────────────────────────────────────

  morning(report: HomecomingReport): void {
    this.show(
      'morning',
      line('hearthScene.morning.title'),
      (root) => {
        const list = h('ul', { class: 'hw-report' });
        let i = 0;
        for (const l of report.lines) {
          const li = h('li', { 'data-tone': l.tone }, hearthLine(l.id, l.params));
          // The night's news is read out a line at a time.
          li.style.setProperty('--i', String(i++));
          list.append(li);
        }
        root.append(
          list,
          p('hw-dim', line('hearthScene.morning.day', { day: report.toDay })),
          h(
            'div',
            { class: 'hw-row', 'data-end': '' },
            this.act('done', line('ui.common.done'), () => this.close(), { primary: true }),
          ),
        );
      },
      'done',
    );
  }
}

/** Advice to an idle keeper is a suggestion, not a fault: warning colour is for real trouble. */
/** "in about 1 minute", "by nightfall"… for whole seconds of work left. */
/** The goods a plan took, in words; empty when it took none (a nest is free). */
function paidGoods(paid: Partial<Stock>): string {
  for (const res of RESOURCES) if ((paid[res] ?? 0) > 0) return goodsList(paid);
  return '';
}

function whenWords(seconds: number): string {
  if (seconds <= 75) return line('menu.when.minute1');
  if (seconds <= 150) return line('menu.when.minute2');
  return line('hearthScene.card.site.soon', { n: Math.ceil(seconds / 60) });
}

function fixTone(state: string): string {
  return state === 'state.idle' || state === 'state.waiting' || state === 'state.content'
    ? 'hw-advice'
    : 'hw-why';
}
