/**
 * The map: the parchment road from the hearth to the Ringworks (pitch ch. 10).
 *
 * Left, the map plate with a stop for each of the seven destinations; right, a note about the
 * stop that is picked (who holds it, who waits there, what the road teaches, why it is closed);
 * below, what the traveller carries.
 *
 * Mouse: click a stop to read about it, then Set out. Keys and pad: left and right walk the road
 * (the note follows the focused stop, so it has been read), and one confirm on an open stop sets
 * out; up and down move through every control, cancel goes back to the hearth.
 */

import type { Frame } from '@thunderclap-engine/engine/render';
import { h, menuNav } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import { GEAR_NAMES } from '../../content/lines/hearth';
import { type JourneyLineId, journeyLine } from '../../content/lines/journey';
import { STAGES } from '../../content/regions';
import type { GameCtx, GameScene } from '../../game/ctx';
import { awayDays } from '../../game/run';
import { ensureSceneCss } from '../../game/scene-css';
import {
  DESTINATIONS,
  isCleared,
  isFreed,
  isUnlocked,
  nextDestination,
  type ProgressState,
  stageCheckpoint,
  stageCount,
} from '../../rules/progress';
import {
  BLESSING_OF_KEEPER,
  type DestinationId,
  ELEMENT_OF_REGION,
  KEEPER_OF_REGION,
} from '../../rules/types';
import { button, chip, keyGlyph, mountScreen, type Screen } from '../../ui/kit';
import { dimmedCarried, dimmedChip, dimmedNote, emptySlotChip } from './carry';
import { lockedReason, ROAD_POINTS as MAP_POINTS } from './road';

const NAV = { up: 'menuUp', down: 'menuDown', confirm: 'confirm' } as const;

const CSS = /* css */ `
/*
 * The note needs more room as its text grows against the page: at a larger text size, and on a
 * small screen, where text stops shrinking at its smallest readable size while the page goes on
 * shrinking. Both give the note width and height from the plate (--hw-map-grow).
 */
.tc-overlay .hw-map { color: var(--hw-text); --hw-map-grow: var(--hw-grow); }
@media (max-height: 560px), (max-width: 1000px) {
  .tc-overlay .hw-map { --hw-map-grow: max(var(--hw-grow), 0.6); }
  /* The title fills the line over the narrower plate: the hint goes under it, by "You carry". */
  .tc-overlay .hw-map .hw-map-keys { top: calc(826px - var(--hw-map-grow) * 168px); }
}
.tc-overlay .hw-map-title {
  position: absolute; left: 64px; top: 34px; margin: 0;
  font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 62px;
  line-height: 1.1; color: #f6e6bd; text-shadow: 0 3px 0 var(--hw-ink);
}
.tc-overlay .hw-map-keys {
  position: absolute; right: calc(676px + var(--hw-map-grow) * 300px); top: 62px; margin: 0;
  font-size: 22px; color: rgba(234, 220, 189, 0.8);
}
.tc-overlay .hw-map-keys > span { display: flex; align-items: center; gap: 12px; }
.tc-overlay:not([data-input="touch"]) .hw-map-keys > [data-for="touch"],
.tc-overlay[data-input="touch"] .hw-map-keys > [data-for="keys"] { display: none; }
.tc-overlay .hw-map-keys .hw-key { min-width: 38px; height: 38px; font-size: 20px; box-shadow: 0 3px 0 var(--hw-ink); }
.tc-overlay .hw-map-plate {
  position: absolute; left: 64px; top: 124px; overflow: hidden;
  width: calc(1180px - var(--hw-map-grow) * 300px); height: calc(664px - var(--hw-map-grow) * 168px);
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 9px 11px 0 rgba(20, 16, 26, 0.5);
  background:
    radial-gradient(ellipse 40% 34% at 22% 30%, rgba(216, 195, 148, 0.7), transparent 70%),
    radial-gradient(ellipse 36% 40% at 74% 66%, rgba(216, 195, 148, 0.6), transparent 70%),
    var(--hw-paper);
}
.tc-overlay .hw-map-plate > canvas, .tc-overlay .hw-map-plate > svg {
  position: absolute; inset: 0; width: 100%; height: 100%; display: block;
}
.tc-overlay .hw-map-home {
  position: absolute; transform: translate(-50%, 18px); pointer-events: none; white-space: nowrap;
  font-size: 22px; font-weight: 700; color: var(--hw-ink);
  background: rgba(240, 227, 196, 0.92); border: 2px solid var(--hw-ink);
  border-radius: 12px 14px 11px 15px; padding: 2px 12px;
}
.tc-overlay .hw-stop {
  position: absolute; transform: translate(-50%, -50%); width: 76px; height: 76px;
  border-radius: 50%; border: 4px solid var(--hw-ink); padding: 0; cursor: pointer;
  background: var(--hw-parchment-hi); color: var(--hw-ink);
  font-family: var(--tc-font-body); font-size: 30px; font-weight: 700; line-height: 1;
  box-shadow: 3px 4px 0 var(--hw-ink-soft);
  transition: transform 90ms ease-out, box-shadow 90ms ease-out;
}
.tc-overlay .hw-stop:hover { transform: translate(-50%, -50%) scale(1.08); }
.tc-overlay .hw-stop:focus-visible { outline: 4px solid var(--hw-glow); outline-offset: 5px; }
.tc-overlay .hw-stop[data-state="freed"] { background: var(--hw-sage); color: #f4ecd6; }
.tc-overlay .hw-stop[data-state="next"], .tc-overlay .hw-stop[data-state="lastPage"] {
  background: radial-gradient(circle at 50% 42%, var(--hw-glow) 0%, var(--hw-lantern) 72%);
  box-shadow: 3px 4px 0 var(--hw-ink-soft), 0 0 0 10px rgba(255, 217, 131, 0.38), 0 0 46px 14px rgba(242, 181, 74, 0.7);
  animation: hw-stop-glow 2.2s ease-in-out infinite;
}
.tc-overlay .hw-stop[data-state="locked"], .tc-overlay .hw-stop[data-state="ended"] {
  background: rgba(214, 196, 158, 0.9); color: rgba(42, 33, 48, 0.62);
  border-style: dashed; border-color: rgba(42, 33, 48, 0.62); box-shadow: none;
}
.tc-overlay .hw-stop[aria-pressed="true"] { transform: translate(-50%, -50%) scale(1.16); border-width: 6px; }
.tc-overlay .hw-stop[aria-pressed="true"]::after {
  content: ''; position: absolute; inset: -16px; border-radius: 50%;
  border: 4px dashed var(--hw-ink); pointer-events: none;
}
.tc-overlay .hw-stop-name {
  position: absolute; left: 50%; top: 100%; transform: translate(-50%, 16px); white-space: nowrap;
  font-size: 22px; font-weight: 700; color: var(--hw-ink); pointer-events: none;
  background: rgba(240, 227, 196, 0.92); border: 2px solid var(--hw-ink);
  border-radius: 12px 14px 11px 15px; padding: 2px 12px;
}
.tc-overlay .hw-stop[data-state="locked"] .hw-stop-name { color: rgba(42, 33, 48, 0.7); border-color: rgba(42, 33, 48, 0.5); font-weight: 600; }
.tc-overlay .hw-stop[data-over] .hw-stop-name { top: auto; bottom: 100%; transform: translate(-50%, -16px); }
.tc-overlay .hw-stop[data-above] .hw-stop-name { left: auto; right: 100%; top: 50%; transform: translate(-22px, -50%); }
@keyframes hw-stop-glow {
  0%, 100% { box-shadow: 3px 4px 0 var(--hw-ink-soft), 0 0 0 8px rgba(255, 217, 131, 0.3), 0 0 36px 10px rgba(242, 181, 74, 0.55); }
  50% { box-shadow: 3px 4px 0 var(--hw-ink-soft), 0 0 0 13px rgba(255, 217, 131, 0.42), 0 0 54px 18px rgba(242, 181, 74, 0.8); }
}

.tc-overlay .hw-map-carry {
  position: absolute; left: 64px; top: calc(830px - var(--hw-map-grow) * 168px); box-sizing: border-box;
  width: calc(1180px - var(--hw-map-grow) * 300px);
  display: flex; flex-direction: column; gap: 12px;
}
.tc-overlay .hw-map-carry h3, .tc-overlay .hw-map-detail h3 {
  margin: 0; font-size: 22px; font-weight: 600; letter-spacing: 1.5px; text-transform: uppercase;
}
.tc-overlay .hw-map-carry h3 { color: rgba(234, 220, 189, 0.8); }
.tc-overlay .hw-map-carry .hw-row { gap: 14px; }
.tc-overlay .hw-map-carry .hw-chip { font-size: 24px; padding: 6px 18px; }
.tc-overlay .hw-map-carry .hw-chip canvas { width: 40px; height: 40px; margin: -6px 0 -6px -8px; }
.tc-overlay .hw-map-carry .hw-chip[data-empty] { border-style: dashed; background: rgba(230, 213, 174, 0.14); color: var(--hw-text); box-shadow: none; font-weight: 500; }
.tc-overlay .hw-map-carry .hw-chip[data-dimmed] { background: #cdbf9f; }
.tc-overlay .hw-map-carry p { margin: 0; font-size: 22px; line-height: 1.3; color: rgba(234, 220, 189, 0.86); }

.tc-overlay .hw-map-detail {
  position: absolute; left: calc(1290px - var(--hw-map-grow) * 300px); top: calc(124px - var(--hw-map-grow) * 180px);
  width: calc(570px + var(--hw-map-grow) * 300px); height: calc(900px + var(--hw-map-grow) * 180px); box-sizing: border-box;
  display: flex; flex-direction: column; gap: 14px;
  background: var(--hw-paper); color: var(--hw-ink);
  border: 3px solid var(--hw-ink); border-radius: var(--hw-wobble-soft);
  box-shadow: 9px 11px 0 rgba(20, 16, 26, 0.5); padding: 30px 36px 30px;
  font-size: 26px; line-height: 1.34;
}
.tc-overlay .hw-map-detail h2 {
  margin: 0; font-family: var(--tc-font-display); font-style: italic; font-weight: 500;
  font-size: 54px; line-height: 1.05;
}
.tc-overlay .hw-map-detail p { margin: 0; }
.tc-overlay .hw-map-sub { font-size: 24px; color: rgba(42, 33, 48, 0.74); font-style: italic; }
.tc-overlay .hw-map-state { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; }
.tc-overlay .hw-map-state .hw-chip { font-size: 22px; padding: 4px 16px; box-shadow: 2px 3px 0 var(--hw-ink-soft); }
.tc-overlay .hw-map-state .hw-chip[data-badge="locked"] { border-style: dashed; background: transparent; box-shadow: none; }
.tc-overlay .hw-map-who {
  display: flex; gap: 16px; align-items: center;
  border-top: 3px dashed rgba(185, 151, 102, 0.85); padding-top: 14px;
}
.tc-overlay .hw-map-who canvas { width: 104px; height: 104px; flex: none; }
.tc-overlay .hw-map-who small { display: block; font-size: 23px; color: rgba(42, 33, 48, 0.78); margin-top: 4px; }
.tc-overlay .hw-map-teach { border-top: 3px dashed rgba(185, 151, 102, 0.85); padding-top: 14px; display: flex; flex-direction: column; gap: 6px; }
.tc-overlay .hw-map-teach h3 { color: rgba(42, 33, 48, 0.66); }
.tc-overlay .hw-map-stage { font-weight: 600; }
.tc-overlay .hw-map-foot { margin-top: auto; display: flex; flex-direction: column; gap: 14px; }
.tc-overlay .hw-map-away { font-size: 23px; color: rgba(42, 33, 48, 0.8); }
.tc-overlay .hw-map-foot .tc-button { width: 100%; }
`;

type StopState = 'freed' | 'next' | 'keeperWaits' | 'locked' | 'lastPage' | 'ended';

/** What the map says about a destination, straight from the progress rules. */
export function stopState(p: ProgressState, dest: DestinationId): StopState {
  if (dest === 'ringworks') {
    if (!isUnlocked(p, dest)) return 'locked';
    if (!isCleared(p, dest)) return 'next';
    return p.ending === null ? 'lastPage' : 'ended';
  }
  if (isFreed(p, dest)) return 'freed';
  if (!isUnlocked(p, dest)) return 'locked';
  return isCleared(p, dest) ? 'keeperWaits' : 'next';
}

const MARK: Record<StopState, string> = {
  freed: '✓',
  next: '',
  keeperWaits: '',
  locked: '',
  lastPage: '',
  ended: '✓',
};

/** The dashed road, for when the art module (which paints it on the plate) is absent. */
function fallbackRoad(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 640 360');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'polyline');
  path.setAttribute('points', MAP_POINTS.map(([x, y]) => `${x},${y}`).join(' '));
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#6b5638');
  path.setAttribute('stroke-width', '3');
  path.setAttribute('stroke-dasharray', '7 6');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

/** How long after the map opens a touch tap is taken for the finger that opened it (ms). */
const OPENING_TAP_MS = 400;

class MapScene implements GameScene {
  readonly name = 'map';
  private ctx!: GameCtx;
  private screen: Screen | null = null;
  private progress!: ProgressState;
  private selected: DestinationId = 'highDraught';
  private readonly stops = new Map<DestinationId, HTMLButtonElement>();
  private detail!: HTMLElement;
  private go: HTMLButtonElement | null = null;

  enter(ctx: GameCtx): void {
    this.ctx = ctx;
    ensureSceneCss('map', CSS);
    ctx.music('title');
    this.progress = ctx.save.get().progress;
    const screen = mountScreen(ctx, 'map', { backdrop: true });
    this.screen = screen;
    // The finger that pressed Use at the road sign is still coming up as the map opens, and its
    // tap would land on whatever the map put under it ("Set out"). A touch tap in the map's
    // first moment is that finger, not a choice: it is dropped.
    const openedAt = performance.now();
    screen.element.addEventListener(
      'click',
      (e) => {
        const touch = (e as PointerEvent).pointerType === 'touch';
        if (touch && performance.now() - openedAt < OPENING_TAP_MS) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true,
    );

    const plate = h('div', {
      class: 'hw-map-plate',
      role: 'group',
      'aria-label': line('journey.map.road'),
    });
    let art: HTMLCanvasElement | null = null;
    try {
      art = ctx.art?.plate('mapBare', 1280) ?? null;
    } catch {
      art = null;
    }
    plate.append(art ?? fallbackRoad());

    const [hx, hy] = MAP_POINTS[0] as readonly [number, number];
    const home = h('span', { class: 'hw-map-home' }, line('ui.map.hearth'));
    home.style.left = `${(hx / 640) * 100}%`;
    home.style.top = `${(hy / 360) * 100}%`;
    plate.append(home);

    DESTINATIONS.forEach((dest, i) => {
      const [x, y] = MAP_POINTS[i + 1] as readonly [number, number];
      const state = stopState(this.progress, dest);
      const name = line(`ui.region.${dest}.name`);
      const stop = h(
        'button',
        { class: 'hw-stop', type: 'button', 'aria-pressed': 'false' },
        MARK[state] || String(i + 1),
        h('span', { class: 'hw-stop-name' }, name),
      ) as HTMLButtonElement;
      stop.dataset.action = `place-${dest}`;
      stop.dataset.state = state === 'keeperWaits' ? 'next' : state;
      stop.setAttribute('aria-label', `${name}. ${this.stateLine(dest, state)}`);
      // The last stop sits in the top right corner: its name goes to its left, inside the plate.
      if (dest === 'ringworks') stop.dataset.above = '';
      // The first stop has the hearth under it and the second close by: its name goes on top.
      if (i === 0) stop.dataset.over = '';
      stop.style.left = `${(x / 640) * 100}%`;
      stop.style.top = `${(y / 360) * 100}%`;
      stop.addEventListener('focus', () => this.select(dest));
      stop.addEventListener('click', (e) => {
        this.select(dest);
        // A key or pad confirm (a click with no pointer behind it) on a stop the road reaches
        // sets out: the stop was already picked and its note read when focus landed on it.
        if (e.detail === 0 && this.go?.dataset.action === `embark-${dest}` && !this.go.disabled) {
          this.go.click();
          return;
        }
        ctx.sfx('chip');
        if (this.go && !this.go.disabled) this.go.focus({ preventScroll: true });
      });
      this.stops.set(dest, stop);
      plate.append(stop);
    });

    this.detail = h('aside', { class: 'hw-map-detail', 'aria-live': 'polite' });
    screen.element.append(
      h('h1', { class: 'hw-map-title' }, line('ui.map.title')),
      plate,
      h(
        'p',
        { class: 'hw-map-keys', 'aria-hidden': 'true' },
        // With a finger there is no key to name: the hint says to tap (CSS on `data-input`).
        h(
          'span',
          { 'data-for': 'keys' },
          keyGlyph(ctx, 'menuLeft'),
          keyGlyph(ctx, 'menuRight'),
          line('journey.map.keys'),
        ),
        h('span', { 'data-for': 'touch' }, line('journey.map.touch')),
      ),
      this.carry(),
      this.detail,
    );

    // The engine does not pass Backspace to the game while a button has focus (and one always
    // has here), so the map listens for it itself.
    screen.element.addEventListener('keydown', (e) => {
      if (e.key !== 'Backspace' || e.repeat || ctx.ui.stack.hasModal) return;
      e.preventDefault();
      ctx.flow.closeMap();
    });

    this.select(nextDestination(this.progress) ?? 'ringworks');
    (this.go && !this.go.disabled ? this.go : this.stops.get(this.selected))?.focus({
      preventScroll: true,
    });
  }

  exit(): void {
    this.screen?.dispose();
    this.screen = null;
    this.stops.clear();
    this.go = null;
  }

  update(): void {
    const { ctx, screen } = this;
    if (!screen || ctx.ui.stack.hasModal) return;
    const { input } = ctx;
    if (input.pressed('menuLeft')) {
      this.step(-1);
      return;
    }
    if (input.pressed('menuRight')) {
      this.step(1);
      return;
    }
    // The map has no book: Esc, Start and the pad's B all walk back to the hearth.
    if (input.pressed('cancel') || input.pressed('pause')) {
      ctx.flow.closeMap();
      return;
    }
    menuNav(input, screen.element, NAV);
  }

  render(frame: Frame): void {
    frame.clear(0.165, 0.141, 0.2);
  }

  /** Walk the road: pick the stop before or after the picked one. */
  private step(dir: -1 | 1): void {
    const i = DESTINATIONS.indexOf(this.selected) + dir;
    const dest = DESTINATIONS[Math.max(0, Math.min(DESTINATIONS.length - 1, i))];
    if (!dest) return;
    this.ctx.sfx('chip');
    this.stops.get(dest)?.focus({ preventScroll: true });
  }

  private stateLine(dest: DestinationId, state: StopState): string {
    if (dest === 'ringworks') {
      if (state === 'locked') return this.lockedLine(dest);
      if (state === 'lastPage') return journeyLine('journey.map.state.lastPage');
      if (state === 'ended') return journeyLine('journey.map.state.ended');
      return journeyLine('journey.map.state.next');
    }
    const keeper = KEEPER_OF_REGION[dest];
    if (state === 'freed') return journeyLine('journey.map.state.freed', { keeper });
    if (state === 'keeperWaits') return journeyLine('journey.map.state.keeperWaits', { keeper });
    if (state === 'locked') return this.lockedLine(dest);
    return journeyLine('journey.map.state.next');
  }

  private lockedLine(dest: DestinationId): string {
    const why = lockedReason(this.progress, dest);
    return journeyLine(why.id, 'place' in why ? { place: why.place } : {});
  }

  private select(dest: DestinationId): void {
    if (this.selected === dest && this.detail.childElementCount > 0) return;
    this.selected = dest;
    for (const [id, stop] of this.stops) stop.setAttribute('aria-pressed', String(id === dest));
    this.renderDetail(dest);
  }

  private renderDetail(dest: DestinationId): void {
    const { ctx, progress } = this;
    const state = stopState(progress, dest);
    const region = dest === 'ringworks' ? null : dest;
    const badge: 'freed' | 'next' | 'locked' =
      state === 'freed' || state === 'ended' ? 'freed' : state === 'locked' ? 'locked' : 'next';
    const badgeChip = chip(
      // The Ringworks is not a region to free: with the last page chosen, the book is read.
      journeyLine(state === 'ended' ? 'journey.map.badge.read' : `journey.map.badge.${badge}`),
      badge === 'freed' ? 'sage' : badge === 'next' ? 'lantern' : 'parchment',
    );
    badgeChip.dataset.badge = badge;

    const sub = region
      ? journeyLine(state === 'freed' ? 'journey.map.sub.freed' : 'journey.map.sub', {
          element: line(`ui.element.${ELEMENT_OF_REGION[region]}`),
          warden: line(`ui.warden.${region}`),
        })
      : journeyLine('journey.map.sub.ringworks');

    const who = h('div', { class: 'hw-map-who' });
    if (region) {
      const keeper = KEEPER_OF_REGION[region];
      const blessing = BLESSING_OF_KEEPER[keeper];
      const icon = this.icon(`keeper:${keeper}`, 208);
      if (icon) who.append(icon);
      who.append(
        h(
          'p',
          null,
          journeyLine(
            state === 'freed' ? 'journey.map.keeper.home' : 'journey.map.keeper.waiting',
            { keeper, blessing },
          ),
          h(
            'small',
            null,
            journeyLine('journey.home.blessing', {
              blessing,
              blurb: line(`ui.blessing.${blessing}.blurb`),
            }),
          ),
        ),
      );
    } else {
      who.append(h('p', null, journeyLine('journey.map.ringworks.who')));
    }

    const teach = h(
      'div',
      { class: 'hw-map-teach' },
      h('p', null, journeyLine(`journey.map.teach.${dest}` as JourneyLineId)),
    );
    if (state === 'next') {
      const stage = stageCheckpoint(progress, dest);
      const ground = STAGES[dest][stage - 1]?.ground ?? 'glade';
      teach.append(
        h(
          'p',
          { class: 'hw-map-stage' },
          journeyLine('journey.map.stage', {
            stage,
            total: stageCount(dest),
            ground: journeyLine(`journey.map.ground.${ground}`).toLowerCase(),
          }),
        ),
      );
    } else if (state === 'freed') {
      teach.append(h('p', { class: 'hw-map-stage' }, journeyLine('journey.map.stage.again')));
    }

    const canGo = ctx.flow.canEmbark(dest);
    let go: HTMLButtonElement;
    if (state === 'ended') {
      go = button(ctx, line('ui.title.turnBack'), () => ctx.flow.turnBackPage(), {
        variant: 'primary',
      });
      go.dataset.action = 'turn-back';
    } else {
      go = button(
        ctx,
        state === 'lastPage' ? journeyLine('journey.map.lastPage') : line('ui.map.setOut'),
        () => ctx.flow.embark(dest),
        { variant: 'primary', disabled: !canGo },
      );
      go.dataset.action = `embark-${dest}`;
    }
    this.go = go;
    const back = button(ctx, journeyLine('journey.map.back'), () => ctx.flow.closeMap());
    back.dataset.action = 'close-map';

    const away = canGo && state !== 'lastPage' && state !== 'ended';
    this.detail.dataset.dest = dest;
    this.detail.dataset.state = state;
    this.detail.replaceChildren(
      h('h2', null, line(`ui.region.${dest}.name`)),
      h('p', { class: 'hw-map-sub' }, sub),
      h(
        'div',
        { class: 'hw-map-state' },
        badgeChip,
        h('p', { 'data-role': 'state' }, this.stateLine(dest, state)),
      ),
      who,
      teach,
      h(
        'div',
        { class: 'hw-map-foot' },
        ...(away ? [h('p', { class: 'hw-map-away', 'data-role': 'away' }, this.awayLine())] : []),
        // What the button below does, before it is pressed.
        ...(state === 'ended'
          ? [
              h(
                'p',
                { class: 'hw-map-away', 'data-role': 'turn-back-note' },
                journeyLine('journey.map.ended.turnBack'),
              ),
            ]
          : []),
        go,
        back,
      ),
    );
  }

  /** When the traveller will be home, in the day numbers the hearth shows. */
  private awayLine(): string {
    const today = this.ctx.flow.hearth().day;
    return journeyLine('journey.map.away', {
      today,
      back: today + awayDays('home'),
      fell: today + awayDays('fell'),
    });
  }

  /** What the traveller carries: flame, staff, blessings by slot, and the pack. */
  private carry(): HTMLElement {
    const { ctx } = this;
    const { kit } = ctx.flow.expeditionRun();
    const hearth = ctx.flow.hearth();
    const row = h('div', { class: 'hw-row' });
    row.append(
      chip(journeyLine('journey.map.carry.flame', { flame: kit.maxFlame }), 'lantern'),
      // The staff by the name the forge gives it ("Untempered staff"), not a bare level.
      chip(GEAR_NAMES.staff[kit.staffLevel] ?? GEAR_NAMES.staff[0]),
    );
    if (kit.loadout.length === 0) {
      const none = chip(journeyLine('journey.map.carry.noBlessing'));
      none.dataset.empty = '';
      row.append(none);
    }
    // Empty slots say so once, after the blessings that are set.
    const dimmed = dimmedCarried(hearth);
    for (const slot of kit.loadout) {
      if (!slot) continue;
      const dim = slot.dimmed ? dimmed.find((d) => d.blessing === slot.blessing) : undefined;
      const said = dim ? dimmedChip(dim) : null;
      const c = chip(
        said
          ? journeyLine(said.id, said.params)
          : journeyLine('journey.map.carry.blessing', {
              blessing: slot.blessing,
              tier: slot.tier,
            }),
      );
      if (dim) c.dataset.dimmed = '';
      const icon = this.icon(`blessing:${slot.blessing}`, 80);
      if (icon) c.prepend(icon);
      row.append(c);
    }
    const open = kit.loadout.length > 0 ? emptySlotChip(hearth) : null;
    if (open) {
      const empty = chip(journeyLine(open.id, open.params));
      empty.dataset.empty = '';
      empty.dataset.slot =
        open.id.endsWith('openSlot') || open.id.endsWith('openSlots') ? 'open' : 'unset';
      row.append(empty);
    }
    const packed = kit.berries + kit.tonics;
    const pack = chip(
      packed > 0
        ? journeyLine('journey.map.carry.pack', { berries: kit.berries, tonics: kit.tonics })
        : hearth.stock.berries + hearth.stock.tonics > 0
          ? journeyLine('journey.map.carry.packEmpty')
          : line('ui.hud.packEmpty'),
    );
    pack.dataset.role = 'pack';
    if (packed === 0) pack.dataset.empty = '';
    row.append(pack);
    const section = h(
      'section',
      { class: 'hw-map-carry', 'data-role': 'carry' },
      h('h3', null, journeyLine('journey.map.carry')),
      row,
    );
    // Until a keeper is home, say once what a keeper and a blessing are.
    if (this.progress.freed.length === 0) {
      section.append(h('p', { 'data-role': 'gloss' }, journeyLine('journey.map.gloss')));
    }
    // A dimmed blessing says why, what it costs on this road, and what undoes it.
    const note = dimmedNote(dimmed);
    if (note) {
      section.append(
        h('p', { 'data-role': 'dimmed', 'data-line': note.id }, journeyLine(note.id, note.params)),
      );
    }
    return section;
  }

  /** A fresh copy of an art icon (the art module caches its own canvas, which may be mounted elsewhere). */
  private icon(id: string, size: number): HTMLCanvasElement | null {
    try {
      const src = this.ctx.art?.icon(id, size);
      if (!src) return null;
      const copy = document.createElement('canvas');
      copy.width = src.width;
      copy.height = src.height;
      copy.getContext('2d')?.drawImage(src, 0, 0);
      copy.setAttribute('aria-hidden', 'true');
      return copy;
    } catch {
      return null;
    }
  }
}

export const createScene = (): GameScene => new MapScene();
