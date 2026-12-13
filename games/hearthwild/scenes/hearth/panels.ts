/**
 * The hearth's panels (hearth-scene): plans, a keeper's card, the ledger, the hearthstone
 * (blessings, rank, rest), gear, the store and pack, and the morning report. Each is a kit
 * panel whose content is redrawn in place after every action, so what it shows is always the
 * hearth as it stands. Every disabled button has its reason beside it.
 */
import { h, type PanelHandle } from '@thunderclap-engine/engine/ui';
import { BUILDING_DEFS } from '../../content/buildings';
import { GEAR_DEFS } from '../../content/gear';
import { SLOT_RANKS } from '../../content/hearth';
import { JOB_DEFS } from '../../content/keepers';
import { line } from '../../content/lines';
import {
  BLESSING_NAMES,
  BUILDING_NAMES,
  GEAR_NAMES,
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
  fillPack,
  gearRows,
  type HearthState,
  type HomecomingReport,
  hasNest,
  type LedgerRow,
  type LineRef,
  ledgerRows,
  openSlots,
  packCapacity,
  queueUpgrade,
  setLoadout,
  setPin,
  spareBerries,
  stockChips,
  supperNeed,
  topUpRoom,
  underWork,
  upgradeBuilding,
  warmthProgress,
} from '../../rules/hearth';
import {
  BLESSING_OF_KEEPER,
  type BlessingId,
  type BuildingId,
  type JobId,
  KEEPER_OF_BLESSING,
  type KeeperId,
  MAX_SLOTS,
  RESOURCES,
  type ResourceId,
  type Stock,
} from '../../rules/types';
import { button, openPanel } from '../../ui/kit';
import { iconImg } from './hud';
import { levelLines } from './space';
import { comfortOf, warmthFill, workersOf } from './world';

export type PanelName =
  'plans' | 'keeper' | 'ledger' | 'hearthstone' | 'gear' | 'store' | 'morning';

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
  private jobNotes(row: LedgerRow, full: boolean): HTMLElement[] {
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
    if (full && row.jobs.includes('hauling')) {
      out.push(p('hw-dim', line('hearthScene.keeper.hauling')));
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

  keeper(id: KeeperId): void {
    this.show('keeper', KEEPER_NAMES[id], (root) => {
      const state = this.host.state();
      const row = ledgerRows(state).find((r) => r.keeper === id);
      if (!row) {
        root.append(p(null, hearthLine('no.notHome', { keeper: id })), this.closeRow());
        return;
      }
      const body = h('div', { class: 'hw-card-body' });
      body.append(p(null, line(keeperBlurb(id))));
      body.append(p(null, `${this.host.doing(id, ref(row.doing))} · ${ref(row.state)}`));
      if (row.fix)
        body.append(p(fixTone(row.state.id), `${line('ui.ledger.fix')}: ${ref(row.fix)}`));
      body.append(
        p(
          'hw-dim',
          hasNest(state, id) ? line('hearthScene.keeper.nest') : line('hearthScene.keeper.noNest'),
        ),
      );
      root.append(h('div', { class: 'hw-card' }, this.icon(`keeper:${id}`, 132), body));

      const b = row.blessing;
      const bless = h('div', { class: 'hw-card-body' });
      bless.append(
        h(
          'h4',
          null,
          line('hearthScene.keeper.lends', { blessing: BLESSING_NAMES[b.blessing] }),
          h('small', null, line(tierName(b.effectiveTier))),
        ),
        p(null, line(blessingBlurb(b.blessing))),
      );
      const note = this.blessingNote(row);
      if (note) bless.append(note);
      bless.append(
        h(
          'div',
          { class: 'hw-costs' },
          h('span', null, line('hearthScene.keeper.mastery')),
          this.bar(row.skillProgress),
        ),
      );
      root.append(h('div', { class: 'hw-card' }, this.icon(`blessing:${b.blessing}`, 84), bless));

      root.append(
        h('h3', null, line('hearthScene.keeper.work')),
        this.pinSeg(row, 'pin-'),
        ...this.jobNotes(row, true),
        p('hw-dim', line('hearthScene.keeper.workHint')),
        this.closeRow(),
      );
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
        for (let i = 0; i < MAX_SLOTS; i++) {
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

  /** `back`: where closing it returns to, when it was opened from another panel. */
  gear(back?: () => void): void {
    this.show(
      'gear',
      line('hearthScene.gear.title'),
      (root) => {
        const state = this.host.state();
        root.append(p('hw-lead', line('ui.forge.lead')));
        const cards = h('div', { class: 'hw-cards', 'data-gear': '' });
        for (const row of gearRows(state)) {
          const names = GEAR_NAMES[row.gear] as readonly string[];
          const body = h('div', { class: 'hw-card-body' });
          body.append(
            h(
              'h4',
              null,
              line(`ui.forge.${row.gear}`),
              h('small', null, line(`ui.forge.${row.gear}.effect`)),
            ),
            p(null, `${line('ui.forge.now')}: ${names[row.level] ?? ''}`),
          );
          let iconOf: BuildingId = 'sawmill';
          if (row.progress !== null) {
            const step = GEAR_DEFS[row.gear][row.level];
            if (step) iconOf = step.at;
            body.append(
              p(null, `${line('ui.forge.working')}: ${names[row.level + 1] ?? ''}`),
              this.bar(row.progress),
            );
          } else if (row.next) {
            const next = row.next;
            iconOf = next.at;
            body.append(
              p(null, `${line('ui.forge.next')}: ${names[next.level] ?? ''}`),
              p(
                'hw-dim',
                line('hearthScene.gear.maker', {
                  keeper: KEEPER_NAMES[next.maker],
                  building: BUILDING_NAMES[next.at],
                }),
              ),
              this.costs(next.cost),
            );
            const why = next.locked
              ? ref(next.locked)
              : next.affordable
                ? ''
                : hearthLine('no.cost');
            const go = this.act(
              `gear-${row.gear}`,
              line('ui.forge.ask'),
              () => {
                const r = queueUpgrade(this.host.state(), row.gear);
                if (!r.ok) {
                  this.refuse({ id: r.reason, params: r.params });
                  return;
                }
                this.ctx.sfx('buildKnock');
                this.say(
                  line('hearthScene.toast.asked', {
                    keeper: KEEPER_NAMES[next.maker],
                    building: BUILDING_NAMES[next.at],
                  }),
                  'good',
                );
                this.did();
              },
              { primary: true, disabled: why !== '' },
            );
            const foot = h('div', { class: 'hw-row' }, go);
            if (why) foot.append(h('span', { class: 'hw-why' }, why));
            body.append(foot);
            // Short of fibre: say where fibre comes from, here where it is first needed.
            if (!next.locked && (next.cost.fibre ?? 0) > state.stock.fibre) {
              body.append(p('hw-dim', line('hearthScene.gear.fibre')));
            }
          } else {
            body.append(p('hw-good', line('ui.forge.best')));
          }
          cards.append(h('div', { class: 'hw-card' }, this.icon(`building:${iconOf}`, 64), body));
        }
        root.append(cards, this.closeRow());
      },
      undefined,
      back,
    );
  }

  // ── The store and the pack ─────────────────────────────────────────────────────────────

  store(): void {
    this.show(
      'store',
      line('ui.store.title'),
      (root) => {
        const state = this.host.state();
        const size = packCapacity(state);
        const packed = state.pack.berries + state.pack.tonics;
        root.append(p('hw-lead', line('ui.store.lead')));
        root.append(h('h3', null, line('ui.store.stock')));
        const chips = stockChips(state);
        const stock = h('div', { class: 'hw-costs' });
        for (const c of chips) {
          stock.append(
            h(
              'span',
              { class: 'hw-cost', 'data-res': c.res },
              this.icon(`resource:${c.res}`, 34),
              h('span', null, `${RESOURCE_LABELS[c.res]} ${c.n}`),
            ),
          );
        }
        if (chips.length === 0) stock.append(h('span', null, line('hearthScene.store.empty')));
        else {
          stock.append(
            h('span', { class: 'hw-dim' }, line('hearthScene.store.room', { cap: chips[0]!.cap })),
          );
        }
        root.append(stock);
        // What the keepers eat at dusk, said where the food is: the pack never takes it.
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

        root.append(
          h(
            'h3',
            null,
            `${line('ui.store.pack')} · ${line('ui.store.packRoom', { count: packed, max: size })}`,
          ),
        );
        const setPack = (berries: number, tonics: number): void => {
          const r = fillPack(this.host.state(), { berries, tonics });
          if (!r.ok) {
            this.refuse({ id: r.reason, params: r.params });
            return;
          }
          this.ctx.sfx('gather');
          this.did();
        };
        const rowOf = (res: 'berries' | 'tonics'): HTMLElement => {
          const have = state.pack[res];
          const inStore = state.stock[res];
          const full = packed >= size;
          // Berries beyond supper only: the rest is the keepers'.
          const kept = res === 'berries' && inStore >= 1 && spareBerries(state) < 1;
          const take = this.act(
            `pack-${res}-take`,
            line('ui.store.take'),
            () => {
              const s = this.host.state();
              setPack(
                s.pack.berries + (res === 'berries' ? 1 : 0),
                s.pack.tonics + (res === 'tonics' ? 1 : 0),
              );
            },
            { disabled: full || inStore < 1 || kept },
          );
          const back = this.act(
            `pack-${res}-back`,
            line('ui.store.putBack'),
            () => {
              const s = this.host.state();
              setPack(
                s.pack.berries - (res === 'berries' ? 1 : 0),
                s.pack.tonics - (res === 'tonics' ? 1 : 0),
              );
            },
            { disabled: have < 1 },
          );
          const why =
            inStore < 1
              ? line('ui.store.none')
              : full
                ? line('ui.store.packFull')
                : kept
                  ? line('hearthScene.store.supperKept')
                  : '';
          const text = h('div', null, p(null, line(`hearthScene.store.${res}`)));
          if (why) text.append(p('hw-why', why));
          return h(
            'div',
            { class: 'hw-pack-row', 'data-res': res },
            this.icon(`resource:${res}`, 52),
            h('span', null, RESOURCE_LABELS[res as ResourceId], ' ', h('b', null, String(have))),
            text,
            take,
            back,
          );
        };
        root.append(rowOf('berries'), h('hr', { class: 'hw-rule' }), rowOf('tonics'));
        const fill = this.act(
          'pack-fill',
          line('ui.store.fill'),
          () => {
            const r = fillPack(this.host.state());
            if (!r.ok) {
              this.refuse({ id: r.reason, params: r.params });
              return;
            }
            this.ctx.sfx('gather');
            this.did();
          },
          {
            primary: true,
            disabled: topUpRoom(state) < 1,
          },
        );
        root.append(this.closeRow(fill));
      },
      'pack-fill',
    );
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
function fixTone(state: string): string {
  return state === 'state.idle' ||
    state === 'state.waiting' ||
    state === 'state.foraging' ||
    state === 'state.content'
    ? 'hw-advice'
    : 'hw-why';
}
