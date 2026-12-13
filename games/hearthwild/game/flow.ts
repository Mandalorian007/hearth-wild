/**
 * The flow (contract C6): the one place that changes scenes and writes the save.
 *
 *   title → story(prologue) → hearth(tutorial) → map → expedition(dest, stage 1..3) → befriend
 *     → hearth + homecoming → … → expedition(ringworks) → ending → story(mend | keep) → hearth
 *
 * Scenes never touch the scene stack or `save.update` for progress: they call a flow method and
 * the flow decides what comes next from the pure rules in `rules/progress.ts`. Every transition
 * commits play time and flushes the save. Generic over the scene type so tests can drive it
 * against a fake stack with plain objects.
 */

import {
  addPlayTime,
  chooseEnding,
  completeStage,
  completeTutorial,
  type EndingChoice,
  freeRegion,
  isUnlocked,
  markBeat,
  recordFall,
  resumePoint,
  stageCheckpoint,
  turnBackPage,
} from '../rules/progress';
import { type DestinationId, KEEPER_OF_REGION, type KeeperId, type RegionId } from '../rules/types';
import { hasProgress, newStoryData, type SaveData } from './save';

export const SCENE_NAMES = [
  'title',
  'story',
  'hearth',
  'map',
  'expedition',
  'befriend',
  'homecoming',
  'ending',
] as const;
export type SceneName = (typeof SCENE_NAMES)[number];

/** Chapters the shell itself plays. Story-audio may add more ids (any string is accepted). */
export type StoryChapter = 'prologue' | 'mend' | 'keep' | (string & {});

/** What each scene factory receives besides the ctx. */
export interface SceneParams {
  title: Record<string, never>;
  story: { chapter: StoryChapter };
  hearth: {
    /** First visit: the hearth runs its tutorial and calls `flow.completeTutorial()`. */
    tutorial: boolean;
    /** The player fell on an expedition and wakes here. */
    woke: boolean;
  };
  map: Record<string, never>;
  expedition: { destination: DestinationId; stage: number };
  befriend: { region: RegionId; keeper: KeeperId };
  /** Pushed over the hearth after a keeper comes home. */
  homecoming: { region: RegionId; keeper: KeeperId };
  ending: Record<string, never>;
}

/** The SCENES table in main.ts: one factory per scene name. */
export type SceneFactories<S, C> = {
  [K in SceneName]: (ctx: C, params: SceneParams[K]) => S;
};

export type MakeScene<S> = <K extends SceneName>(name: K, params: SceneParams[K]) => S;

export interface StackLike<S> {
  push(scene: S): unknown;
  pop(): void;
  replace(scene: S): unknown;
  clear(): void;
}

/** The slice of the save store the flow needs. */
export interface SaveLike {
  get(): SaveData;
  set(data: SaveData): void;
  update(fn: (draft: SaveData) => SaveData | undefined): unknown;
  flush(): unknown;
}

export type FlowListener = (state: SceneName, prev: SceneName | null) => void;

/** Play time is written to the save at most this often while a scene runs (seconds). */
const COMMIT_EVERY = 10;

export class GameFlow<S> {
  private current: SceneName | null = null;
  private overlay: 'homecoming' | 'story' | null = null;
  private chapter: StoryChapter | null = null;
  private expedition: SceneParams['expedition'] | null = null;
  private befriending: RegionId | null = null;
  private pendingMs = 0;
  private sinceCommit = 0;
  private readonly listeners = new Set<FlowListener>();

  constructor(
    private readonly stack: StackLike<S>,
    private readonly save: SaveLike,
    private readonly make: MakeScene<S>,
  ) {}

  /** The scene the flow is in (the base scene; overlays do not change it). */
  get state(): SceneName | null {
    return this.current;
  }

  /** The current expedition, or null outside one. */
  get expeditionParams(): Readonly<SceneParams['expedition']> | null {
    return this.expedition;
  }

  get canContinue(): boolean {
    return hasProgress(this.save.get());
  }

  onChange(fn: FlowListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  // ── title ───────────────────────────────────────────────────────────────────────────────

  start(): void {
    this.go('title', {});
  }

  toTitle(): void {
    this.go('title', {});
  }

  /** Wipe the story (settings stay) and open the prologue. */
  newStory(): void {
    this.pendingMs = 0;
    this.save.set(newStoryData(this.save.get()));
    this.playChapter('prologue');
  }

  /** Wipe the story and return to the title (Settings → Reset story). */
  resetStory(): void {
    this.pendingMs = 0;
    this.save.set(newStoryData(this.save.get()));
    this.go('title', {});
  }

  continueStory(): void {
    if (!this.canContinue || resumePoint(this.save.get().progress) === 'prologue') {
      this.playChapter('prologue');
    } else {
      this.toHearth();
    }
  }

  // ── story pages ─────────────────────────────────────────────────────────────────────────

  /** Open a story chapter over the current scene; `storyDone()` returns to it. */
  showStory(chapter: StoryChapter): void {
    if (this.overlay) return;
    this.overlay = 'story';
    this.chapter = chapter;
    this.stack.push(this.make('story', { chapter }));
  }

  /** The reader calls this after the last page (or a skip). */
  storyDone(): void {
    const chapter = this.chapter;
    this.chapter = null;
    if (chapter)
      this.mutate((d) => {
        d.progress = markBeat(d.progress, chapter);
      });
    if (this.overlay === 'story') {
      this.overlay = null;
      this.stack.pop();
      this.commit();
      return;
    }
    if (this.current === 'story') this.toHearth();
  }

  // ── hearth and map ──────────────────────────────────────────────────────────────────────

  toHearth(woke = false): void {
    this.expedition = null;
    this.befriending = null;
    this.go('hearth', { tutorial: !this.save.get().progress.tutorialDone, woke });
  }

  completeTutorial(): void {
    this.mutate((d) => {
      d.progress = completeTutorial(d.progress);
    });
    this.commit();
  }

  /** The hearth's own state, as it last saved it (null on the first visit). Opaque here. */
  hearthState(): unknown {
    return this.save.get().hearth;
  }

  /** The hearth hands over its state to be saved (call on every change worth keeping). */
  saveHearth(hearth: unknown): void {
    this.mutate((d) => {
      d.hearth = hearth;
    });
  }

  openMap(): void {
    if (this.current === 'hearth') this.go('map', {});
  }

  closeMap(): void {
    if (this.current === 'map') this.toHearth();
  }

  canEmbark(destination: DestinationId): boolean {
    return isUnlocked(this.save.get().progress, destination);
  }

  /** Set out for `destination` at its checkpoint stage. False (and nothing happens) if locked. */
  embark(destination: DestinationId): boolean {
    if (!this.canEmbark(destination)) return false;
    const stage = stageCheckpoint(this.save.get().progress, destination);
    this.expedition = { destination, stage };
    this.go('expedition', this.expedition);
    return true;
  }

  // ── expedition ──────────────────────────────────────────────────────────────────────────

  /** The current stage is cleared: on to the next stage, the befriending, or the ending. */
  stageCleared(): void {
    const ex = this.expedition;
    if (!ex || this.current !== 'expedition') return;
    let cleared = false;
    this.mutate((d) => {
      const r = completeStage(d.progress, ex.destination);
      d.progress = r.progress;
      cleared = r.destinationCleared;
    });
    if (!cleared) {
      this.expedition = { destination: ex.destination, stage: ex.stage + 1 };
      this.go('expedition', this.expedition);
    } else if (ex.destination === 'ringworks') {
      this.expedition = null;
      this.go('ending', {});
    } else {
      this.expedition = null;
      this.befriending = ex.destination;
      this.go('befriend', { region: ex.destination, keeper: KEEPER_OF_REGION[ex.destination] });
    }
  }

  /** The player fell: wake at the hearth. Cleared stages stay cleared. */
  fall(): void {
    if (this.current !== 'expedition') return;
    this.mutate((d) => {
      d.progress = recordFall(d.progress);
    });
    this.toHearth(true);
  }

  /** Walk home early from an expedition (pause menu). */
  retreat(): void {
    if (this.current === 'expedition' || this.current === 'befriend') this.toHearth();
  }

  // ── befriend and homecoming ─────────────────────────────────────────────────────────────

  /** The keeper trusts the player: the region is free and everyone goes home. */
  finishBefriend(): void {
    const region = this.befriending;
    if (!region || this.current !== 'befriend') return;
    this.mutate((d) => {
      d.progress = freeRegion(d.progress, region);
    });
    this.toHearth();
    this.overlay = 'homecoming';
    this.stack.push(this.make('homecoming', { region, keeper: KEEPER_OF_REGION[region] }));
  }

  closeHomecoming(): void {
    if (this.overlay !== 'homecoming') return;
    this.overlay = null;
    this.stack.pop();
  }

  // ── ending ──────────────────────────────────────────────────────────────────────────────

  /** Mend the ring (warm) or keep the light (cold): record it and read its pages. */
  chooseEnding(choice: EndingChoice): void {
    if (this.current !== 'ending') return;
    this.mutate((d) => {
      d.progress = chooseEnding(d.progress, choice);
    });
    this.playChapter(choice);
  }

  /** "Turn back the page": reopen the choice. */
  turnBackPage(): void {
    if (this.save.get().progress.ending === null) return;
    this.mutate((d) => {
      d.progress = turnBackPage(d.progress);
    });
    this.go('ending', {});
  }

  // ── time ────────────────────────────────────────────────────────────────────────────────

  /** Call once per update with the frame's dt (seconds). Counts play time outside the title. */
  tick(dt: number): void {
    if (this.current === null || this.current === 'title') return;
    this.pendingMs += dt * 1000;
    this.sinceCommit += dt;
    if (this.sinceCommit >= COMMIT_EVERY) this.commit();
  }

  /** Write pending play time and flush (tab hidden, scene change). */
  commit(): void {
    this.sinceCommit = 0;
    if (this.pendingMs >= 1) {
      const ms = Math.round(this.pendingMs);
      this.pendingMs = 0;
      this.save.update((d) => {
        d.progress = addPlayTime(d.progress, ms);
      });
    }
    this.save.flush();
  }

  // ── dev ─────────────────────────────────────────────────────────────────────────────────

  /** Dev routes (`?scene=`): jump straight to a scene with explicit params. */
  jump<K extends SceneName>(name: K, params: SceneParams[K]): void {
    if (name === 'expedition') this.expedition = params as SceneParams['expedition'];
    if (name === 'befriend') this.befriending = (params as SceneParams['befriend']).region;
    if (name === 'story') this.chapter = (params as SceneParams['story']).chapter;
    this.go(name, params);
  }

  // ── internals ───────────────────────────────────────────────────────────────────────────

  private playChapter(chapter: StoryChapter): void {
    this.chapter = chapter;
    this.go('story', { chapter });
  }

  private mutate(fn: (draft: SaveData) => undefined): void {
    this.save.update(fn);
  }

  /** Replace everything on the stack with one scene, then save. */
  private go<K extends SceneName>(name: K, params: SceneParams[K]): void {
    const prev = this.current;
    this.current = name;
    this.overlay = null;
    if (name !== 'story') this.chapter = null;
    this.stack.clear();
    this.stack.push(this.make(name, params));
    this.commit();
    for (const fn of this.listeners) fn(name, prev);
  }
}
