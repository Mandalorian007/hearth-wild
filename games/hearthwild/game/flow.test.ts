import { MemoryStorage, saveKey } from '@thunderclap-engine/engine/save';
import { describe, expect, it } from 'vitest';
import { createHearth, expeditionKit, fillPack } from '../rules/hearth';
import { freeRegion, stagesCleared } from '../rules/progress';
import { type DestinationId, REGIONS, type RegionId } from '../rules/types';
import { GameFlow, type MakeScene, type SceneName, type StackLike, type StageResult } from './flow';
import { createGameSave, SAVE_GAME_ID, SAVE_SLOT, SAVE_VERSION } from './save';

interface FakeScene {
  name: SceneName;
  params: unknown;
}

class FakeStack implements StackLike<FakeScene> {
  scenes: FakeScene[] = [];
  push(scene: FakeScene): void {
    this.scenes.push(scene);
  }
  pop(): void {
    this.scenes.pop();
  }
  replace(scene: FakeScene): void {
    this.scenes[this.scenes.length - 1] = scene;
  }
  clear(): void {
    this.scenes.length = 0;
  }
  get names(): SceneName[] {
    return this.scenes.map((s) => s.name);
  }
  get top(): FakeScene {
    return this.scenes[this.scenes.length - 1] as FakeScene;
  }
}

const make: MakeScene<FakeScene> = (name, params) => ({ name, params });

function setup(storage = new MemoryStorage()) {
  const save = createGameSave({ storage });
  const stack = new FakeStack();
  const flow = new GameFlow(stack, save, make);
  return { save, stack, flow, storage };
}

/** A new story, read and taught, standing at the hearth. */
function atHearth(storage = new MemoryStorage()) {
  const c = setup(storage);
  c.flow.start();
  c.flow.newStory();
  c.flow.storyDone();
  c.flow.completeTutorial();
  return c;
}

/** Set out, reading the chapter page if there is one. */
function setOut(c: ReturnType<typeof setup>, dest: DestinationId): void {
  c.flow.openMap();
  expect(c.flow.embark(dest)).toBe(true);
  if (c.stack.top.name === 'story') c.flow.storyDone();
}

/** Clear every stage left in the current expedition. */
function clearAll(c: ReturnType<typeof setup>): void {
  for (let i = 0; i < 4 && c.stack.top.name === 'expedition'; i++) c.flow.stageCleared();
}

/** Free a region the short way: set out, clear, befriend, close the pages. */
function freeRegionOf(c: ReturnType<typeof setup>, region: RegionId): void {
  setOut(c, region);
  clearAll(c);
  c.flow.finishBefriend();
  c.flow.closeHomecoming();
  if (c.stack.top.name === 'story') c.flow.storyDone();
}

const result = (over: Partial<StageResult> = {}): StageResult => ({
  flame: 80,
  berries: 3,
  tonics: 1,
  loot: {},
  light: 0,
  ...over,
});

describe('flow', () => {
  it('starts on the title with nothing to continue', () => {
    const { flow, stack } = setup();
    flow.start();
    expect(stack.names).toEqual(['title']);
    expect(flow.state).toBe('title');
    expect(flow.canContinue).toBe(false);
  });

  it('new story: prologue, then the hearth tutorial', () => {
    const { flow, stack, save } = setup();
    flow.start();
    flow.newStory();
    expect(stack.top).toEqual({ name: 'story', params: { chapter: 'prologue' } });
    expect(save.get().progress.beats).toEqual([]);
    flow.storyDone();
    expect(stack.top).toEqual({ name: 'hearth', params: { tutorial: true, woke: false } });
    expect(save.get().progress.beats).toEqual(['prologue']);
    flow.completeTutorial();
    expect(save.get().progress.tutorialDone).toBe(true);
  });

  it('continue returns to the hearth, or the prologue if it was never finished', () => {
    const storage = new MemoryStorage();
    const a = setup(storage);
    a.flow.start();
    a.flow.newStory();
    a.flow.tick(2);
    a.flow.commit();
    const b = setup(storage);
    b.flow.start();
    expect(b.flow.canContinue).toBe(true);
    b.flow.continueStory();
    expect(b.stack.top.name).toBe('story');
    b.flow.storyDone();
    b.flow.completeTutorial();
    const c = setup(storage);
    c.flow.start();
    c.flow.continueStory();
    expect(c.stack.names).toEqual(['hearth']);
    expect(c.stack.top).toEqual({ name: 'hearth', params: { tutorial: false, woke: false } });
  });

  it('the map only opens from the hearth, and locked destinations refuse', () => {
    const { flow, stack } = setup();
    flow.start();
    flow.openMap();
    expect(stack.names).toEqual(['title']);
    flow.newStory();
    flow.storyDone();
    flow.openMap();
    expect(stack.names).toEqual(['map']);
    expect(flow.embark('highDraught')).toBe(false);
    flow.closeMap();
    flow.completeTutorial();
    flow.openMap();
    expect(flow.embark('greenwake')).toBe(false);
    expect(flow.embark('ringworks')).toBe(false);
    expect(stack.names).toEqual(['map']);
    expect(flow.embark('highDraught')).toBe(true);
  });

  it("a region's chapter page is read once, before its first stage", () => {
    const c = atHearth();
    const { flow, stack, save } = c;
    flow.openMap();
    flow.embark('highDraught');
    expect(stack.top).toEqual({ name: 'story', params: { chapter: 'chapter.highDraught' } });
    expect(flow.state).toBe('story');
    flow.storyDone();
    expect(stack.names).toEqual(['expedition']);
    expect(stack.top.params).toEqual({ destination: 'highDraught', stage: 1 });
    expect(save.get().progress.beats).toEqual(['prologue', 'chapter.highDraught']);
    flow.retreat();
    flow.closeHomecoming();
    flow.openMap();
    flow.embark('highDraught');
    expect(stack.top).toEqual({
      name: 'expedition',
      params: { destination: 'highDraught', stage: 1 },
    });
  });

  it('the Warden falls: the befriending begins on the same ground, with no scene change (D-064)', () => {
    const c = atHearth();
    const { flow, stack, save } = c;
    setOut(c, 'highDraught');
    // Not on the road's first stages: the scene goes on to `stageCleared` as before.
    expect(flow.creatureWaits()).toBe(false);
    expect(flow.wardenFell()).toBe(false);
    expect(flow.state).toBe('expedition');
    flow.stageCleared();
    flow.stageCleared();
    expect(stack.top.params).toEqual({ destination: 'highDraught', stage: 3 });
    expect(flow.creatureWaits()).toBe(true);
    const scene = stack.top;
    const seen: string[] = [];
    flow.onChange((to, from) => seen.push(`${from}>${to}`));
    expect(
      flow.wardenFell(result({ flame: 40, berries: 2, tonics: 0, loot: { wood: 3 }, light: 5 })),
    ).toBe(true);
    // The same scene is still on top, hosting the befriending; the flow says `befriend`.
    expect(stack.top).toBe(scene);
    expect(stack.names).toEqual(['expedition']);
    expect(flow.state).toBe('befriend');
    expect(seen).toEqual(['expedition>befriend']);
    expect(flow.berries()).toBe(2);
    // The stage is banked: a reload opens the keeper left waiting, the Warden stays fallen.
    expect(stagesCleared(save.get().progress, 'highDraught')).toBe(3);
    expect(flow.creatureWaits()).toBe(false);
    expect(flow.wardenFell()).toBe(false);
    flow.finishBefriend({ berriesSpent: 1 });
    expect(stack.names).toEqual(['hearth', 'homecoming']);
    expect(stack.top.params).toEqual({ region: 'highDraught', keeper: 'twigjack' });
    expect(flow.state).toBe('hearth');
  });

  it('a reload after the Warden fell sets out to the mended glade, and a freed region has no creature waiting', () => {
    const storage = new MemoryStorage();
    const c = atHearth(storage);
    setOut(c, 'highDraught');
    c.flow.stageCleared();
    c.flow.stageCleared();
    expect(c.flow.wardenFell()).toBe(true);
    const again = setup(storage);
    again.flow.start();
    if (again.stack.top.name !== 'hearth') again.flow.continueStory();
    setOut(again, 'highDraught');
    expect(again.stack.top).toEqual({
      name: 'befriend',
      params: { region: 'highDraught', keeper: 'twigjack' },
    });
    again.flow.finishBefriend();
    again.flow.closeHomecoming();
    if (again.stack.top.name === 'story') again.flow.storyDone();
    // Freed: the Warden's ground can be walked again, and nothing waits in the ring.
    setOut(again, 'highDraught');
    for (let i = 0; i < 2; i++) again.flow.stageCleared();
    expect(again.flow.creatureWaits()).toBe(false);
    expect(again.flow.wardenFell()).toBe(false);
  });

  it('a region: three stages, befriend, homecoming over the hearth', () => {
    const c = atHearth();
    const { flow, stack, save } = c;
    setOut(c, 'highDraught');
    flow.stageCleared();
    expect(stack.top.params).toEqual({ destination: 'highDraught', stage: 2 });
    flow.fall();
    expect(stack.names).toEqual(['hearth', 'homecoming']);
    expect(stack.scenes[0]).toEqual({ name: 'hearth', params: { tutorial: false, woke: true } });
    expect(stack.top.params).toEqual({ region: 'highDraught', keeper: null });
    expect(flow.homecoming()).toMatchObject({ kind: 'fell', days: 1, keeper: null });
    expect(save.get().progress.stats.falls).toBe(1);
    flow.closeHomecoming();
    expect(stack.names).toEqual(['hearth']);
    expect(flow.homecoming()).toBeNull();

    setOut(c, 'highDraught');
    expect(stack.top.params).toEqual({ destination: 'highDraught', stage: 2 });
    flow.stageCleared();
    flow.stageCleared();
    expect(stack.top).toEqual({
      name: 'befriend',
      params: { region: 'highDraught', keeper: 'twigjack' },
    });
    flow.finishBefriend();
    expect(stack.names).toEqual(['hearth', 'homecoming']);
    expect(stack.top.params).toEqual({ region: 'highDraught', keeper: 'twigjack' });
    expect(flow.state).toBe('hearth');
    expect(save.get().progress.freed).toEqual(['highDraught']);
    expect(flow.homecoming()).toMatchObject({
      kind: 'keeper',
      days: 2,
      keeper: 'twigjack',
      blessing: 'galeStep',
      slotOpened: true,
    });
    expect(flow.hearth().keepers.map((k) => k.id)).toEqual(['twigjack']);
    // The High Draught has no turn page: the hearth is simply there.
    flow.closeHomecoming();
    expect(stack.names).toEqual(['hearth']);
    expect(flow.canEmbark('greenwake')).toBe(true);
  });

  it('after a keeper comes home the story turns, once', () => {
    const c = atHearth();
    const { flow, stack, save } = c;
    freeRegionOf(c, 'highDraught');
    setOut(c, 'greenwake');
    clearAll(c);
    flow.finishBefriend();
    flow.closeHomecoming();
    expect(stack.names).toEqual(['hearth', 'story']);
    expect(stack.top.params).toEqual({ chapter: 'turn.greenwake' });
    flow.storyDone();
    expect(stack.names).toEqual(['hearth']);
    expect(save.get().progress.beats).toEqual([
      'prologue',
      'chapter.highDraught',
      'chapter.greenwake',
      'turn.greenwake',
    ]);
  });

  it('banks loot and Light across stages and carries flame and food into the next', () => {
    const c = atHearth();
    const { flow, save } = c;
    const hearth = flow.hearth();
    hearth.stock.berries = 12;
    fillPack(hearth, { berries: 4, tonics: 0 });
    flow.saveHearth(hearth);

    setOut(c, 'highDraught');
    expect(flow.expeditionRun()).toEqual({ kit: expeditionKit(hearth), carry: null });
    expect(flow.expeditionRun().kit.loadout).toEqual([]);
    expect(flow.expeditionRun().kit).toMatchObject({ maxFlame: 100, berries: 4, tonics: 0 });

    flow.stageCleared(result({ flame: 62, berries: 3, tonics: 0, loot: { wood: 5 }, light: 7 }));
    expect(flow.expeditionRun().carry).toEqual({ flame: 62, berries: 3, tonics: 0 });
    expect(save.get().run).toEqual({
      destination: 'highDraught',
      loot: { wood: 5 },
      light: 7,
      carry: { flame: 62, berries: 3, tonics: 0 },
    });
    // A stage reported without a result (a stub) leaves the carry as it was.
    flow.stageCleared();
    expect(flow.expeditionRun().carry).toEqual({ flame: 62, berries: 3, tonics: 0 });
    flow.stageCleared(
      result({ flame: 30, berries: 1, tonics: 0, loot: { wood: 2, stone: 4 }, light: 9 }),
    );
    expect(save.get().run).toMatchObject({ loot: { wood: 7, stone: 4 }, light: 16 });

    const before = flow.hearth();
    flow.finishBefriend();
    const home = flow.homecoming();
    expect(home).toMatchObject({
      kind: 'keeper',
      destination: 'highDraught',
      days: 2,
      brought: { loot: { wood: 7, stone: 4 }, light: 16 },
      left: {},
      keeper: 'twigjack',
    });
    const after = flow.hearth();
    expect(save.get().run).toBeNull();
    // What comes home uneaten is back in the store: the traveller holds none at the hearth.
    expect(after.pack).toEqual({ berries: 0, tonics: 0 });
    expect(after.stock.berries).toBe(before.stock.berries + 1);
    expect(after.light).toBe(before.light + 16);
    expect(after.day).toBe(before.day + 2);
    expect(after.stock.wood).toBeGreaterThanOrEqual(before.stock.wood + 7);
    expect(after.keepers.map((k) => k.id)).toEqual(['twigjack']);
    // The report was made before the keeper arrived: nobody lived here while away.
    expect(home?.lines.map((l) => l.id)).toContain('home.nobody');
    // The next run starts fresh: no carry-over from the last one.
    setOut(c, 'greenwake');
    expect(flow.expeditionRun().carry).toBeNull();
  });

  it('a fall keeps what was gathered, costs the food eaten and one day', () => {
    const c = atHearth();
    const { flow, stack } = c;
    const hearth = flow.hearth();
    hearth.stock.berries = 10;
    fillPack(hearth, { berries: 4, tonics: 0 });
    flow.saveHearth(hearth);
    setOut(c, 'highDraught');
    flow.stageCleared(result({ berries: 4, tonics: 0, loot: { stone: 3 }, light: 4 }));
    flow.fall(result({ flame: 0, berries: 2, tonics: 0, loot: { wood: 1 }, light: 2 }));
    expect(stack.names).toEqual(['hearth', 'homecoming']);
    expect(flow.homecoming()).toMatchObject({
      kind: 'fell',
      days: 1,
      brought: { loot: { wood: 1, stone: 3 }, light: 6 },
      keeper: null,
    });
    const after = flow.hearth();
    expect(after.day).toBe(hearth.day + 1);
    expect(after.pack).toEqual({ berries: 0, tonics: 0 });
    expect(after.stock.berries).toBe(10 - 4 + 2);
    expect(after.light).toBe(6);
    // Cleared ground stays cleared, and the next run starts with a full flame.
    flow.closeHomecoming();
    setOut(c, 'highDraught');
    expect(stack.top.params).toEqual({ destination: 'highDraught', stage: 2 });
    expect(flow.expeditionRun().carry).toBeNull();
  });

  it('walking home early keeps what was gathered and takes two days', () => {
    const c = atHearth();
    const { flow, stack, save } = c;
    setOut(c, 'highDraught');
    flow.retreat(result({ loot: { fibre: 2 }, light: 3 }));
    expect(stack.names).toEqual(['hearth', 'homecoming']);
    expect(stack.scenes[0]?.params).toEqual({ tutorial: false, woke: false });
    expect(flow.homecoming()).toMatchObject({
      kind: 'retreat',
      days: 2,
      brought: { loot: { fibre: 2 }, light: 3 },
    });
    expect(save.get().progress.stats.falls).toBe(0);
    expect(save.get().run).toBeNull();
  });

  it('a book closed on the road comes home when the story is continued', () => {
    const storage = new MemoryStorage();
    const a = atHearth(storage);
    setOut(a, 'highDraught');
    a.flow.stageCleared(result({ loot: { wood: 4 }, light: 5 }));
    a.flow.toTitle();
    const b = setup(storage);
    b.flow.start();
    b.flow.continueStory();
    expect(b.stack.names).toEqual(['hearth', 'homecoming']);
    expect(b.flow.homecoming()).toMatchObject({
      kind: 'retreat',
      brought: { loot: { wood: 4 }, light: 5 },
    });
    expect(b.flow.hearth().stock.wood).toBeGreaterThanOrEqual(4);
  });

  it('a keeper left waiting past a broken Warden is met without fighting again', () => {
    const c = atHearth();
    const { flow, stack, save } = c;
    setOut(c, 'highDraught');
    clearAll(c);
    expect(stack.top.name).toBe('befriend');
    flow.retreat();
    expect(flow.homecoming()).toMatchObject({ kind: 'retreat', keeper: null });
    expect(save.get().progress.freed).toEqual([]);
    flow.closeHomecoming();
    setOut(c, 'highDraught');
    expect(stack.top).toEqual({
      name: 'befriend',
      params: { region: 'highDraught', keeper: 'twigjack' },
    });
    flow.finishBefriend();
    expect(flow.homecoming()).toMatchObject({ kind: 'keeper', keeper: 'twigjack' });
  });

  it('a freed region can be walked again from its first stage, with no second keeper', () => {
    const c = atHearth();
    const { flow, stack } = c;
    freeRegionOf(c, 'highDraught');
    flow.openMap();
    flow.embark('highDraught');
    expect(stack.top).toEqual({
      name: 'expedition',
      params: { destination: 'highDraught', stage: 1 },
    });
    flow.stageCleared(result({ loot: { wood: 3 } }));
    flow.stageCleared();
    flow.stageCleared();
    expect(stack.names).toEqual(['hearth', 'homecoming']);
    expect(flow.homecoming()).toMatchObject({
      kind: 'home',
      keeper: null,
      brought: { loot: { wood: 3 } },
    });
    expect(flow.hearth().keepers).toHaveLength(1);
  });

  it('the whole story: six regions, the Ringworks in two stages, an ending, and back', () => {
    const c = atHearth();
    const { flow, stack, save } = c;
    for (const region of REGIONS) {
      flow.openMap();
      expect(flow.embark(region)).toBe(true);
      expect(stack.top).toEqual({ name: 'story', params: { chapter: `chapter.${region}` } });
      flow.storyDone();
      for (let stage = 1; stage <= 3; stage++) {
        expect(stack.top.params).toEqual({ destination: region, stage });
        flow.stageCleared();
      }
      flow.finishBefriend();
      flow.closeHomecoming();
      if (region === 'highDraught') expect(stack.names).toEqual(['hearth']);
      else {
        expect(stack.top.params).toEqual({ chapter: `turn.${region}` });
        flow.storyDone();
      }
    }
    expect(flow.hearth().keepers).toHaveLength(6);

    flow.openMap();
    expect(flow.embark('ringworks')).toBe(true);
    expect(stack.top).toEqual({ name: 'story', params: { chapter: 'ringworks' } });
    flow.storyDone();
    expect(stack.top.params).toEqual({ destination: 'ringworks', stage: 1 });
    flow.stageCleared(result({ light: 10 }));
    expect(stack.top.params).toEqual({ destination: 'ringworks', stage: 2 });
    flow.stageCleared(result({ light: 5 }));
    expect(stack.names).toEqual(['ending']);

    flow.chooseEnding('mend');
    expect(stack.top).toEqual({ name: 'story', params: { chapter: 'mend' } });
    expect(save.get().progress.ending).toBe('mend');
    flow.storyDone();
    expect(stack.top).toEqual({ name: 'story', params: { chapter: 'credits' } });
    flow.storyDone();
    // Home from the Ringworks: the last run's Light is banked like any other.
    expect(stack.names).toEqual(['hearth', 'homecoming']);
    expect(stack.top.params).toEqual({ region: null, keeper: null });
    expect(flow.homecoming()).toMatchObject({
      kind: 'home',
      destination: 'ringworks',
      brought: { light: 15 },
    });
    flow.closeHomecoming();
    expect(stack.names).toEqual(['hearth']);

    // The Ringworks is not walked twice; the page can be turned back.
    expect(flow.canEmbark('ringworks')).toBe(false);
    flow.turnBackPage();
    expect(stack.names).toEqual(['ending']);
    expect(save.get().progress.ending).toBeNull();
    flow.chooseEnding('keep');
    expect(stack.top.params).toEqual({ chapter: 'keep' });
    flow.storyDone();
    // The credits are read once.
    expect(stack.names).toEqual(['hearth']);
    expect(save.get().progress.ending).toBe('keep');
    expect(save.get().progress.beats).toEqual(
      expect.arrayContaining(['ringworks', 'mend', 'keep', 'credits']),
    );

    // The ending can be read again: its pages over the hearth, then the hearth, choice kept.
    expect(flow.readEnding()).toBe(true);
    expect(stack.names).toEqual(['hearth', 'story']);
    expect(stack.top.params).toEqual({ chapter: 'keep' });
    flow.storyDone();
    expect(stack.names).toEqual(['hearth']);
    expect(save.get().progress.ending).toBe('keep');
  });

  it('there is no ending to read again before one is chosen', () => {
    const a = atHearth(new MemoryStorage());
    expect(a.flow.readEnding()).toBe(false);
    expect(a.stack.names).toEqual(['hearth']);
  });

  it('a cleared Ringworks with no ending chosen leads to the last page', () => {
    const storage = new MemoryStorage();
    const a = atHearth(storage);
    a.save.update((d) => {
      d.progress = REGIONS.reduce(freeRegion, d.progress);
    });
    setOut(a, 'ringworks');
    clearAll(a);
    expect(a.stack.names).toEqual(['ending']);
    // The book is closed on the last page.
    const b = setup(storage);
    b.flow.start();
    b.flow.continueStory();
    expect(b.stack.names).toEqual(['hearth', 'homecoming']);
    expect(b.flow.homecoming()).toMatchObject({ kind: 'home', destination: 'ringworks' });
    b.flow.closeHomecoming();
    b.flow.openMap();
    expect(b.flow.embark('ringworks')).toBe(true);
    expect(b.stack.names).toEqual(['ending']);
  });

  it('an old save plays on: no run, an opaque hearth, three Ringworks stages', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      saveKey(SAVE_GAME_ID, SAVE_SLOT),
      JSON.stringify({
        v: SAVE_VERSION,
        t: 1,
        d: {
          progress: {
            tutorialDone: true,
            beats: ['prologue'],
            freed: [...REGIONS],
            stages: { ringworks: 3 },
            befriended: [],
            ending: null,
            stats: { timeMs: 5, falls: 0 },
          },
          hearth: { logs: 3 },
          settings: {},
        },
      }),
    );
    const c = setup(storage);
    c.flow.start();
    expect(c.save.get().run).toBeNull();
    expect(c.flow.hearthState()).toBeNull();
    c.flow.continueStory();
    expect(c.stack.names).toEqual(['hearth']);
    // Freed regions do not replay their chapter page.
    c.flow.openMap();
    c.flow.embark('greenwake');
    expect(c.stack.top.name).toBe('expedition');
    c.flow.retreat();
    c.flow.closeHomecoming();
    c.flow.openMap();
    expect(c.flow.embark('ringworks')).toBe(true);
    expect(c.stack.names).toEqual(['ending']);
  });

  it('a story chapter can open over a scene and return to it', () => {
    const { flow, stack, save } = setup();
    flow.start();
    flow.newStory();
    flow.storyDone();
    flow.showStory('firstNight');
    expect(stack.names).toEqual(['hearth', 'story']);
    flow.storyDone();
    expect(stack.names).toEqual(['hearth']);
    expect(save.get().progress.beats).toEqual(['prologue', 'firstNight']);
  });

  it('keeps the hearth state saved, and reads a new hearth when there is none', () => {
    const storage = new MemoryStorage();
    const a = setup(storage);
    a.flow.start();
    expect(a.flow.hearthState()).toBeNull();
    expect(a.flow.hearth()).toEqual(createHearth(1));
    const hearth = createHearth(9);
    hearth.stock.wood = 3;
    a.flow.saveHearth(hearth);
    a.flow.commit();
    const b = setup(storage);
    expect(b.flow.hearthState()).toEqual(hearth);
    // `hearth()` is a copy: changing it changes nothing until it is saved.
    b.flow.hearth().stock.wood = 99;
    expect(b.flow.hearth().stock.wood).toBe(3);
  });

  it('counts play time outside the title and commits it', () => {
    const { flow, save } = setup();
    flow.start();
    flow.tick(5);
    flow.newStory();
    flow.tick(1.5);
    flow.tick(1);
    expect(save.get().progress.stats.timeMs).toBe(0);
    flow.commit();
    expect(save.get().progress.stats.timeMs).toBe(2500);
    flow.tick(11);
    expect(save.get().progress.stats.timeMs).toBe(13500);
  });

  it('reset wipes the story, keeps settings, and lands on the title', () => {
    const { flow, stack, save } = setup();
    save.update((d) => {
      d.settings.textScale = 130;
    });
    flow.start();
    flow.newStory();
    flow.storyDone();
    flow.resetStory();
    expect(stack.names).toEqual(['title']);
    expect(flow.canContinue).toBe(false);
    expect(save.get().settings.textScale).toBe(130);
  });

  it('tells listeners about scene changes', () => {
    const { flow } = setup();
    const seen: string[] = [];
    flow.onChange((s, p) => seen.push(`${p}>${s}`));
    flow.start();
    flow.newStory();
    expect(seen).toEqual(['null>title', 'title>story']);
  });

  it('the meadow spends the berries it offered from the pack, and the bush is free past that', () => {
    const c = atHearth();
    const { flow, stack } = c;
    const hearth = flow.hearth();
    hearth.stock.berries = 12;
    fillPack(hearth, { berries: 4, tonics: 0 });
    flow.saveHearth(hearth);
    expect(flow.berries()).toBe(4);
    setOut(c, 'highDraught');
    flow.stageCleared(result({ berries: 4, tonics: 0 }));
    flow.stageCleared(result({ berries: 3, tonics: 0 }));
    flow.stageCleared(result({ berries: 2, tonics: 0 }));
    expect(stack.top.name).toBe('befriend');
    expect(flow.berries()).toBe(2);
    // Four offers: two from the pack, two from the meadow's bush.
    flow.finishBefriend({ berriesSpent: 4 });
    expect(flow.homecoming()).toMatchObject({ kind: 'keeper', keeper: 'twigjack' });
    expect(flow.hearth().pack).toEqual({ berries: 0, tonics: 0 });
  });

  it('a keeper met without a fight is offered berries from the pack as it left the hearth', () => {
    const c = atHearth();
    const { flow } = c;
    setOut(c, 'highDraught');
    clearAll(c);
    flow.retreat();
    flow.closeHomecoming();
    const hearth = flow.hearth();
    hearth.stock.berries = 10;
    fillPack(hearth, { berries: 2, tonics: 0 });
    flow.saveHearth(hearth);
    setOut(c, 'highDraught');
    expect(flow.state).toBe('befriend');
    expect(flow.berries()).toBe(2);
    flow.finishBefriend({ berriesSpent: 1 });
    expect(flow.hearth().pack.berries).toBe(0);
    expect(flow.hearth().stock.berries).toBe(10 - 2 + 1);
  });

  it('a meadow that reports nothing spends nothing', () => {
    const c = atHearth();
    const { flow } = c;
    const hearth = flow.hearth();
    hearth.stock.berries = 12;
    fillPack(hearth, { berries: 4, tonics: 0 });
    flow.saveHearth(hearth);
    setOut(c, 'highDraught');
    flow.stageCleared(result({ berries: 4, tonics: 0 }));
    flow.stageCleared(result({ berries: 4, tonics: 0 }));
    flow.stageCleared(result({ berries: 3, tonics: 0 }));
    flow.finishBefriend();
    expect(flow.hearth().pack).toEqual({ berries: 0, tonics: 0 });
    expect(flow.hearth().stock.berries).toBe(12 - 4 + 3);
  });

  it('seats a befriended keeper the saved hearth does not have (repair)', () => {
    const c = atHearth();
    const { flow, save } = c;
    save.update((d) => {
      d.progress = freeRegion(d.progress, 'highDraught');
    });
    expect(flow.hearth().keepers).toEqual([]);
    flow.toHearth();
    expect(flow.hearth().keepers.map((k) => k.id)).toEqual(['twigjack']);
    flow.toHearth();
    expect(flow.hearth().keepers.length).toBe(1);
  });
});
