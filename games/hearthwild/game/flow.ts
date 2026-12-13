/**
 * The flow (contracts C6 and C9): the one place that changes scenes and writes the save.
 *
 *   title → story(prologue) → hearth(tutorial) → map
 *     → story(chapter.<region>, once) → expedition(dest, stage 1..n) → befriend
 *     → hearth + homecoming → story(turn.<region>, once) → …
 *     → story(ringworks, once) → expedition(ringworks, 1..2) → ending (the last page)
 *     → story(mend | keep) → story(credits, once) → hearth + homecoming
 *
 * Scenes never touch the scene stack or `save.update` for progress: they call a flow method and
 * the flow decides what comes next from the pure rules in `rules/progress.ts`. Every transition
 * commits play time and flushes the save. Generic over the scene type so tests can drive it
 * against a fake stack with plain objects.
 *
 * An expedition is a run (C9): each stage hands over its loot, Light and what is left of the
 * flame and the pack; the flow banks them in the save and carries flame and food into the next
 * stage. However the run ends (a keeper befriended, a fall, a walk home) the traveller comes
 * home: the run is applied to the hearth (`game/run.ts`, before the hearth scene is made, so it
 * loads the hearth as it now stands) and the homecoming page opens over it.
 */

import { chapterSequence, turnSequence } from '../content/lines/story';
import { addKeeper, type HearthState } from '../rules/hearth';
import {
  addPlayTime,
  chooseEnding,
  completeStage,
  completeTutorial,
  type EndingChoice,
  freeRegion,
  hasBeat,
  isCleared,
  isFreed,
  isUnlocked,
  markBeat,
  recordFall,
  resumePoint,
  stageCheckpoint,
  stageCount,
  stagesCleared,
  turnBackPage,
} from '../rules/progress';
import {
  type DestinationId,
  type ExpeditionKit,
  KEEPER_OF_REGION,
  type KeeperId,
  type RegionId,
} from '../rules/types';
import { hearthFrom, kitFromSave } from './kit';
import {
  applyHomecoming,
  bankStage,
  type Carry,
  type HomecomingKind,
  type HomecomingResult,
  newRun,
  type StageResult,
} from './run';
import { hasProgress, newStoryData, type SaveData } from './save';

export type { Carry, HomecomingKind, HomecomingResult, StageResult } from './run';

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

/**
 * A chapter id from `content/lines/story.ts`: `prologue`, `chapter.<region>`, `turn.<region>`,
 * `ringworks`, `mend`, `keep`, `credits` (any string is accepted). A chapter that has been read
 * or skipped is a beat of the same name in the progress.
 */
export type StoryChapter = 'prologue' | 'mend' | 'keep' | 'ringworks' | 'credits' | (string & {});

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
  /**
   * `mended`: the Warden's ground as it stands after the Warden fell (blight gone, nothing left
   * to fight), opened straight on the befriending. The flow opens it for a keeper left waiting.
   */
  expedition: { destination: DestinationId; stage: number; mended?: boolean };
  befriend: { region: RegionId; keeper: KeeperId };
  /**
   * Pushed over the hearth whenever the traveller comes home. `keeper` is the keeper who came
   * with them (null after a fall, a walk home or the Ringworks); `region` is where they were
   * (null for the Ringworks). The page itself reads `flow.homecoming()`.
   */
  homecoming: { region: RegionId | null; keeper: KeeperId | null };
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
  /** What happens when the chapter being read as a scene of its own is closed. */
  private after: (() => void) | null = null;
  private result: HomecomingResult | null = null;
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
    const data = this.save.get();
    if (!this.canContinue || resumePoint(data.progress) === 'prologue') {
      this.playChapter('prologue');
    } else {
      // A run still banked means the book was closed on the road: the traveller walks home.
      this.arriveHome();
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

  /** The reader calls this after the last page (or a skip). The chapter is not shown again. */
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
    if (this.current !== 'story') return;
    const next = this.after;
    this.after = null;
    if (next) next();
    else this.toHearth();
  }

  // ── hearth and map ──────────────────────────────────────────────────────────────────────

  toHearth(woke = false): void {
    this.expedition = null;
    this.befriending = null;
    this.seatKeepers();
    this.go('hearth', { tutorial: !this.save.get().progress.tutorialDone, woke });
  }

  /**
   * A thing said once in a story has been said (a free-form beat id, kept in the progress):
   * a scene asks `hasBeat` before it says it again.
   */
  markSaid(beat: string): void {
    this.mutate((d) => {
      d.progress = markBeat(d.progress, beat);
    });
  }

  completeTutorial(): void {
    this.mutate((d) => {
      d.progress = completeTutorial(d.progress);
    });
    this.commit();
  }

  /**
   * The hearth's state as it was last saved: the hearth rules' `HearthState`, or null when
   * nothing is saved yet (null = new: make one with `createHearth(seed)`).
   */
  hearthState(): unknown {
    return this.save.get().hearth;
  }

  /** The hearth hands over its `HearthState` to be saved (call on every change worth keeping). */
  saveHearth(hearth: unknown): void {
    this.mutate((d) => {
      d.hearth = hearth as HearthState | null;
    });
  }

  /** A copy of the saved hearth to read from (a new hearth when none is saved). */
  hearth(): HearthState {
    return hearthFrom(this.save.get().hearth);
  }

  openMap(): void {
    if (this.current === 'hearth') this.go('map', {});
  }

  closeMap(): void {
    if (this.current === 'map') this.toHearth();
  }

  canEmbark(destination: DestinationId): boolean {
    const p = this.save.get().progress;
    if (!isUnlocked(p, destination)) return false;
    // The Ringworks is walked once. Cleared, the road leads to the last page until it is chosen.
    return !(destination === 'ringworks' && isCleared(p, 'ringworks') && p.ending !== null);
  }

  /**
   * Set out for `destination`. False (and nothing happens) if the road does not go there.
   * The first time, the destination's chapter page is read first (`chapter.<region>`, or
   * `ringworks`). A region starts at its checkpoint stage; a region whose Warden is broken but
   * whose keeper is not home yet goes straight to the keeper; a freed region is walked again
   * from its first stage; the cleared Ringworks opens the last page.
   */
  embark(destination: DestinationId): boolean {
    if (!this.canEmbark(destination)) return false;
    const p = this.save.get().progress;
    if (destination === 'ringworks' && isCleared(p, 'ringworks')) {
      this.go('ending', {});
      return true;
    }
    const chapter = destination === 'ringworks' ? 'ringworks' : chapterSequence(destination);
    const firstTime = destination === 'ringworks' || !isFreed(p, destination);
    if (firstTime && !hasBeat(p, chapter))
      this.playChapter(chapter, () => this.setOut(destination));
    else this.setOut(destination);
    return true;
  }

  // ── expedition (contract C9) ────────────────────────────────────────────────────────────

  /**
   * What the expedition scene starts a stage with: the kit from the hearth (flame, staff,
   * blessings, pack) and, from the second stage of a run on, the flame and food the last stage
   * ended with (`carry`; null on the first stage: start with the kit's full flame and pack).
   */
  expeditionRun(): { kit: ExpeditionKit; carry: Carry | null } {
    const data = this.save.get();
    const carry = data.run?.carry;
    return { kit: kitFromSave(data.hearth, data.progress), carry: carry ? { ...carry } : null };
  }

  /**
   * The current stage is cleared. `result` is this stage's loot and Light (banked for the
   * homecoming) and what is left of the flame and the pack (carried into the next stage).
   * Then: the next stage, the befriending, home (a freed region walked again), or the ending.
   */
  stageCleared(result?: StageResult): void {
    const ex = this.expedition;
    if (!ex || this.current !== 'expedition') return;
    this.mutate((d) => {
      d.run = bankStage(d.run ?? newRun(ex.destination), result);
      if (ex.stage > stagesCleared(d.progress, ex.destination)) {
        d.progress = completeStage(d.progress, ex.destination).progress;
      }
    });
    if (ex.stage < stageCount(ex.destination)) {
      this.expedition = { destination: ex.destination, stage: ex.stage + 1 };
      this.go('expedition', this.expedition);
    } else if (ex.destination === 'ringworks') {
      this.expedition = null;
      this.go('ending', {});
    } else if (isFreed(this.save.get().progress, ex.destination)) {
      this.comeHome('home');
    } else {
      this.expedition = null;
      this.befriending = ex.destination;
      this.go('befriend', { region: ex.destination, keeper: KEEPER_OF_REGION[ex.destination] });
    }
  }

  /** This stage is a region's last and its keeper is still to befriend: `wardenFell` would say yes. */
  creatureWaits(): boolean {
    const ex = this.expedition;
    if (!ex || this.current !== 'expedition') return false;
    if (ex.destination === 'ringworks' || ex.stage < stageCount(ex.destination)) return false;
    return !isFreed(this.save.get().progress, ex.destination);
  }

  /**
   * The Warden fell and its creature is about to step out of the ring, on the same ground
   * (D-064: no scene change, no page between). Banks the stage as `stageCleared` does. True
   * when a befriending follows here: the flow's state becomes `befriend` and the scene that
   * called stays on the stack, hosting it; `finishBefriend` and `retreat` then work as they do
   * for a keeper left waiting. False (and nothing is done) when this is not a region's last
   * stage with a keeper still to befriend: the scene goes on to `stageCleared` as before.
   */
  wardenFell(result?: StageResult): boolean {
    const ex = this.expedition;
    if (!ex || ex.destination === 'ringworks' || !this.creatureWaits()) return false;
    this.mutate((d) => {
      d.run = bankStage(d.run ?? newRun(ex.destination), result);
      if (ex.stage > stagesCleared(d.progress, ex.destination)) {
        d.progress = completeStage(d.progress, ex.destination).progress;
      }
    });
    this.expedition = null;
    this.befriending = ex.destination;
    this.current = 'befriend';
    this.commit();
    for (const fn of this.listeners) fn(this.current, 'expedition');
    return true;
  }

  /**
   * The lantern guttered: the traveller wakes at the hearth one day later. Cleared stages stay
   * cleared and everything gathered is kept; only the food eaten is gone.
   */
  fall(result?: StageResult): void {
    const ex = this.expedition;
    if (!ex || this.current !== 'expedition') return;
    this.mutate((d) => {
      d.run = bankStage(d.run ?? newRun(ex.destination), result);
      d.progress = recordFall(d.progress);
    });
    this.comeHome('fell');
  }

  /** Walk home early (pause menu), from a stage or from the keeper's meadow. Keeps what is carried. */
  retreat(result?: StageResult): void {
    const ex = this.expedition;
    if (this.current === 'expedition' && ex) {
      this.mutate((d) => {
        d.run = bankStage(d.run ?? newRun(ex.destination), result);
      });
      this.comeHome('retreat');
    } else if (this.current === 'befriend') {
      this.comeHome('retreat');
    }
  }

  // ── befriend and homecoming ─────────────────────────────────────────────────────────────

  /** The meadow may show and spend pack berries: `finishBefriend` takes them from the pack. */
  readonly chargesMeadowBerries = true;

  /** Berries in the pack on the road right now: what the last stage left, or what the kit holds. */
  berries(): number {
    const data = this.save.get();
    const carried = data.run?.carry?.berries;
    return Math.max(0, Math.floor(carried ?? kitFromSave(data.hearth, data.progress).berries));
  }

  /**
   * The keeper trusts the player: the region is free and everyone goes home. `berriesSpent` is
   * what the meadow offered (`rules/befriend`): it comes out of the pack the traveller carries,
   * as far as the pack goes; past that the meadow's own bush paid, which is free, so an attempt
   * can always start. The homecoming puts that many berries fewer back on the shelf.
   */
  finishBefriend(result?: { berriesSpent: number }): void {
    const region = this.befriending;
    if (!region || this.current !== 'befriend') return;
    const spent = Math.min(this.berries(), Math.max(0, Math.floor(result?.berriesSpent ?? 0)));
    this.mutate((d) => {
      if (spent > 0) {
        // Straight to a waiting keeper there is no carry yet: the pack is as it left the hearth.
        const kit = d.run?.carry ? null : kitFromSave(d.hearth, d.progress);
        const carry: Carry = d.run?.carry
          ? { ...d.run.carry }
          : { flame: kit?.maxFlame ?? 0, berries: kit?.berries ?? 0, tonics: kit?.tonics ?? 0 };
        carry.berries -= spent;
        d.run = { ...(d.run ?? newRun(region)), carry };
      }
      d.progress = freeRegion(d.progress, region);
    });
    this.comeHome('keeper', KEEPER_OF_REGION[region]);
  }

  /** What the open homecoming page shows (null when none is open). */
  homecoming(): HomecomingResult | null {
    return this.result;
  }

  /** Close the homecoming page. After a new keeper, the story turns (`turn.<region>`, once). */
  closeHomecoming(): void {
    if (this.overlay !== 'homecoming') return;
    const result = this.result;
    this.overlay = null;
    this.result = null;
    this.stack.pop();
    if (result?.keeper && result.destination !== 'ringworks') {
      const turn = turnSequence(result.destination);
      if (turn && !hasBeat(this.save.get().progress, turn)) this.showStory(turn);
    }
  }

  // ── ending ──────────────────────────────────────────────────────────────────────────────

  /**
   * Mend the ring (warm) or keep the light (cold): record it and read its pages, then the
   * credits (once), then home.
   */
  chooseEnding(choice: EndingChoice): void {
    if (this.current !== 'ending') return;
    this.mutate((d) => {
      d.progress = chooseEnding(d.progress, choice);
    });
    this.playChapter(choice, () => {
      if (hasBeat(this.save.get().progress, 'credits')) this.arriveHome();
      else this.playChapter('credits', () => this.arriveHome());
    });
  }

  /** Leave the last page without choosing: home (with the run's homecoming, if one is banked). */
  leaveEnding(): void {
    if (this.current === 'ending') this.arriveHome();
  }

  /** "Turn back the page": reopen the choice. */
  turnBackPage(): void {
    if (this.save.get().progress.ending === null) return;
    this.mutate((d) => {
      d.progress = turnBackPage(d.progress);
    });
    this.go('ending', {});
  }

  /**
   * "Read the ending again": the pages of the ending that was chosen, over wherever the reader
   * is, and back there after the last one. The choice is not reopened and nothing is unsaid.
   */
  readEnding(): boolean {
    const ending = this.save.get().progress.ending;
    if (ending === null || this.overlay) return false;
    this.showStory(ending);
    return true;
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
    if (name === 'homecoming') {
      // Shown as it is in play: a run comes home (with the keeper, when one is named).
      const p = params as SceneParams['homecoming'];
      this.befriending = p.region;
      this.comeHome(p.keeper ? 'keeper' : 'retreat', p.keeper);
      return;
    }
    if (name === 'expedition') {
      const ex = params as SceneParams['expedition'];
      this.expedition = ex;
      this.mutate((d) => {
        d.run = newRun(ex.destination);
      });
    }
    if (name === 'befriend') this.befriending = (params as SceneParams['befriend']).region;
    if (name === 'story') this.chapter = (params as SceneParams['story']).chapter;
    this.go(name, params);
  }

  // ── internals ───────────────────────────────────────────────────────────────────────────

  /** Read `chapter` as a scene of its own; `after` runs when it is closed (default: the hearth). */
  private playChapter(chapter: StoryChapter, after: (() => void) | null = null): void {
    this.chapter = chapter;
    this.go('story', { chapter });
    this.after = after;
  }

  /** Start the run: the road, or the keeper still waiting past a broken Warden. */
  private setOut(destination: DestinationId): void {
    const p = this.save.get().progress;
    this.mutate((d) => {
      d.run = newRun(destination);
    });
    if (destination !== 'ringworks' && isCleared(p, destination) && !isFreed(p, destination)) {
      this.expedition = null;
      this.befriending = destination;
      this.go('befriend', { region: destination, keeper: KEEPER_OF_REGION[destination] });
      return;
    }
    const again = destination !== 'ringworks' && isFreed(p, destination);
    this.expedition = { destination, stage: again ? 1 : stageCheckpoint(p, destination) };
    this.go('expedition', this.expedition);
  }

  /** To the hearth; a run still banked comes home with the traveller first. */
  private arriveHome(): void {
    const { run, progress } = this.save.get();
    if (run) this.comeHome(isCleared(progress, run.destination) ? 'home' : 'retreat');
    else this.toHearth();
  }

  /**
   * The traveller comes home: apply the banked run to the saved hearth (pack, Light and loot,
   * the days away, then the new keeper), open the hearth as it now stands, and put the
   * homecoming page over it.
   */
  private comeHome(kind: HomecomingKind, keeper: KeeperId | null = null): void {
    const data = this.save.get();
    const destination: DestinationId =
      data.run?.destination ?? this.expedition?.destination ?? this.befriending ?? 'highDraught';
    const state = hearthFrom(data.hearth);
    const result = applyHomecoming(
      state,
      data.progress,
      data.run ?? newRun(destination),
      kind,
      keeper,
    );
    this.mutate((d) => {
      d.hearth = state;
      d.run = null;
    });
    this.toHearth(result.kind === 'fell');
    this.result = result;
    this.overlay = 'homecoming';
    this.stack.push(
      this.make('homecoming', {
        region: destination === 'ringworks' ? null : destination,
        keeper: result.keeper,
      }),
    );
  }

  /**
   * Every befriended keeper lives at the hearth. The homecoming seats a new keeper
   * (`applyHomecoming`); this is the repair for a save where the two disagree (an old save, a
   * dev jump), done here so the hearth scene always loads a hearth that matches the story.
   */
  private seatKeepers(): void {
    const data = this.save.get();
    const befriended = data.progress.befriended;
    if (befriended.length === 0) return;
    const state = hearthFrom(data.hearth);
    let seated = false;
    for (const id of befriended) {
      if (state.keepers.some((k) => k.id === id)) continue;
      if (addKeeper(state, id).ok) seated = true;
    }
    if (seated)
      this.mutate((d) => {
        d.hearth = state;
      });
  }

  private mutate(fn: (draft: SaveData) => undefined): void {
    this.save.update(fn);
  }

  /** Replace everything on the stack with one scene, then save. */
  private go<K extends SceneName>(name: K, params: SceneParams[K]): void {
    const prev = this.current;
    this.current = name;
    this.overlay = null;
    this.result = null;
    this.after = null;
    if (name !== 'story') this.chapter = null;
    this.stack.clear();
    this.stack.push(this.make(name, params));
    this.commit();
    for (const fn of this.listeners) fn(name, prev);
  }
}
