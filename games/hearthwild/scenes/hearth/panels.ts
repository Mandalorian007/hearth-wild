/**
 * The hearth's panels (hearth-scene): plans, a keeper's card, the ledger, the hearthstone
 * (blessings, rank, rest), gear, the store and pack, and the morning report. Each is a kit
 * panel whose content is redrawn in place after every action, so what it shows is always the
 * hearth as it stands. Every disabled button has its reason beside it.
 */
import { h, type PanelHandle } from '@thunderclap-engine/engine/ui';
import { BUILDING_DEFS } from '../../content/buildings';
import { SLOT_RANKS } from '../../content/hearth';
import { JOB_DEFS } from '../../content/keepers';
import { line } from '../../content/lines';
import {
  BLESSING_NAMES,
  BUILDING_NAMES,
  goodsList,
  hearthLine,
  JOB_NAMES,
  KEEPER_NAMES,
  PLAN_BLURBS,
  RESOURCE_LABELS,
} from '../../content/lines/hearth';
import { blessingBlurb, keeperBlurb, tierName } from '../../content/lines/ui';
import type { GameCtx } from '../../game/ctx';
import {
  availablePlans,
  blessingStatus,
  cancelPlan,
  effortOf,
  type HearthState,
  type HomecomingReport,
  hasNest,
  type LedgerRow,
  type LineRef,
  ledgerRows,
  openSlots,
  packCapacity,
  queueUpgrade,
  roadPack,
  setLoadout,
  setPin,
  shown,
  stockChips,
  supperNeed,
  underWork,
  upgradeBuilding,
  warmthProgress,
} from '../../rules/hearth';
import type { UpgradeView } from '../../rules/hearth/upgrades';
import {
  BLESSING_OF_KEEPER,
  type BlessingId,
  type BuildingId,
  type GearId,
  type JobId,
  KEEPER_OF_BLESSING,
  type KeeperId,
  MAX_SLOTS,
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
import { renderGear } from './gear/panel';
import { gearPicture } from './gear/picture';
import { iconImg } from './hud';
import { levelLines } from './space';
import { comfortOf, warmthFill, workersOf } from './world';

export type PanelName =
  'plans' | 'keeper' | 'place' | 'ledger' | 'hearthstone' | 'gear' | 'store' | 'morning';

/** What the panels need from the scene. */
export interface PanelHost {
  state(): HearthState;
  /** The hearth changed: save it and refresh the HUD. */
  changed(): void;
  /** Close the panel and carry this plan into the meadow. */
  startPlacing(kind: BuildingId): void;
  /** Close the panel and choose a building to move, out in the meadow (space-r7). */
  startMoving(): void;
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

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const ref = (r: LineRef): string => hearthLine(r.id, r.params);
const p = (cls: string | null, text: string): HTMLElement =>
  h('p', cls ? { class: cls } : null, text);

function listOf(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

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

  private costs(cost: Partial<Stock>): HTMLElement {
    const stock = this.host.state().stock;
    const row = h('div', { class: 'hw-costs' }, h('span', null, line('ui.plans.cost')));
    let any = false;
    for (const res of RESOURCES) {
      const need = cost[res] ?? 0;
      if (need <= 0) continue;
      any = true;
      const el = h(
        'span',
        { class: 'hw-cost', title: RESOURCE_LABELS[res] },
        this.icon(`resource:${res}`, 30),
        h(
          'span',
          null,
          `${RESOURCE_LABELS[res]} ${line('ui.plans.have', { have: stock[res], need })}`,
        ),
      );
      if (stock[res] < need) el.dataset.short = '';
      row.append(el);
    }
    if (!any) row.append(h('span', { class: 'hw-cost' }, line('hearthScene.plans.free')));
    return row;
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

  /** `back`: where closing it returns to, when it was opened from another panel. */
  plans(back?: () => void): void {
    this.show(
      'plans',
      line('ui.plans.title'),
      (root) => {
        const state = this.host.state();
        root.append(p('hw-lead', line('ui.plans.lead')));
        // Before the first keeper there is little here: say why, so it does not read as a fault.
        if (state.keepers.length === 0) {
          root.append(p('hw-dim', line('hearthScene.plans.early')));
        }
        const rows = availablePlans(state);
        const raising = state.buildings.filter((b) => underWork(b));
        if (rows.length === 0 && raising.length === 0) {
          root.append(p(null, line('ui.plans.empty')), this.closeRow());
          return;
        }
        const cards = h('div', { class: 'hw-cards' });
        for (const row of rows) {
          const def = BUILDING_DEFS[row.kind];
          const name = cap(BUILDING_NAMES[row.kind]);
          const upgrade = row.upgradeOf >= 0;
          const body = h('div', { class: 'hw-card-body' });
          const head = h('h4', null, name);
          head.append(
            h(
              'small',
              null,
              upgrade
                ? line('hearthScene.plans.level', { level: row.level })
                : line('hearthScene.plans.size', { w: def.w, h: def.h }),
            ),
          );
          body.append(head, p(null, PLAN_BLURBS[row.kind]));
          const workers = workersOf(row.kind).map((k) => KEEPER_NAMES[k]);
          if (workers.length > 0 && !upgrade) {
            body.append(
              p('hw-dim', line('hearthScene.plans.workers', { keepers: listOf(workers) })),
            );
          }
          body.append(this.costs(row.cost));
          const why = row.locked ? ref(row.locked) : row.affordable ? '' : line('ui.plans.short');
          const go = upgrade
            ? this.act(
                `upgrade-${row.upgradeOf}`,
                line('ui.plans.upgrade'),
                () => {
                  const r = upgradeBuilding(this.host.state(), row.upgradeOf);
                  if (!r.ok) {
                    this.refuse({ id: r.reason, params: r.params });
                    return;
                  }
                  this.ctx.sfx('buildKnock');
                  this.did();
                },
                { disabled: why !== '' },
              )
            : this.act(
                `plan-${row.kind}`,
                line('ui.plans.place'),
                () => {
                  this.close();
                  this.host.startPlacing(row.kind);
                },
                { primary: true, disabled: why !== '' },
              );
          const foot = h('div', { class: 'hw-row' }, go);
          if (why) foot.append(h('span', { class: 'hw-why' }, why));
          body.append(foot);
          // Short of goods: say where they come from, so the advice can be followed.
          if (!row.locked && !row.affordable) {
            body.append(p('hw-dim', line('hearthScene.plans.where')));
          }
          const card = h('div', { class: 'hw-card' }, this.icon(`building:${row.kind}`, 96), body);
          if (why) card.dataset.off = '';
          cards.append(card);
        }
        if (cards.childElementCount > 0) root.append(cards);

        // Any building can be moved, free: the way out when there is no room (space-r7).
        if (!this.host.tutorial() && state.buildings.length > 0) {
          root.append(
            h(
              'div',
              { class: 'hw-row' },
              this.act('move', line('hearthScene.move.button'), () => {
                this.close();
                this.host.startMoving();
              }),
              h('span', { class: 'hw-dim' }, line('hearthScene.move.why')),
            ),
          );
        }

        if (raising.length > 0) {
          root.append(h('h3', null, line('ui.plans.raising')));
          const going = h('div', { class: 'hw-cards' });
          for (const b of raising) {
            const u = Math.max(0, Math.min(1, b.progress / Math.max(1, effortOf(b))));
            const body = h(
              'div',
              { class: 'hw-card-body' },
              h('h4', null, cap(BUILDING_NAMES[b.kind])),
              this.bar(u),
              p('hw-dim', line('hearthScene.plans.progress', { percent: Math.round(u * 100) })),
            );
            if (!b.built) {
              body.append(
                h(
                  'div',
                  { class: 'hw-row' },
                  this.act(`takeup-${b.uid}`, line('hearthScene.plans.takeUp'), () => {
                    const r = cancelPlan(this.host.state(), b.uid);
                    if (!r.ok) {
                      this.refuse({ id: r.reason, params: r.params });
                      return;
                    }
                    this.ctx.sfx('chip');
                    this.say(
                      line('hearthScene.toast.takenUp', { building: BUILDING_NAMES[b.kind] }),
                    );
                    this.did();
                  }),
                ),
              );
            }
            going.append(h('div', { class: 'hw-card' }, this.icon(`building:${b.kind}`, 72), body));
          }
          root.append(going);
        }
        root.append(this.closeRow());
      },
      undefined,
      back,
    );
  }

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
                  this.plans();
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

  /** `focus`: the button to start on (coming back from a panel it opened). */
  ledger(focus?: string): void {
    this.show(
      'ledger',
      line('ui.ledger.title'),
      (root) => {
        const state = this.host.state();
        const rows = ledgerRows(state);
        if (rows.length === 0) {
          root.append(
            p(null, line('ui.ledger.empty')),
            p('hw-dim', line('hearthScene.ledger.early')),
            this.closeRow(),
          );
          return;
        }
        const comfort = line(`ui.ledger.comfort.${comfortOf(state)}`);
        const food = state.stock.berries;
        root.append(
          p(
            'hw-lead',
            rows.length === 1
              ? line('ui.ledger.summaryOne', { food, comfort })
              : line('ui.ledger.summary', { keepers: rows.length, food, comfort }),
          ),
        );
        const head = h('tr');
        for (const id of ['keeper', 'doing', 'state', 'blessing', 'job']) {
          head.append(h('th', { scope: 'col' }, line(`ui.ledger.head.${id}`)));
        }
        const table = h('table', { class: 'hw-ledger' }, h('thead', null, head));
        const tbody = h('tbody');
        for (const row of rows) {
          const stateCell = h('td', null, ref(row.state));
          if (row.fix) stateCell.append(p(fixTone(row.state.id), ref(row.fix)));
          const b = row.blessing;
          const blessCell = h(
            'td',
            null,
            `${BLESSING_NAMES[b.blessing]} · ${line(tierName(b.effectiveTier))}`,
          );
          const note = this.blessingNote(row);
          if (note) blessCell.append(note);
          const who = h(
            'div',
            { class: 'hw-who' },
            this.icon(`keeper:${row.keeper}`, 52),
            h('span', null, KEEPER_NAMES[row.keeper]),
          );
          const tr = h(
            'tr',
            { 'data-keeper': row.keeper },
            h('td', null, who),
            h('td', null, this.host.doing(row.keeper, ref(row.doing))),
            stateCell,
            blessCell,
            h('td', null, this.pinSeg(row, `pin-${row.keeper}-`), ...this.jobNotes(row, false)),
          );
          tbody.append(tr);
        }
        table.append(tbody);
        root.append(
          table,
          this.closeRow(
            this.act('open-plans', line('hearthScene.button.plans'), () =>
              this.plans(() => this.ledger('open-plans')),
            ),
          ),
        );
      },
      focus,
    );
  }

  // ── The hearthstone ────────────────────────────────────────────────────────────────────

  private blessingCard(blessing: BlessingId, state: HearthState, foot: HTMLElement): HTMLElement[] {
    const keeper = KEEPER_OF_BLESSING[blessing];
    const s = blessingStatus(state, keeper);
    const out: HTMLElement[] = [
      this.icon(`blessing:${blessing}`, 64),
      h('b', null, BLESSING_NAMES[blessing]),
    ];
    if (s) {
      const roman = line(tierName(s.effectiveTier)).replace(/^\S+\s/, '');
      out.push(
        h(
          'small',
          null,
          line('ui.hearthstone.lentBy', { keeper: KEEPER_NAMES[keeper], tier: roman }),
        ),
      );
    }
    out.push(p(null, line(blessingBlurb(blessing))));
    if (s?.dimmed) {
      const why =
        s.reason === 'hungry'
          ? ref({ id: 'state.hungry', params: {} })
          : ref({ id: 'state.tired', params: {} });
      out.push(
        p(
          'hw-why',
          `${line('ui.hearthstone.dimmed', { keeper: KEEPER_NAMES[keeper] })} (${why.toLowerCase()})`,
        ),
      );
    } else if (s?.mended) {
      out.push(p('hw-good', line('hearthScene.keeper.mended')));
    }
    out.push(foot);
    return out;
  }

  /** `focus`: the button to start on (coming back from a panel it opened). */
  hearthstone(focus?: string): void {
    this.show(
      'hearthstone',
      line('ui.hearthstone.title'),
      (root) => {
        const state = this.host.state();
        const open = openSlots(state);
        const w = warmthProgress(state);
        root.append(p('hw-lead', line('ui.hearthstone.lead')));

        // Carried.
        root.append(h('h3', null, line('ui.hearthstone.carried')));
        const slots = h('div', { class: 'hw-slots' });
        const put = (list: (BlessingId | null)[]): void => {
          const r = setLoadout(this.host.state(), list);
          if (!r.ok) {
            this.refuse({ id: r.reason, params: r.params });
            return;
          }
          this.ctx.sfx('chip');
          this.did();
        };
        let empty = -1;
        // Nothing before it works (D-054): the open slots and the next one with what opens
        // it. With no keeper home there is nothing to set, and one line says why.
        if (state.keepers.length === 0) {
          slots.append(p('hw-dim', line('ui.hearthstone.noKeepers')));
        }
        const drawn = state.keepers.length === 0 ? 0 : Math.min(MAX_SLOTS, open + 1);
        for (let i = 0; i < drawn; i++) {
          const blessing = i < open ? (state.loadout[i] ?? null) : null;
          const el = h(
            'div',
            { class: 'hw-slot' },
            h('small', null, line('ui.hearthstone.slot', { slot: i + 1 })),
          );
          if (i >= open) {
            el.dataset.state = 'shut';
            el.append(
              h('b', null, line('ui.hearthstone.unopened')),
              p(
                null,
                state.keepers.length === 0 || i === 0
                  ? line('ui.hearthstone.opensWithKeeper')
                  : line('hearthScene.hearthstone.needsLevel', { rank: SLOT_RANKS[i - 1] ?? 0 }),
              ),
            );
          } else if (!blessing) {
            if (empty < 0) empty = i;
            el.dataset.state = 'empty';
            el.append(p(null, line('hearthScene.hearthstone.slotEmpty')));
          } else {
            el.dataset.state = 'carried';
            el.append(
              ...this.blessingCard(
                blessing,
                state,
                this.act(`setdown-${blessing}`, line('ui.hearthstone.setDown'), () => {
                  const next = [...this.host.state().loadout];
                  next[i] = null;
                  put(next);
                }),
              ),
            );
          }
          slots.append(el);
        }
        root.append(slots);

        // The bench.
        root.append(h('h3', null, line('hearthScene.hearthstone.bench')));
        const bench: BlessingId[] = [];
        for (const k of state.keepers) {
          const b = BLESSING_OF_KEEPER[k.id];
          if (!state.loadout.includes(b)) bench.push(b);
        }
        if (bench.length === 0) {
          root.append(
            p(
              'hw-dim',
              state.keepers.length === 0
                ? line('hearthScene.hearthstone.none')
                : line('ui.hearthstone.benchEmpty'),
            ),
          );
        } else {
          const grid = h('div', { class: 'hw-slots' });
          for (const b of bench) {
            const go = this.act(
              `carry-${b}`,
              line('ui.hearthstone.carry'),
              () => {
                const next = [...this.host.state().loadout];
                const at = next.findIndex((v, i) => i < openSlots(this.host.state()) && !v);
                if (at < 0) return;
                next[at] = b;
                put(next);
              },
              { primary: true, disabled: empty < 0 },
            );
            const foot = h('div', { class: 'hw-col' }, go);
            if (empty < 0) {
              foot.append(h('span', { class: 'hw-why' }, line('hearthScene.hearthstone.slotFull')));
            }
            const el = h('div', { class: 'hw-slot' }, ...this.blessingCard(b, state, foot));
            grid.append(el);
          }
          root.append(grid);
        }

        // The hearth itself.
        root.append(
          h('h3', null, line('hearthScene.hud.level', { rank: state.rank })),
          h(
            'div',
            { class: 'hw-costs' },
            // The same fill as the bar on the page: warmth of the next level's need.
            this.bar(warmthFill(w.warmth, w.next)),
            h(
              'span',
              null,
              w.next === null
                ? line('hearthScene.hud.warmthTop')
                : line('hearthScene.hud.warmth', {
                    have: w.warmth,
                    need: w.next,
                    next: state.rank + 1,
                  }),
            ),
          ),
          // What raises it, how much more, and what the next level gives (space-r7).
          ...levelLines(state).map((text) => p('hw-dim', text)),
          p('hw-dim', line('hearthScene.hearthstone.light', { light: state.light })),
        );

        const foot: HTMLElement[] = [
          this.act('open-gear', line('ui.hearthstone.gear'), () =>
            this.gear(() => this.hearthstone('open-gear')),
          ),
        ];
        if (!this.host.tutorial()) {
          foot.push(
            this.act('rest', line('ui.hearthstone.rest'), () => {
              this.close();
              this.host.rest();
            }),
          );
        }
        // What resting does, said before the button that does it (never a stray line after).
        if (!this.host.tutorial()) {
          root.append(p('hw-dim', line('hearthScene.hearthstone.restHint')));
        }
        root.append(this.closeRow(...foot));
      },
      focus,
    );
  }

  // ── Gear ───────────────────────────────────────────────────────────────────────────────

  /**
   * `back`: where closing it returns to, when it was opened from another panel. `here`: the
   * piece whose bench the traveller stands at (its row is marked and holds focus).
   */
  gear(back?: () => void, here: GearId | null = null): void {
    this.show(
      'gear',
      line('gear.panel.title'),
      (root) => {
        renderGear(root, {
          state: this.host.state(),
          still: this.host.tutorial(),
          here,
          button: (id, label, run, primary) => this.act(id, label, run, { primary }),
          costs: (cost) => this.costs(cost),
          start: (gear) => {
            const r = queueUpgrade(this.host.state(), gear);
            if (!r.ok) {
              this.refuse({ id: r.reason, params: r.params });
              return;
            }
            // The row itself turns to "the bench is working": no second line under the panel.
            this.ctx.sfx('buildKnock');
            this.did();
          },
        });
        root.append(this.closeRow());
      },
      here ? `gear-${here}` : undefined,
      back,
    );
  }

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
