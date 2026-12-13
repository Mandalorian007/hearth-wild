import { MemoryStorage } from '@thunderclap-engine/engine/save';
import { describe, expect, it } from 'vitest';
import { REGIONS } from '../rules/types';
import { GameFlow, type MakeScene, type SceneName, type StackLike } from './flow';
import { createGameSave } from './save';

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

/** Three stages of the current expedition. */
const clearThree = (flow: GameFlow<FakeScene>) => {
  flow.stageCleared();
  flow.stageCleared();
  flow.stageCleared();
};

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
    expect(flow.embark('highDraught')).toBe(true);
    expect(stack.top).toEqual({
      name: 'expedition',
      params: { destination: 'highDraught', stage: 1 },
    });
  });

  it('a region: three stages, befriend, homecoming over the hearth', () => {
    const { flow, stack, save } = setup();
    flow.start();
    flow.newStory();
    flow.storyDone();
    flow.completeTutorial();
    flow.embark('highDraught');
    flow.stageCleared();
    expect(stack.top.params).toEqual({ destination: 'highDraught', stage: 2 });
    flow.fall();
    expect(stack.top).toEqual({ name: 'hearth', params: { tutorial: false, woke: true } });
    expect(save.get().progress.stats.falls).toBe(1);
    flow.embark('highDraught');
    expect(stack.top.params).toEqual({ destination: 'highDraught', stage: 2 });
    flow.stageCleared();
    flow.stageCleared();
    expect(stack.top).toEqual({
      name: 'befriend',
      params: { region: 'highDraught', keeper: 'twigjack' },
    });
    flow.finishBefriend();
    expect(stack.names).toEqual(['hearth', 'homecoming']);
    expect(flow.state).toBe('hearth');
    expect(save.get().progress.freed).toEqual(['highDraught']);
    flow.closeHomecoming();
    expect(stack.names).toEqual(['hearth']);
    expect(flow.canEmbark('greenwake')).toBe(true);
  });

  it('the whole story clicks through to an ending and back to the hearth', () => {
    const { flow, stack, save } = setup();
    flow.start();
    flow.newStory();
    flow.storyDone();
    flow.completeTutorial();
    for (const region of REGIONS) {
      flow.openMap();
      expect(flow.embark(region)).toBe(true);
      clearThree(flow);
      flow.finishBefriend();
      flow.closeHomecoming();
    }
    expect(flow.embark('ringworks')).toBe(true);
    clearThree(flow);
    expect(stack.names).toEqual(['ending']);
    flow.chooseEnding('mend');
    expect(stack.top).toEqual({ name: 'story', params: { chapter: 'mend' } });
    flow.storyDone();
    expect(stack.names).toEqual(['hearth']);
    expect(save.get().progress.ending).toBe('mend');
    flow.turnBackPage();
    expect(stack.names).toEqual(['ending']);
    expect(save.get().progress.ending).toBeNull();
    flow.chooseEnding('keep');
    flow.storyDone();
    expect(save.get().progress.ending).toBe('keep');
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

  it('keeps hearth state opaque and saved', () => {
    const storage = new MemoryStorage();
    const a = setup(storage);
    a.flow.start();
    expect(a.flow.hearthState()).toBeNull();
    a.flow.saveHearth({ logs: 3 });
    a.flow.commit();
    expect(setup(storage).flow.hearthState()).toEqual({ logs: 3 });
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
});
