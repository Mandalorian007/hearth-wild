/**
 * Stub scenes: one blank-page stand-in per wave-2 scene, so the whole story clicks through
 * (title → prologue → hearth → map → expedition ×3 → befriend → homecoming → … → ending).
 * Each shows what it is and offers the flow calls the real scene will make. A wave-2 workstream
 * replaces a stub by pointing its entry in the SCENES table (main.ts) at its own factory.
 */

import type { Frame } from '@thunderclap-engine/engine/render';
import { h, menuNav, type PanelHandle } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import type { GameCtx, GameScene } from '../../game/ctx';
import type { SceneParams } from '../../game/flow';
import { DESTINATIONS, isFreed, stagesCleared } from '../../rules/progress';
import type { RegionId } from '../../rules/types';
import { button, chip, mountScreen, note, openPanel, type Screen } from '../../ui/kit';

const NAV = { up: 'menuUp', down: 'menuDown', confirm: 'confirm' } as const;

/** A stub: a parchment note in the middle of a dusk page, with a menu of flow calls. */
class StubScene implements GameScene {
  private ctx!: GameCtx;
  private screen: Screen | null = null;

  constructor(
    readonly name: string,
    private readonly build: (ctx: GameCtx) => {
      title: string;
      body: (string | Node)[];
      menu: Node[];
    },
  ) {}

  enter(ctx: GameCtx): void {
    this.ctx = ctx;
    const screen = mountScreen(ctx, 'stub', { backdrop: true });
    screen.element.dataset.stub = this.name;
    this.screen = screen;
    const { title, body, menu } = this.build(ctx);
    screen.element.append(
      note(
        title,
        ...body,
        h('p', { class: 'hw-stub-tag' }, line('shell.stub.note')),
        h('div', { class: 'hw-menu' }, ...menu),
      ),
    );
    screen.element
      .querySelector<HTMLElement>('button:not(:disabled)')
      ?.focus({ preventScroll: true });
  }

  exit(): void {
    this.screen?.dispose();
    this.screen = null;
  }

  update(): void {
    if (this.screen && !this.ctx.ui.stack.hasModal)
      menuNav(this.ctx.input, this.screen.element, NAV);
  }

  render(frame: Frame): void {
    frame.clear(0.165, 0.141, 0.2);
  }
}

const act = (ctx: GameCtx, id: string, label: string, fn: () => void, primary = false) => {
  const b = button(ctx, label, fn, { variant: primary ? 'primary' : 'default' });
  b.dataset.action = id;
  return b;
};

export const createHearthStub = (_ctx: GameCtx, params: SceneParams['hearth']): GameScene =>
  new StubScene('hearth', (ctx) => {
    const ended = ctx.save.get().progress.ending !== null;
    return {
      title: line(params.tutorial ? 'shell.stub.hearth.tutorial' : 'shell.stub.hearth'),
      body: params.woke ? [line('shell.stub.hearth.woke')] : [],
      menu: [
        ...(params.tutorial
          ? [
              act(
                ctx,
                'finish-tutorial',
                line('shell.stub.hearth.finishTutorial'),
                () => {
                  ctx.flow.completeTutorial();
                  ctx.flow.toHearth();
                },
                true,
              ),
            ]
          : [
              act(
                ctx,
                'open-map',
                line('shell.stub.hearth.openMap'),
                () => ctx.flow.openMap(),
                true,
              ),
            ]),
        ...(ended
          ? [
              act(ctx, 'turn-back', line('shell.stub.hearth.turnBack'), () =>
                ctx.flow.turnBackPage(),
              ),
            ]
          : []),
      ],
    };
  });

export const createMapStub = (): GameScene =>
  new StubScene('map', (ctx) => {
    const progress = ctx.save.get().progress;
    const places = DESTINATIONS.map((dest) => {
      const open = ctx.flow.canEmbark(dest);
      const freed = dest !== 'ringworks' && isFreed(progress, dest as RegionId);
      const tag = freed
        ? line('shell.stub.map.freed')
        : open
          ? `${stagesCleared(progress, dest)}/3`
          : line('shell.stub.map.locked');
      const b = button(
        ctx,
        `${line(`shell.place.${dest}`)} · ${tag}`,
        () => ctx.flow.embark(dest),
        {
          disabled: !open,
        },
      );
      b.dataset.action = `embark-${dest}`;
      return b;
    });
    return {
      title: line('shell.stub.map'),
      body: [h('div', { class: 'hw-map-list' }, ...places)],
      menu: [act(ctx, 'close-map', line('shell.stub.map.back'), () => ctx.flow.closeMap())],
    };
  });

export const createExpeditionStub = (_ctx: GameCtx, params: SceneParams['expedition']): GameScene =>
  new StubScene('expedition', (ctx) => ({
    title: line('shell.stub.expedition', {
      place: line(`shell.place.${params.destination}`),
      stage: params.stage,
    }),
    body: [],
    menu: [
      act(
        ctx,
        'clear-stage',
        line('shell.stub.expedition.clear'),
        () => ctx.flow.stageCleared(),
        true,
      ),
      act(ctx, 'fall', line('shell.stub.expedition.fall'), () => ctx.flow.fall()),
    ],
  }));

export const createBefriendStub = (_ctx: GameCtx, params: SceneParams['befriend']): GameScene =>
  new StubScene('befriend', (ctx) => ({
    title: line('shell.stub.befriend', { keeper: line(`shell.keeper.${params.keeper}`) }),
    body: [chip(line(`shell.place.${params.region}`), 'sage')],
    menu: [
      act(
        ctx,
        'finish-befriend',
        line('shell.stub.befriend.finish'),
        () => ctx.flow.finishBefriend(),
        true,
      ),
    ],
  }));

/** Homecoming sits over the hearth: a panel that reports who came home. */
export const createHomecomingStub = (
  _ctx: GameCtx,
  params: SceneParams['homecoming'],
): GameScene => {
  let handle: PanelHandle | null = null;
  let left = false;
  return {
    name: 'homecoming',
    transparent: true,
    enter(ctx) {
      const done = act(
        ctx,
        'close-homecoming',
        line('shell.stub.homecoming.close'),
        () => handle?.close(),
        true,
      );
      handle = openPanel(ctx, {
        title: line('shell.stub.homecoming', { keeper: line(`shell.keeper.${params.keeper}`) }),
        content: h(
          'div',
          null,
          h(
            'p',
            null,
            line('shell.stub.homecoming.body', { place: line(`shell.place.${params.region}`) }),
          ),
          h('div', { class: 'hw-row', 'data-end': '' }, done),
        ),
        className: 'hw-homecoming-panel',
        onClose: () => {
          if (!left) ctx.flow.closeHomecoming();
        },
      });
    },
    exit() {
      left = true;
      if (handle?.open) handle.close();
    },
  };
};

export const createEndingStub = (): GameScene =>
  new StubScene('ending', (ctx) => ({
    title: line('shell.stub.ending'),
    body: [],
    menu: [
      act(
        ctx,
        'ending-mend',
        line('shell.stub.ending.mend'),
        () => ctx.flow.chooseEnding('mend'),
        true,
      ),
      act(ctx, 'ending-keep', line('shell.stub.ending.keep'), () => ctx.flow.chooseEnding('keep')),
    ],
  }));
