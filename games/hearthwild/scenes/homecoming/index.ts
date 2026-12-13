/**
 * "When you come home": the report of what the hearth did while the traveller was away, in
 * words, over the hearth itself (the scene is transparent). It is shown after every road:
 * a keeper home, a region half done, an early walk home, or a fall.
 *
 * Every line comes from `flow.homecoming()`, which is what the hearth rules actually did.
 */

import { h, type PanelHandle } from '@thunderclap-engine/engine/ui';
import { line } from '../../content/lines';
import { hearthLine } from '../../content/lines/hearth';
import { isJourneyLine, journeyLine } from '../../content/lines/journey';
import { blessingBlurb, keeperJoins } from '../../content/lines/ui';
import type { GameCtx, GameScene } from '../../game/ctx';
import type { HomecomingResult, SceneParams } from '../../game/flow';
import { ensureSceneCss } from '../../game/scene-css';
import { button, chip, openPanel } from '../../ui/kit';

const CSS = /* css */ `
.tc-overlay .hw-homecoming-panel { width: calc(980px + var(--hw-grow) * 700px); }
.tc-overlay .hw-home { display: flex; flex-direction: column; gap: 16px; font-size: 27px; line-height: 1.36; }
.tc-overlay .hw-home p { margin: 0; }
.tc-overlay .hw-home-head { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.tc-overlay .hw-home-head p { font-family: var(--tc-font-display); font-style: italic; font-size: 36px; line-height: 1.18; }
.tc-overlay .hw-home-head .hw-chip { flex: none; font-size: 22px; }
.tc-overlay .hw-home h3 {
  margin: 0 0 8px; font-family: var(--tc-font-body); font-style: normal; font-weight: 600;
  font-size: 21px; letter-spacing: 1.5px; text-transform: uppercase; color: rgba(42, 33, 48, 0.66);
}
.tc-overlay .hw-home section { border-top: 3px dashed rgba(185, 151, 102, 0.85); padding-top: 14px; }
.tc-overlay .hw-home ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 7px; }
.tc-overlay .hw-home li { display: flex; gap: 14px; align-items: baseline; }
.tc-overlay .hw-home li::before {
  content: ''; flex: none; width: 15px; height: 15px; border-radius: 50%;
  border: 3px solid var(--hw-ink); background: transparent; transform: translateY(1px);
}
.tc-overlay .hw-home li[data-tone="good"]::before { background: var(--hw-lantern); }
.tc-overlay .hw-home li[data-tone="care"]::before { background: var(--hw-ink); border-radius: 3px; transform: translateY(1px) rotate(45deg); }
.tc-overlay .hw-home li[data-tone="care"] { font-weight: 600; }
.tc-overlay .hw-home-new { display: flex; gap: 18px; align-items: center; }
.tc-overlay .hw-home-new canvas { width: 112px; height: 112px; flex: none; }
.tc-overlay .hw-home-new small { display: block; font-size: 24px; color: rgba(42, 33, 48, 0.78); margin-top: 4px; }
.tc-overlay .hw-home-next {
  background: rgba(242, 181, 74, 0.3); border: 3px solid var(--hw-ink);
  border-radius: 16px 20px 14px 22px; padding: 14px 20px;
}
.tc-overlay .hw-home-next h3 { color: var(--hw-ink); }
.tc-overlay .hw-home-next p { font-weight: 600; }
`;

/** How many lines of the night's report fit on the page at the normal text size. */
const REPORT_ROOM = 6;

const count = (stock: Record<string, number | undefined>): number =>
  Object.values(stock).reduce<number>((n, v) => n + (v ?? 0), 0);

function headline(r: HomecomingResult): string {
  const place = r.destination;
  if (r.kind === 'keeper' && r.keeper)
    return journeyLine('journey.home.keeper', { keeper: r.keeper, place });
  if (r.kind === 'fell') return journeyLine('journey.home.fell', { place });
  if (r.kind === 'retreat') return journeyLine('journey.home.retreat', { place });
  return journeyLine('journey.home.home', { place });
}

function brought(r: HomecomingResult): string {
  const goods = count(r.brought.loot) > 0;
  const light = r.brought.light > 0;
  const params = { ...r.brought.loot, light: r.brought.light };
  if (goods && light) return journeyLine('journey.home.brought.both', params);
  if (goods) return journeyLine('journey.home.brought.goods', params);
  if (light) return journeyLine('journey.home.brought.light', params);
  return journeyLine('journey.home.brought.nothing');
}

function content(ctx: GameCtx, r: HomecomingResult, done: HTMLElement): HTMLElement {
  const rank = chip(journeyLine('journey.home.rank', { rank: r.rank }), 'lantern');
  rank.dataset.role = 'rank';
  const root = h(
    'div',
    { class: 'hw-home', 'data-kind': r.kind },
    h('div', { class: 'hw-home-head' }, h('p', { 'data-role': 'headline' }, headline(r)), rank),
    h('p', { 'data-role': 'brought' }, brought(r)),
  );
  if (count(r.left) > 0) {
    root.append(h('p', { 'data-role': 'left' }, journeyLine('journey.home.left', { ...r.left })));
  }

  if (r.keeper && r.blessing) {
    const who = h('div', { class: 'hw-home-new' });
    try {
      const src = ctx.art?.icon(`keeper:${r.keeper}`, 224);
      if (src) {
        const copy = document.createElement('canvas');
        copy.width = src.width;
        copy.height = src.height;
        copy.getContext('2d')?.drawImage(src, 0, 0);
        copy.setAttribute('aria-hidden', 'true');
        who.append(copy);
      }
    } catch {
      // The picture is a nicety; the words carry the news.
    }
    who.append(
      h(
        'p',
        null,
        line(keeperJoins(r.keeper)),
        h(
          'small',
          null,
          journeyLine('journey.home.blessing', {
            blessing: r.blessing,
            blurb: line(blessingBlurb(r.blessing)),
          }),
          r.slotOpened ? ` ${journeyLine('journey.home.slot')}` : '',
        ),
      ),
    );
    root.append(
      h(
        'section',
        { 'data-role': 'new-keeper' },
        h('h3', null, journeyLine('journey.home.newKeeper')),
        who,
      ),
    );
  }

  if (r.lines.length > 0) {
    // A long night's report stays on one page: the first lines in full, the rest counted, so
    // the way back to the hearth is never below the fold.
    const room = ctx.settings.textScale > 1.2 ? 3 : REPORT_ROOM;
    const shown = r.lines.length > room ? r.lines.slice(0, room - 1) : r.lines;
    const list = h('ul', { 'data-role': 'report' });
    for (const l of shown) {
      const item = h('li', null, hearthLine(l.id, l.params));
      item.dataset.tone = l.tone;
      item.dataset.line = l.id;
      list.append(item);
    }
    if (shown.length < r.lines.length) {
      const more = h(
        'li',
        { 'data-role': 'more' },
        journeyLine('journey.home.more', { n: r.lines.length - shown.length }),
      );
      list.append(more);
    }
    root.append(h('section', null, h('h3', null, journeyLine('journey.home.while')), list));
  }

  const next = isJourneyLine(r.next.id) ? journeyLine(r.next.id, r.next.params) : '';
  if (next) {
    root.append(
      h(
        'div',
        { class: 'hw-home-next', 'data-role': 'next', 'data-next': r.next.id },
        h('h3', null, journeyLine('journey.home.nextTitle')),
        h('p', null, next),
      ),
    );
  }
  root.append(h('div', { class: 'hw-row', 'data-end': '' }, done));
  return root;
}

export const createScene = (_ctx: GameCtx, _params: SceneParams['homecoming']): GameScene => {
  let handle: PanelHandle | null = null;
  let left = false;
  return {
    name: 'homecoming',
    transparent: true,
    enter(ctx) {
      ensureSceneCss('homecoming', CSS);
      const result = ctx.flow.homecoming();
      if (!result) {
        // Nothing to report (a stale route): hand straight back.
        left = true;
        ctx.flow.closeHomecoming();
        return;
      }
      const done = button(ctx, line('ui.homecoming.close'), () => handle?.close(), {
        variant: 'primary',
      });
      done.dataset.action = 'close-homecoming';
      handle = openPanel(ctx, {
        title: line('ui.homecoming.title'),
        content: content(ctx, result, done),
        className: 'hw-homecoming-panel',
        initialFocus: done,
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
