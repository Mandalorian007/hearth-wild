/**
 * The moment room (`?scene=moment`, DEV only): a button for every kind of "you got something"
 * moment at every size, a switch for whether the world stands still behind it, and a button
 * that queues three. The shell routes it; this file only exports the scene factory.
 *
 * The status line is for scripted checks: `data-resolved` counts moments let go, `data-ticks`
 * counts frames this scene ran as a play scene does (not under a modal), and `data-presses`
 * counts Strike and confirm presses that reached the scene.
 */
import type { Frame } from '@thunderclap-engine/engine/render';
import { h } from '@thunderclap-engine/engine/ui';
import type { GameCtx, GameScene } from '../../game/ctx';
import { ensureSceneCss } from '../../game/scene-css';
import { button, mountScreen, type Screen } from '../../ui/kit';
import {
  clearMoments,
  MOMENT_KINDS,
  type MomentKind,
  type MomentOptions,
  type MomentSize,
  showMoment,
} from '../../ui/moment';

const SIZES: readonly MomentSize[] = ['small', 'medium', 'large'];

/** A gear picture drawn by the caller: an ash staff with a lantern-gold cap. */
function paintStaff(g: CanvasRenderingContext2D, size: number): void {
  const u = size / 100;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#2a2130';
  g.lineWidth = 11 * u;
  g.beginPath();
  g.moveTo(26 * u, 84 * u);
  g.lineTo(70 * u, 24 * u);
  g.stroke();
  g.strokeStyle = '#b99766';
  g.lineWidth = 6 * u;
  g.stroke();
  g.fillStyle = '#f2b54a';
  g.strokeStyle = '#2a2130';
  g.lineWidth = 2.5 * u;
  g.beginPath();
  g.arc(72 * u, 21 * u, 10 * u, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = '#ffd983';
  g.beginPath();
  g.arc(69 * u, 18 * u, 4 * u, 0, Math.PI * 2);
  g.fill();
}

/** What each kind shows here: the words a real caller would pass. */
const SAMPLES: Record<MomentKind, Omit<MomentOptions, 'size' | 'pause'>> = {
  gear: {
    kind: 'gear',
    title: 'Ash staff',
    picture: paintStaff,
    changes: [{ text: 'Strike hits for {n}', from: 10, to: 14 }],
  },
  blessing: {
    kind: 'blessing',
    title: 'Gale step',
    picture: 'blessing:galeStep',
    changes: [
      'Dash through a blow and take no harm',
      { text: 'Ready again in {n} seconds', to: 6 },
    ],
  },
  keeper: {
    kind: 'keeper',
    title: 'Twigjack',
    picture: 'keeper:twigjack',
    changes: ['Cuts wood at the sawmill', { text: 'Keepers at the hearth: {n}', from: 1, to: 2 }],
  },
  building: {
    kind: 'building',
    title: 'Sawmill',
    picture: 'building:sawmill',
    changes: ['Logs become planks here'],
  },
  hearth: {
    kind: 'hearth',
    title: 'Hearth level 2',
    picture: 'sprite:hearth',
    changes: [
      { text: 'The warm circle is {n} steps wide', from: 640, to: 820 },
      { text: 'Room for {n} keepers', from: 2, to: 3 },
      'New plans: forge, still',
    ],
  },
  warden: {
    kind: 'warden',
    title: 'Warden Gale',
    picture: 'sprite:warden.wind/broken',
    changes: [
      'The High Draught is warm again',
      { text: 'Wardens freed: {n} of 6', from: 0, to: 1 },
    ],
  },
};

const CSS = `
.tc-overlay .hw-moment-room { padding: 40px 60px; box-sizing: border-box; overflow: hidden; }
.tc-overlay .hw-moment-room h2 { margin: 0 0 6px; font-family: var(--tc-font-display); font-style: italic; font-weight: 500; font-size: 54px; }
.tc-overlay .hw-moment-room p { margin: 0 0 18px; font-size: 24px; }
.tc-overlay .hw-moment-room table { border-collapse: collapse; }
.tc-overlay .hw-moment-room th { text-align: left; font-size: 24px; padding: 4px 24px 4px 0; }
.tc-overlay .hw-moment-room td { padding: 5px 14px 5px 0; }
.tc-overlay .hw-moment-room .tc-button { padding: 4px 20px; font-size: 22px; }
.tc-overlay .hw-moment-room label { display: inline-flex; align-items: center; gap: 12px; font-size: 24px; margin-right: 30px; }
.tc-overlay .hw-moment-room [data-role="status"] { margin-top: 14px; font-size: 22px; }
`;

export function createMomentScene(): GameScene {
  let ctx: GameCtx;
  let screen: Screen | null = null;
  let status: HTMLElement | null = null;
  let resolved = 0;
  let ticks = 0;
  let presses = 0;
  let runs = false;

  const show = (kind: MomentKind, size: MomentSize): void => {
    void showMoment(ctx, { ...SAMPLES[kind], size, pause: !runs }).then(() => {
      resolved++;
      if (status) status.dataset.resolved = String(resolved);
    });
  };

  return {
    name: 'moment',
    enter(c) {
      ctx = c;
      ensureSceneCss('moment-room', CSS, ctx.ui.root.ownerDocument);
      screen = mountScreen(ctx, 'moment-room', { backdrop: true });
      const run = h('input', { type: 'checkbox', 'data-opt': 'run' });
      run.addEventListener('change', () => {
        runs = run.checked;
      });
      const rows = MOMENT_KINDS.map((kind) =>
        h(
          'tr',
          null,
          h('th', null, kind),
          ...SIZES.map((size) =>
            h(
              'td',
              null,
              button(ctx, size, () => show(kind, size), { id: `moment-${kind}-${size}` }),
            ),
          ),
        ),
      );
      status = h('p', {
        'data-role': 'status',
        'data-resolved': '0',
        'data-ticks': '0',
        'data-presses': '0',
      });
      screen.element.append(
        h('h2', null, 'The moment room'),
        h('p', null, 'Every kind of "you got something", at every size.'),
        h('table', null, ...rows),
        h(
          'p',
          { style: 'margin-top: 14px' },
          h('label', null, run, 'The world runs behind it'),
          button(
            ctx,
            'Three in a row',
            () => {
              show('building', 'small');
              show('gear', 'medium');
              show('blessing', 'large');
            },
            { id: 'moment-three' },
          ),
          button(ctx, 'Clear', () => clearMoments(ctx), { id: 'moment-clear' }),
        ),
        status,
      );
    },
    exit() {
      clearMoments(ctx);
      screen?.dispose();
      screen = null;
      status = null;
    },
    update() {
      // As a play scene does: nothing moves under a modal.
      if (!status || ctx.ui.stack.hasModal) return;
      ticks++;
      if (ticks % 10 === 0) status.dataset.ticks = String(ticks);
      if (ctx.input.pressed('strike') || ctx.input.pressed('confirm')) {
        presses++;
        status.dataset.presses = String(presses);
      }
    },
    render(frame: Frame) {
      frame.clear(0.165, 0.141, 0.2);
    },
  };
}
