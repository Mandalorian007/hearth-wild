// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILDING_DEFS } from '../../content/buildings';
import { RANK_AT, WARMTH } from '../../content/hearth';
import type { GameCtx } from '../../game/ctx';
import { createHearth, radiusAt, roomGained, warmthProgress } from '../../rules/hearth';
import { home } from '../../rules/hearth/testkit';
import type { MomentOptions } from '../../ui/moment';
import { levelChanges, levelLines, momentWillSay, Space } from './space';

// The chip and the moment need the whole UI stack; the level-up only needs a tag and a promise.
vi.mock('../../ui/kit', () => ({
  chip: (text: string) => {
    const el = document.createElement('div');
    el.textContent = text;
    return el;
  },
}));
const shown: { opts: MomentOptions; done: () => void }[] = [];
vi.mock('../../ui/moment', () => ({
  showMoment: (_ctx: unknown, opts: MomentOptions) =>
    new Promise<void>((done) => {
      shown.push({ opts, done });
    }),
}));

interface Fake {
  ctx: GameCtx;
  root: HTMLElement;
  sounds: string[];
  press: { confirm: boolean };
  settings: { reducedMotion: boolean };
}

function fake(): Fake {
  const root = document.createElement('div');
  const sounds: string[] = [];
  const press = { confirm: false };
  const settings = { reducedMotion: false };
  const ctx = {
    sfx: (id: string) => sounds.push(id),
    input: { pressed: (a: string) => a === 'confirm' && press.confirm },
    settings,
    ui: { root },
  } as unknown as GameCtx;
  return { ctx, root, sounds, press, settings };
}

/** Run the level-up's growth to its end, a frame at a time. */
function grow(space: Space, state: ReturnType<typeof createHearth>): number {
  let frames = 0;
  while (space.growing && frames < 600) {
    space.tick(1 / 60, state, true);
    frames++;
  }
  return frames;
}

beforeEach(() => {
  shown.length = 0;
});

describe('what a hearth level gives, in words', () => {
  it('says how many more buildings the wider light has room for, by the rule', () => {
    const state = createHearth(1);
    const n = roomGained(state, 1, 2);
    expect(n).toBeGreaterThanOrEqual(2);
    expect(levelChanges(state, 1, 2)[0]).toBe(
      `The light reaches further: room for ${n} more buildings`,
    );
  });

  it('names a blessing slot only when one opens, and each plan the level unlocks', () => {
    const state = home(['twigjack', 'pailican']);
    // Slots open at levels 2, 4 and 6 (with keepers home to lend the blessings).
    expect(levelChanges(state, 1, 2)).toContain('Another blessing slot is open');
    expect(levelChanges(state, 2, 3)).not.toContain('Another blessing slot is open');
    for (const [kind, def] of Object.entries(BUILDING_DEFS)) {
      if (def.unlockRank === undefined) continue;
      const lines = levelChanges(state, def.unlockRank - 1, def.unlockRank).join('\n');
      expect(lines, kind).toMatch(/You can build a/);
    }
    // A level won two at a time (while away) says both levels' gifts.
    const both = levelChanges(state, 1, 3);
    expect(both).toContain('Another blessing slot is open');
    expect(both.some((l) => l.startsWith('You can build a'))).toBe(true);
  });

  it('the hearthstone says how much more warmth, what the level gives, and what warms it', () => {
    const state = home(['twigjack']);
    const w = warmthProgress(state);
    const lines = levelLines(state);
    expect(lines[0]).toBe(`${(w.next ?? 0) - w.warmth} more warmth lights level 2.`);
    expect(lines[1]).toContain(`${roomGained(state, 1, 2)}`);
    const raises = lines[lines.length - 1] ?? '';
    for (const n of [
      WARMTH.perLight,
      WARMTH.perKeeper,
      WARMTH.perBuildingLevel,
      WARMTH.perMastery,
      WARMTH.perGearLevel,
    ]) {
      expect(raises).toContain(`(${n}`);
    }
    // At the top there is no next level to promise: only what warms it.
    state.rank = RANK_AT.length;
    state.light = 5000;
    expect(levelLines(state)).toHaveLength(1);
  });
});

describe('said once: the scene keeps quiet about what the moment will say', () => {
  it('only while a level-up is owed, and only for what that level gave', () => {
    const state = home(['twigjack', 'pailican']);
    state.rankShown = 1;
    expect(momentWillSay(state, null)).toBe(false);
    expect(momentWillSay(state, 'sawmill')).toBe(false);
    state.rank = 2;
    expect(momentWillSay(state, null)).toBe(true);
    const gated = Object.entries(BUILDING_DEFS).filter(([, d]) => d.unlockRank !== undefined);
    expect(gated.length).toBeGreaterThan(0);
    for (const [kind, def] of gated) {
      state.rank = def.unlockRank ?? 0;
      state.rankShown = state.rank - 1;
      expect(momentWillSay(state, kind as keyof typeof BUILDING_DEFS), kind).toBe(true);
      // A plan that came another way (a keeper brought it) is still the scene's to say.
      expect(momentWillSay(state, 'sawmill')).toBe(false);
      state.rankShown = state.rank;
      expect(momentWillSay(state, kind as keyof typeof BUILDING_DEFS), kind).toBe(false);
    }
    // Level 2 to 3 opens no slot: a slot that came with a keeper is the scene's to say.
    state.rank = 3;
    state.rankShown = 2;
    expect(momentWillSay(state, null)).toBe(false);
    // An older save (nothing owed) says everything itself.
    delete state.rankShown;
    expect(momentWillSay(state, null)).toBe(false);
  });
});

describe('a hearth level is watched once', () => {
  it('an older save owes nothing: the level it has is taken as seen', () => {
    const f = fake();
    const space = new Space(f.ctx);
    const state = createHearth(1);
    state.rank = 3;
    expect(state.rankShown).toBeUndefined();
    expect(space.tick(1 / 60, state, true)).toBe(false);
    expect(state.rankShown).toBe(3);
    expect(space.holding).toBe(false);
    expect(shown).toHaveLength(0);
  });

  it('waits while a page is over the meadow, and the picture keeps the old light until then', () => {
    const f = fake();
    const space = new Space(f.ctx);
    const state = createHearth(1);
    space.tick(1 / 60, state, true);
    state.rank = 2;
    for (let i = 0; i < 120; i++) expect(space.tick(1 / 60, state, false)).toBe(false);
    expect(space.growing).toBe(false);
    expect(space.radius(state)).toBe(radiusAt(1));
    expect(state.rankShown).toBe(1);
    expect(shown).toHaveLength(0);
  });

  it('the line rolls out from the old radius to the new, then the moment says what it gave', () => {
    const f = fake();
    f.root.append(new Space(f.ctx).tag);
    const space = new Space(f.ctx);
    f.root.append(space.tag);
    const state = home(['twigjack']);
    space.tick(1 / 60, state, true);
    state.rank = 2;
    expect(space.tick(1 / 60, state, true)).toBe(true);
    expect(space.growing).toBe(true);
    expect(f.root.dataset.levelUp).toBe('grow');
    expect(space.radius(state)).toBe(radiusAt(1));
    let last = space.radius(state);
    let frames = 0;
    while (space.growing && frames < 600) {
      space.tick(1 / 60, state, true);
      frames++;
      if (!space.growing) break;
      const r = space.radius(state);
      expect(r).toBeGreaterThanOrEqual(last);
      expect(r).toBeLessThanOrEqual(radiusAt(2));
      last = r;
    }
    // About a second and a half, and the scene is still held: the moment has the page.
    expect(frames).toBeGreaterThan(60);
    expect(frames).toBeLessThan(120);
    expect(space.holding).toBe(true);
    expect(space.radius(state)).toBe(radiusAt(2));
    expect(f.root.dataset.levelUp).toBe('moment');
    expect(f.root.dataset.levelShown).toBe('2');
    expect(state.rankShown).toBe(2);
    expect(space.saved).toBe(true);
    expect(shown).toHaveLength(1);
    const opts = shown[0]!.opts;
    expect(opts.kind).toBe('hearth');
    expect(opts.title).toBe('Hearth level 2');
    expect(opts.pause).toBe(false);
    expect(opts.changes).toEqual(levelChanges(state, 1, 2));
    // Soft ticks only: the old fanfare is not played here (the moment has its own sound).
    expect(f.sounds.length).toBeGreaterThan(0);
    expect(f.sounds.every((s) => s === 'chip')).toBe(true);
    // Held until it is let go; then the scene runs, and nothing is owed again.
    expect(space.tick(1 / 60, state, true)).toBe(true);
    shown[0]!.done();
  });

  it('lets go when the moment does, and never shows the same level twice', async () => {
    const f = fake();
    const space = new Space(f.ctx);
    f.root.append(space.tag);
    const state = createHearth(1);
    space.tick(1 / 60, state, true);
    state.rank = 2;
    space.tick(1 / 60, state, true);
    grow(space, state);
    shown[0]!.done();
    await Promise.resolve();
    await Promise.resolve();
    expect(space.holding).toBe(false);
    expect(f.root.dataset.levelUp).toBeUndefined();
    for (let i = 0; i < 300; i++) expect(space.tick(1 / 60, state, true)).toBe(false);
    expect(shown).toHaveLength(1);
    // The next level's ring lingers a breath after, then goes (with no building in hand).
    expect(space.ringShown(false)).toBe(false);
  });

  it('two levels won while away are one moment, from the level last seen', () => {
    const f = fake();
    const space = new Space(f.ctx);
    f.root.append(space.tag);
    const state = home(['twigjack']);
    state.rankShown = 1;
    state.rank = 3;
    space.tick(1 / 60, state, true);
    expect(space.radius(state)).toBe(radiusAt(1));
    grow(space, state);
    expect(shown).toHaveLength(1);
    expect(shown[0]!.opts.title).toBe('Hearth level 3');
    expect(shown[0]!.opts.changes).toEqual(levelChanges(state, 1, 3));
    expect(state.rankShown).toBe(3);
  });

  it('a press skips the rolling line (not at once), and reduced motion has none', () => {
    const f = fake();
    const space = new Space(f.ctx);
    f.root.append(space.tag);
    const state = createHearth(1);
    space.tick(1 / 60, state, true);
    state.rank = 2;
    f.press.confirm = true;
    space.tick(1 / 60, state, true);
    // The press that was already down when it began does not skip it.
    for (let i = 0; i < 30; i++) space.tick(1 / 60, state, true);
    expect(space.growing).toBe(true);
    const frames = grow(space, state);
    expect(frames).toBeLessThan(30);
    expect(shown).toHaveLength(1);

    const g = fake();
    g.settings.reducedMotion = true;
    const calm = new Space(g.ctx);
    g.root.append(calm.tag);
    const other = createHearth(1);
    calm.tick(1 / 60, other, true);
    other.rank = 2;
    calm.tick(1 / 60, other, true);
    calm.tick(1 / 60, other, true);
    expect(calm.growing).toBe(false);
    expect(shown).toHaveLength(2);
    expect(g.sounds).toHaveLength(0);
  });
});
