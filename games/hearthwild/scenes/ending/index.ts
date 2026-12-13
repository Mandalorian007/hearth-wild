/**
 * The last page and everything after it (D-008, ending-r8). One scene, five phases
 * (`data-phase` on the screen root):
 *
 * - `choice`: the one choice in the book. The ember is in the traveller's hand; the page says
 *   plainly what each answer does, and that the page can be turned back afterwards. Nothing is
 *   chosen by accident: no answer starts focused, so a held confirm from the page before cannot
 *   choose. Arrows or the pad move onto an answer; confirm or a click chooses it.
 * - `words`: the pages of the answer that was chosen.
 * - `home` (warm ending only): this player's own hearth at first light, painted from the save,
 *   while the light rolls out over the valley and the ending's music cue plays.
 * - `numbers`: this player's story in numbers.
 * - `thanks`: the book closes. "The end", a thank-you from the makers, and what can be done
 *   now: keep tending the hearth, begin a new story, or follow one link to the Discord.
 *
 * The answer is written to the save when the book is put down ("Keep tending the hearth"), not
 * before: until then the page can be turned back with nothing changed.
 *
 * Every phase after the choice follows the after-fight rule: nothing is read for its first
 * second (`SETTLE_MS`), and it closes only by its own buttons. The flourish is CSS: this scene
 * does no work per frame beyond reading the menu keys.
 */

import type { Frame } from '@thunderclap-engine/engine/render';
import { type ExternalLink, externalLink, h, menuNav } from '@thunderclap-engine/engine/ui';
import { renderFinale } from '../../art/finale';
import { ENDING_CUE_SECONDS, playEndingCue } from '../../audio/ending-cue';
import {
  discordHref,
  ENDING_PATH,
  ENDING_WORDS,
  type EndingPhase,
  finaleCast,
  hoursMinutes,
  linkHost,
  type StoryNumber,
  storyNumbers,
} from '../../content/ending';
import { line } from '../../content/lines';
import { journeyLine } from '../../content/lines/journey';
import type { GameCtx, GameScene } from '../../game/ctx';
import { ensureSceneCss } from '../../game/scene-css';
import { TOP_RANK } from '../../rules/hearth/selectors';
import type { EndingChoice } from '../../rules/progress';
import { KEEPERS } from '../../rules/types';
import { button, confirmPanel, keyGlyph, mountScreen, type Screen } from '../../ui/kit';
import { createPressGuard, type PressGuard, SETTLE_MS } from '../../ui/press-guard';
import { storyPlate } from '../story/plates';
import { ENDING_CSS } from './styles';

const NAV = { up: 'menuUp', down: 'menuDown', confirm: 'confirm' } as const;
/** How many embers rise over the last picture (CSS moves them; none are made after this). */
const EMBERS = 16;
/** The quiet before the cue's first bell, seconds: the old music fades under it. */
const CUE_LEAD = 0.5;

class EndingScene implements GameScene {
  readonly name = 'ending';
  private ctx!: GameCtx;
  private screen: Screen | null = null;
  private phase: EndingPhase = 'choice';
  private choice: EndingChoice | null = null;
  /** Which page of the answer's words is open. */
  private page = 0;
  /** The phase's own element, inert while it settles. */
  private stage: HTMLElement | null = null;
  private primary: HTMLElement | null = null;
  private guard: PressGuard | null = null;
  /** When the phase starts reading input (`performance.now()` clock); 0 once it does. */
  private settleUntil = 0;
  /** When the cue has rung out and the warm mood takes over; 0 when there is nothing to hand on. */
  private cueUntil = 0;
  private stopCue: ((fade?: number) => void) | null = null;
  private link: ExternalLink | null = null;
  private done = false;

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    const g = this.live();
    if (g && !g.keyDown(e.code, e.repeat, performance.now())) e.preventDefault();
  };
  private readonly onKeyUp = (e: KeyboardEvent): void => {
    const g = this.live();
    if (g && !g.keyUp(e.code)) e.preventDefault();
  };
  private readonly onPointerDown = (e: PointerEvent): void => {
    this.live()?.pointerDown(e.pointerId, performance.now());
  };
  private readonly onClick = (e: MouseEvent): void => {
    const g = this.live();
    if (!g || g.click(e.detail > 0, performance.now())) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };

  enter(ctx: GameCtx): void {
    this.ctx = ctx;
    ensureSceneCss('ending', ENDING_CSS);
    this.screen = mountScreen(ctx, 'ending', { backdrop: true });
    this.done = false;
    document.addEventListener('keydown', this.onKeyDown, true);
    document.addEventListener('keyup', this.onKeyUp, true);
    document.addEventListener('pointerdown', this.onPointerDown, true);
    document.addEventListener('click', this.onClick, true);
    this.show('choice');
  }

  exit(): void {
    document.removeEventListener('keydown', this.onKeyDown, true);
    document.removeEventListener('keyup', this.onKeyUp, true);
    document.removeEventListener('pointerdown', this.onPointerDown, true);
    document.removeEventListener('click', this.onClick, true);
    this.stopCue?.(0.6);
    this.stopCue = null;
    this.cueUntil = 0;
    this.link?.hideFallback();
    this.link = null;
    this.screen?.dispose();
    this.screen = null;
    this.stage = null;
    this.primary = null;
    this.guard = null;
  }

  /** The press guard, while this scene is the one being pressed (no panel over it). */
  private live(): PressGuard | null {
    return this.screen && !this.ctx.ui.stack.hasModal ? this.guard : null;
  }

  // ── phases ─────────────────────────────────────────────────────────────────────────────

  private show(phase: EndingPhase): void {
    const { ctx, screen } = this;
    if (!screen) return;
    this.phase = phase;
    this.link?.hideFallback();
    this.link = null;
    this.primary = null;
    const root = screen.element;
    root.dataset.phase = phase;
    if (this.choice) root.dataset.choice = this.choice;
    else delete root.dataset.choice;

    let stage: HTMLElement;
    if (phase === 'choice') stage = this.choicePage();
    else if (phase === 'words') stage = this.wordsPage();
    else if (phase === 'home') stage = this.homePicture();
    else if (phase === 'numbers') stage = this.numbersPage();
    else stage = this.thanksCover();
    this.stage = stage;

    if (phase === 'choice') {
      // The choice is not guarded: nothing on it starts focused, so nothing is chosen by a
      // press that was already on its way.
      this.guard = null;
      this.settleUntil = 0;
      delete root.dataset.settling;
      ctx.music('title');
    } else {
      const now = performance.now();
      this.guard = createPressGuard({ openedAt: now, settleMs: SETTLE_MS, keys: 'page' });
      this.settleUntil = now + SETTLE_MS;
      stage.inert = true;
      root.dataset.settling = '';
    }
    root.replaceChildren(stage);
    if (phase !== 'choice') (document.activeElement as HTMLElement | null)?.blur?.();
  }

  /** The next phase on the chosen answer's path. */
  private advance(): void {
    const { choice } = this;
    if (!choice) return;
    if (this.phase === 'words' && this.page + 1 < ENDING_WORDS[choice].length) {
      this.page++;
      this.show('words');
      return;
    }
    const path = ENDING_PATH[choice];
    const next = path[path.indexOf(this.phase) + 1];
    if (next) this.show(next);
  }

  private choose(id: EndingChoice): void {
    this.choice = id;
    this.page = 0;
    if (id === 'keep') this.ctx.music('endingCold');
    this.show('words');
  }

  /** Back to the choice with nothing written: the cold page's own way out. */
  private turnBack(): void {
    this.choice = null;
    this.page = 0;
    this.show('choice');
  }

  /** Put the book down: write the answer and go home. */
  private finish(): void {
    const { ctx, choice } = this;
    if (!choice || this.done) return;
    this.done = true;
    const { flow } = ctx;
    // The flow plays the answer's chapter and the credits as story pages; this scene has
    // already shown both, so they are marked read and passed (request: `flow.finishEnding`).
    flow.chooseEnding(choice);
    for (let i = 0; i < 2 && flow.state === 'story'; i++) flow.storyDone();
  }

  private turnButton(label: string): HTMLElement {
    const turn = button(this.ctx, label, () => this.advance(), { variant: 'primary' });
    turn.dataset.action = 'ending-next';
    this.primary = turn;
    return h('span', { class: 'hw-turn' }, keyGlyph(this.ctx, 'confirm'), turn);
  }

  // ── the choice ─────────────────────────────────────────────────────────────────────────

  private choicePage(): HTMLElement {
    const { ctx } = this;
    const plate = h('div', { class: 'hw-plate', 'aria-hidden': 'true', 'data-plate': 'lastPage' });
    const art = storyPlate(ctx, 'lastPage');
    if (art) plate.append(art);

    const choice = (id: EndingChoice): HTMLButtonElement => {
      const b = h(
        'button',
        { class: 'hw-choice', type: 'button' },
        h('b', null, line(`story.ending.choice.${id}.label`)),
        h('span', null, line(`story.ending.choice.${id}.blurb`)),
        h('span', { 'data-role': 'then' }, journeyLine(`journey.ending.${id}.then`)),
      ) as HTMLButtonElement;
      b.dataset.action = `ending-${id}`;
      b.dataset.choice = id;
      b.addEventListener('click', () => {
        ctx.sfx('confirm');
        this.choose(id);
      });
      return b;
    };

    const back = button(ctx, journeyLine('journey.ending.back'), () => ctx.flow.leaveEnding(), {
      variant: 'ghost',
    });
    back.dataset.action = 'ending-back';

    return h(
      'article',
      { class: 'hw-page' },
      plate,
      h('p', { class: 'hw-page-kicker' }, line('story.part.last')),
      h(
        'div',
        { class: 'hw-page-body' },
        h('p', null, line('story.ending.choice.a')),
        h('p', null, line('story.ending.choice.b')),
      ),
      h(
        'p',
        { class: 'hw-ending-keys', 'data-role': 'how', 'aria-hidden': 'true' },
        h(
          'span',
          { 'data-for': 'keys' },
          keyGlyph(ctx, 'menuLeft'),
          keyGlyph(ctx, 'menuRight'),
          journeyLine('journey.ending.keys'),
          keyGlyph(ctx, 'confirm'),
          journeyLine('journey.ending.choose'),
        ),
        h('span', { 'data-for': 'touch' }, journeyLine('journey.ending.touch')),
      ),
      h('div', { class: 'hw-choices', role: 'group' }, choice('mend'), choice('keep')),
      h(
        'div',
        { class: 'hw-page-foot' },
        h('p', { class: 'hw-ending-note' }, journeyLine('journey.ending.note')),
        back,
      ),
    );
  }

  // ── the answer's own pages ─────────────────────────────────────────────────────────────

  private wordsPage(): HTMLElement {
    const { ctx } = this;
    const choice = this.choice ?? 'mend';
    const words = ENDING_WORDS[choice][this.page] ?? ENDING_WORDS[choice][0]!;
    const plate = h('div', { class: 'hw-plate', 'aria-hidden': 'true', 'data-plate': words.plate });
    const art = storyPlate(ctx, words.plate);
    if (art) plate.append(art);
    const foot = h('div', { class: 'hw-page-foot' });
    if (choice === 'keep') {
      const back = button(ctx, line('story.ending.cold.turnBack'), () => this.turnBack(), {
        variant: 'ghost',
      });
      back.dataset.action = 'ending-turn-back';
      foot.append(back);
    } else foot.append(h('span', { class: 'hw-page-count' }));
    foot.append(this.turnButton(line('ending.turn')));
    return h(
      'article',
      { class: 'hw-page hw-ending-words', 'data-page': String(this.page), 'aria-live': 'polite' },
      plate,
      h('p', { class: 'hw-page-kicker' }, line('story.part.last')),
      h('h2', null, line(words.title)),
      h('div', { class: 'hw-page-body' }, ...words.body.map((id) => h('p', null, line(id)))),
      foot,
    );
  }

  // ── the last picture ───────────────────────────────────────────────────────────────────

  private homePicture(): HTMLElement {
    const { ctx } = this;
    const progress = ctx.save.get().progress;
    const cast = finaleCast(progress, ctx.flow.hearth());
    const picture = h('div', {
      class: 'hw-finale-picture',
      role: 'img',
      'aria-label': line('ending.home.alt'),
    });
    if (ctx.art) {
      try {
        picture.append(renderFinale(cast));
      } catch {
        // No canvas to paint on: the CSS hearth underneath stands in.
      }
    }
    const embers = h('div', { class: 'hw-finale-embers', 'aria-hidden': 'true' });
    for (let i = 0; i < EMBERS; i++) {
      const e = h('i', null);
      // Fixed, spread-out values: the same picture every time, and no random numbers.
      e.style.setProperty('--x', `${((i * 37) % 100) - 50}`);
      e.style.setProperty('--d', `${5 + ((i * 13) % 7) * 0.6}s`);
      e.style.setProperty('--w', `${-(i * 0.83) % 9}s`);
      embers.append(e);
    }
    const all = cast.keepers.length >= KEEPERS.length;
    this.startCue();
    return h(
      'section',
      {
        class: 'hw-finale',
        'data-keepers': String(cast.keepers.length),
        'data-buildings': String(cast.buildings.length),
        'data-freed': String(cast.freed.length),
      },
      picture,
      h('div', { class: 'hw-finale-dark', 'aria-hidden': 'true' }),
      embers,
      h(
        'div',
        { class: 'hw-finale-caption' },
        h('h2', null, line('ending.home.title')),
        h('p', null, line('ending.home.a')),
        h('p', null, line(all ? 'ending.home.b.all' : 'ending.home.b.some')),
      ),
      h('div', { class: 'hw-finale-foot' }, this.turnButton(line('ending.turn'))),
    );
  }

  /** The ending's own music: the mood fades, the cue rings, then the warm mood carries on. */
  private startCue(): void {
    const { ctx } = this;
    this.stopCue?.(0.2);
    this.stopCue = null;
    if (!ctx.sound) return;
    ctx.sound.music(null, { fade: 0.8 });
    this.stopCue = playEndingCue(ctx.audio, CUE_LEAD);
    this.cueUntil = performance.now() + (CUE_LEAD + ENDING_CUE_SECONDS) * 1000;
  }

  // ── the story in numbers ───────────────────────────────────────────────────────────────

  private numbersPage(): HTMLElement {
    const { ctx } = this;
    const choice = this.choice ?? 'mend';
    const numbers = storyNumbers(ctx.save.get().progress, ctx.flow.hearth(), TOP_RANK);
    const list = h('dl', { class: 'hw-numbers' });
    for (const n of numbers) {
      list.append(
        h(
          'div',
          { 'data-number': n.id, 'data-value': String(n.value) },
          h('dd', null, numberText(n)),
          h('dt', null, line(`ending.numbers.${n.id}`)),
        ),
      );
    }
    return h(
      'article',
      { class: 'hw-page hw-ending-numbers' },
      h('p', { class: 'hw-page-kicker' }, line(`ending.end.${choice}`)),
      h('h2', null, line('ending.numbers.title')),
      h('p', { class: 'hw-page-sub' }, line(`ending.numbers.sub.${choice}`)),
      list,
      h(
        'div',
        { class: 'hw-page-foot' },
        h('span', { class: 'hw-page-count' }),
        this.turnButton(line('ending.numbers.next')),
      ),
    );
  }

  // ── the book closes ────────────────────────────────────────────────────────────────────

  private thanksCover(): HTMLElement {
    const { ctx } = this;
    const choice = this.choice ?? 'mend';

    const tend = button(ctx, line('ending.next.tend'), () => this.finish(), { variant: 'primary' });
    tend.dataset.action = 'ending-tend';
    this.primary = tend;
    const again = button(
      ctx,
      line('ending.next.new'),
      () =>
        confirmPanel(ctx, {
          title: line('shell.newStory.confirmTitle'),
          body: line('shell.newStory.confirmBody'),
          yes: line('shell.newStory.confirmYes'),
          no: line('shell.newStory.confirmNo'),
          onYes: () => ctx.flow.newStory(),
        }),
      {},
    );
    again.dataset.action = 'ending-new';

    const next = h(
      'div',
      { class: 'hw-next', role: 'group', 'aria-label': line('ending.next.title') },
      h('p', { class: 'hw-next-title' }, line('ending.next.title')),
      h('div', { class: 'hw-next-row' }, tend, h('p', null, line('ending.next.tend.sub'))),
      h('div', { class: 'hw-next-row' }, again, h('p', null, line('ending.next.new.sub'))),
    );

    // One link out, and only on the player's own press. No link: no row.
    const href = discordHref();
    const link = href
      ? externalLink({
          url: href,
          content: line('ending.discord'),
          labels: {
            copy: line('ending.discord.copy'),
            copied: line('ending.discord.copied'),
            copiedAnnounce: line('ending.discord.copiedAnnounce'),
            copyBlocked: line('ending.discord.copyBlocked'),
            popupBlocked: line('ending.discord.popupBlocked'),
            close: line('ending.discord.close'),
          },
          action: 'ending-discord',
          className: 'hw-discord',
          linkClass: 'tc-button',
          place: 'above',
          align: 'start',
        })
      : null;
    this.link = link;
    if (href && link) {
      next.append(
        h(
          'div',
          { class: 'hw-next-row', 'data-row': 'discord' },
          link.element,
          h('p', { 'data-role': 'leads' }, line('ending.discord.sub', { host: linkHost(href) })),
        ),
      );
    }
    // Stormwatch's one row ("Link Discord") goes in this named place. Off (the default) it is
    // null: the place stays empty and takes no room.
    const slot = h('div', { class: 'hw-next-row hw-next-slot', 'data-slot': 'stormwatch' });
    const row = ctx.stormwatch?.section();
    if (row) slot.append(row);
    next.append(slot);

    return h(
      'article',
      { class: 'hw-cover' },
      h(
        'div',
        { class: 'hw-cover-words' },
        h('h2', { 'data-role': 'the-end' }, line(`ending.end.${choice}`)),
        h('p', { class: 'hw-cover-thanks', 'data-role': 'thanks' }, line('ending.thanks')),
        h('p', { class: 'hw-cover-makers' }, line('ending.thanks.makers')),
        choice === 'keep' ? h('p', { class: 'hw-cover-note' }, line('ending.keep.note')) : null,
        h(
          'p',
          { class: 'hw-cover-credits' },
          h('span', null, line('story.credits.craft')),
          h('span', null, line('story.credits.engine')),
        ),
      ),
      next,
    );
  }

  // ── frame ──────────────────────────────────────────────────────────────────────────────

  update(): void {
    const { ctx, screen } = this;
    if (!screen) return;
    if (this.cueUntil > 0 && performance.now() >= this.cueUntil) {
      this.cueUntil = 0;
      this.stopCue = null;
      ctx.music('endingWarm');
    }
    if (this.settleUntil > 0) {
      if (performance.now() < this.settleUntil) return;
      this.settleUntil = 0;
      if (this.stage) this.stage.inert = false;
      delete screen.element.dataset.settling;
      if (!ctx.ui.stack.hasModal) this.primary?.focus({ preventScroll: true });
    }
    if (ctx.ui.stack.hasModal) return;
    const { input } = ctx;
    // Left and right move between the answers and the buttons, like up and down.
    if (input.pressed('menuLeft') || input.pressed('menuRight')) {
      const dir = input.pressed('menuLeft') ? -1 : 1;
      const items = [...screen.element.querySelectorAll<HTMLElement>('button, a[href]')];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = items[at < 0 ? 0 : (at + dir + items.length) % items.length];
      next?.focus({ preventScroll: true });
      ctx.sfx('chip');
      return;
    }
    menuNav(input, screen.element, NAV);
  }

  render(frame: Frame): void {
    frame.clear(0.165, 0.141, 0.2);
  }
}

/** A number as the page shows it: "12", "5 of 6", "1 h 05 min". */
function numberText(n: StoryNumber): string {
  if (n.id === 'time') {
    const t = hoursMinutes(n.value);
    return t.hours > 0
      ? line('ending.numbers.hours', { h: t.hours, m: String(t.minutes).padStart(2, '0') })
      : line('ending.numbers.minutes', { m: t.minutes });
  }
  return n.of === undefined
    ? line('ending.numbers.value', { n: n.value })
    : line('ending.numbers.valueOf', { n: n.value, of: n.of });
}

export const createScene = (): GameScene => new EndingScene();
