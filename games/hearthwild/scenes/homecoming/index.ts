/**
 * "When you come home": the report of what the hearth did while the traveller was away, in
 * words, over the hearth itself (the scene is transparent). It is shown after every road:
 * a keeper home, a region half done, an early walk home, or a fall.
 *
 * Every line comes from `flow.homecoming()`, which is what the hearth rules actually did.
 */

import { h, type PanelHandle } from '@thunderclap-engine/engine/ui';
import { WARMTH } from '../../content/hearth';
import { line } from '../../content/lines';
import { hearthLine } from '../../content/lines/hearth';
import { isJourneyLine, journeyLine } from '../../content/lines/journey';
import { blessingBlurb, keeperJoins } from '../../content/lines/ui';
import type { GameCtx, GameScene } from '../../game/ctx';
import type { HomecomingResult, SceneParams } from '../../game/flow';
import { ensureSceneCss } from '../../game/scene-css';
import { warmthProgress } from '../../rules/hearth';
import { isCleared, isFreed, stageCheckpoint, stageCount } from '../../rules/progress';
import { KEEPER_OF_REGION } from '../../rules/types';
import { button, chip, openPanel } from '../../ui/kit';

const CSS = /* css */ `
.tc-overlay .hw-homecoming-panel { width: calc(980px + var(--hw-grow) * 700px); }
.tc-overlay .hw-home { display: flex; flex-direction: column; gap: calc(16px - var(--hw-grow) * 14px); font-size: 27px; line-height: 1.36; }
.tc-overlay .hw-home p { margin: 0; }
.tc-overlay .hw-home-head { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.tc-overlay .hw-home-head p { font-family: var(--tc-font-display); font-style: italic; font-size: 36px; line-height: 1.18; }
.tc-overlay .hw-home-head .hw-chip { flex: none; font-size: 22px; }
.tc-overlay .hw-home h3 {
  margin: 0 0 8px; font-family: var(--tc-font-body); font-style: normal; font-weight: 600;
  font-size: 21px; letter-spacing: 1.5px; text-transform: uppercase; color: rgba(42, 33, 48, 0.66);
}
.tc-overlay .hw-home section { border-top: 3px dashed rgba(185, 151, 102, 0.85); padding-top: calc(14px - var(--hw-grow) * 10px); }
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
.tc-overlay .hw-home-note { font-size: 24px; color: rgba(42, 33, 48, 0.78); }
.tc-overlay .hw-home-new small { display: block; font-size: 24px; color: rgba(42, 33, 48, 0.78); margin-top: 4px; }
.tc-overlay .hw-home-next {
  background: rgba(242, 181, 74, 0.3); border: 3px solid var(--hw-ink);
  border-radius: 16px 20px 14px 22px; padding: 14px 20px;
}
.tc-overlay .hw-home-next h3 { color: var(--hw-ink); }
.tc-overlay .hw-home-next p { font-weight: 600; }
/*
 * A small screen (a phone on its side): text stops shrinking at its smallest readable size, so
 * the report is given the width of the screen, and when it is still taller than the screen it
 * scrolls with its one button kept in view at the foot.
 */
@media (max-height: 560px), (max-width: 1000px) {
  .tc-overlay .hw-homecoming-panel { width: 1460px; }
  .tc-overlay .hw-home { gap: 10px; }
  .tc-overlay .hw-home > .hw-row[data-end] {
    position: sticky; bottom: -1px; z-index: 1; margin: 0 -8px -8px; padding: 10px 8px 8px;
    background: linear-gradient(180deg, rgba(222, 204, 163, 0) 0, #decca3 12px);
  }
}
`;

/** How many lines of the night's report fit on the page at the normal text size. */
const REPORT_ROOM = 5;

const count = (stock: Record<string, number | undefined>): number =>
  Object.values(stock).reduce<number>((n, v) => n + (v ?? 0), 0);

/** Home from the Ringworks with the last page chosen: the story is finished, the play is not. */
const storyEnded = (ctx: GameCtx, r: HomecomingResult): boolean =>
  r.kind === 'home' && r.destination === 'ringworks' && ctx.save.get().progress.ending !== null;

function headline(ctx: GameCtx, r: HomecomingResult): string {
  const place = r.destination;
  if (storyEnded(ctx, r)) return journeyLine('journey.home.ended');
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

/** The panel's title says what happened: a fall is not "coming home". */
const title = (r: HomecomingResult): string =>
  r.kind === 'fell' ? journeyLine('journey.home.title.fell') : line('ui.homecoming.title');

/**
 * The day the traveller left and the day it is now, in the hearth's own numbers. The hearth
 * rules ran exactly `r.days` whole days (`simulateAway`), so the day left is today less that.
 */
function days(ctx: GameCtx, r: HomecomingResult): string {
  const to = ctx.flow.hearth().day;
  return journeyLine(r.kind === 'fell' ? 'journey.home.days.fell' : 'journey.home.days', {
    from: Math.max(1, to - r.days),
    to,
  });
}

/**
 * How warm the hearth is now, and what on this road warmed it: the Light carried in and a new
 * keeper, in the numbers the hearth rules use (`WARMTH`). The chip beside the headline shows the
 * level; this says what moves it.
 */
function warmthLine(ctx: GameCtx, r: HomecomingResult): string {
  const { warmth, next } = warmthProgress(ctx.flow.hearth());
  const now =
    next === null
      ? journeyLine('journey.home.warmth.top', { have: warmth })
      : journeyLine('journey.home.warmth', { have: warmth, need: next, next: r.rank + 1 });
  const light = r.brought.light * WARMTH.perLight;
  const params = { light, keeper: r.keeper ?? '', n: WARMTH.perKeeper };
  const why =
    light > 0 && r.keeper
      ? journeyLine('journey.home.warmth.both', params)
      : light > 0
        ? journeyLine('journey.home.warmth.light', params)
        : r.keeper
          ? journeyLine('journey.home.warmth.keeper', params)
          : journeyLine('journey.home.warmth.how');
  return `${now} ${why}`;
}

/** After a fall or an early walk home: where the road picks up, as `flow.embark` will have it. */
function resume(ctx: GameCtx, r: HomecomingResult): string {
  if (r.kind !== 'fell' && r.kind !== 'retreat') return '';
  const p = ctx.save.get().progress;
  const dest = r.destination;
  if (dest !== 'ringworks') {
    // A freed region is walked again from its start whenever the traveller likes: nothing lost.
    if (isFreed(p, dest)) return '';
    if (isCleared(p, dest))
      return journeyLine('journey.home.resume.keeper', { keeper: KEEPER_OF_REGION[dest] });
  } else if (isCleared(p, dest)) return '';
  return journeyLine('journey.home.resume', {
    stage: stageCheckpoint(p, dest),
    total: stageCount(dest),
  });
}

/**
 * The one thing to do next, as `game/run.ts` worked it out when the traveller came home (a nest
 * before a blessing, as the hearth's own guide has it). One case is only known here: the road.
 */
function nextStep(ctx: GameCtx, r: HomecomingResult): { id: string; text: string } {
  // A walk home (or a fall) from the meadow: the Warden stays broken and the keeper waits
  // there. "The road leads to…" would not say why; name the keeper and the way back to it.
  const dest = r.destination;
  if (
    (r.kind === 'retreat' || r.kind === 'fell') &&
    r.next.id === 'journey.next.road' &&
    dest !== 'ringworks'
  ) {
    const p = ctx.save.get().progress;
    if (isCleared(p, dest) && !isFreed(p, dest)) {
      const id = 'journey.next.keeperWaits';
      return { id, text: journeyLine(id, { keeper: KEEPER_OF_REGION[dest], place: dest }) };
    }
  }
  if (r.next.id === 'fix.planShort') {
    return { id: r.next.id, text: hearthLine('fix.planShort', r.next.params) };
  }
  return {
    id: r.next.id,
    text: isJourneyLine(r.next.id) ? journeyLine(r.next.id, r.next.params) : '',
  };
}

function content(ctx: GameCtx, r: HomecomingResult, done: HTMLElement): HTMLElement {
  const hearth = ctx.flow.hearth();
  // The words a new player has not met are said once, on the homecoming that brings them.
  const early = hearth.keepers.length <= 1;
  const rank = chip(journeyLine('journey.home.rank', { rank: r.rank }), 'lantern');
  rank.dataset.role = 'rank';
  const root = h(
    'div',
    { class: 'hw-home', 'data-kind': r.kind },
    h(
      'div',
      { class: 'hw-home-head' },
      h('p', { 'data-role': 'headline' }, headline(ctx, r)),
      rank,
    ),
    h(
      'p',
      null,
      h('span', { 'data-role': 'days' }, days(ctx, r)),
      ' ',
      h(
        'span',
        { 'data-role': 'brought' },
        brought(r),
        early && r.brought.light > 0 ? ` ${journeyLine('journey.home.lightGloss')}` : '',
      ),
    ),
  );
  // "What to do next" comes straight after the headline and the days, in the page itself
  // (D-044): a screen reader and a small screen both meet it before the night's report.
  const next = nextStep(ctx, r);
  if (next.text) {
    root.append(
      h(
        'div',
        { class: 'hw-home-next', 'data-role': 'next', 'data-next': next.id },
        h('h3', null, journeyLine('journey.home.nextTitle')),
        h('p', null, next.text),
      ),
    );
  }
  // The book is finished and the hearth is not: say that play goes on, and how to choose again.
  if (storyEnded(ctx, r)) {
    root.append(h('p', { 'data-role': 'after' }, journeyLine('journey.home.after')));
  }
  const again = resume(ctx, r);
  if (again) root.append(h('p', { 'data-role': 'resume' }, again));
  if (count(r.left) > 0) {
    root.append(h('p', { 'data-role': 'left' }, journeyLine('journey.home.left', { ...r.left })));
  }
  root.append(h('p', { class: 'hw-home-note', 'data-role': 'warmth' }, warmthLine(ctx, r)));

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
    const section = h(
      'section',
      { 'data-role': 'new-keeper' },
      h('h3', null, journeyLine('journey.home.newKeeper')),
      who,
    );
    if (early) {
      section.append(
        h(
          'p',
          { class: 'hw-home-note', 'data-role': 'gloss' },
          journeyLine('journey.home.firstKeeper'),
        ),
      );
    }
    root.append(section);
  }

  // The report was written before the new keeper walked in: "no keeper lives here yet" was true
  // of the days away, and is false of the hearth the traveller is looking at.
  const lines = r.keeper ? r.lines.filter((l) => l.id !== 'home.nobody') : r.lines;
  if (lines.length > 0) {
    // A long night's report stays on one page: the first lines in full, the rest counted, so
    // the way back to the hearth is never below the fold.
    const room = ctx.settings.textScale > 1.2 ? 3 : REPORT_ROOM;
    const shown = lines.length > room ? lines.slice(0, room - 1) : lines;
    const list = h('ul', { 'data-role': 'report' });
    for (const l of shown) {
      const item = h('li', null, hearthLine(l.id, l.params));
      item.dataset.tone = l.tone;
      item.dataset.line = l.id;
      list.append(item);
    }
    if (shown.length < lines.length) {
      const more = h(
        'li',
        { 'data-role': 'more' },
        journeyLine('journey.home.more', { n: lines.length - shown.length }),
      );
      list.append(more);
    }
    root.append(h('section', null, h('h3', null, journeyLine('journey.home.while')), list));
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
        title: title(result),
        content: content(ctx, result, done),
        className: 'hw-homecoming-panel',
        initialFocus: done,
        // It opens under hands that were fighting a moment ago: see `PanelSpec.afterFight`.
        afterFight: true,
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
