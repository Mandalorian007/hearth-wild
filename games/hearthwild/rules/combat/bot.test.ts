import { describe, expect, it } from 'vitest';
import { TRAVELLER } from '../../content/blessings';
import { HOLLOW_DEFS, isFirstGlade } from '../../content/enemies';
import { isCombatLine } from '../../content/lines/combat';
import { ALL_STAGES, STAGES } from '../../content/regions';
import { WARDEN_DEFS } from '../../content/wardens';
import { campaignKits } from '../campaign';
import type { DestinationId } from '../types';
import { REGIONS } from '../types';
import { runExpedition, runStage, type StageResult } from './bot';
import { createCombat, NO_INPUT, stepCombat } from './sim';
import { playWithBot } from './testkit';

/**
 * The balance contract. The bot is a competent but imperfect player (it reacts after 0.32 s
 * and misreads a quarter of telegraphs); the kit is the one an attentive player really owns
 * when they first reach each region: `campaignKits()` plays the hearth to find out.
 */
const EXPECTED_KIT = campaignKits();
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const DESTINATIONS: DestinationId[] = [...REGIONS, 'ringworks'];
/** A stage should take about a minute: never a blink, never a slog. */
const STAGE_SECONDS: [number, number] = [25, 100];
/** A Warden's glade holds a duel of 45 to 90 s (D-049) on top of the walk and its guards. */
const WARDEN_STAGE_SECONDS = 140;
/** Flame left when the way opens, as a share of the lantern: worst seed, and the mean. */
const WORST_FLAME = 0.4;
const MEAN_FLAME = 0.6;
/** Stages that begin behind a shut gate: a traveller who stands at the start is never reached. */
const SHUT_IN: readonly string[] = ['greenwake-1', 'cinderSteps-2'];

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const sum = (rs: StageResult[], f: (r: StageResult) => number) => rs.reduce((a, r) => a + f(r), 0);

describe.each(ALL_STAGES.map((st) => [st.id, st] as const))('the bot on %s', (_id, stage) => {
  const kit = EXPECTED_KIT[stage.destination];
  const runs = SEEDS.map((seed) => runStage(stage, kit, seed));

  it('wins on every seed with the expected kit', () => {
    for (const r of runs) {
      expect(r.won).toBe(true);
      expect(r.status).toBe(stage.id === 'ringworks-2' ? 'choice' : 'left');
      expect(r.time).toBeGreaterThanOrEqual(STAGE_SECONDS[0]);
      const duel = stage.encounters.some((e) => e.warden);
      expect(r.time).toBeLessThanOrEqual(duel ? WARDEN_STAGE_SECONDS : STAGE_SECONDS[1]);
    }
  });

  it('is neither trivial nor brutal', () => {
    // Not brutal: flame to spare on the worst seed, without leaning on the pack.
    for (const r of runs) expect(r.flame).toBeGreaterThanOrEqual(WORST_FLAME * r.maxFlame);
    expect(mean(runs.map((r) => r.flame))).toBeGreaterThanOrEqual(MEAN_FLAME * kit.maxFlame);
    expect(mean(runs.map((r) => kit.berries - r.berries))).toBeLessThanOrEqual(1);
    // Not trivial: the bot gets hit. (Flame alone hides this: each Hollow broken gives some back.)
    // The road's first glade is the exception: it teaches, and a careful player may pass unhurt.
    if (isFirstGlade(stage)) return;
    expect(mean(runs.map((r) => r.damageTaken))).toBeGreaterThan(0);
    expect(runs.filter((r) => r.damageTaken > 0).length).toBeGreaterThanOrEqual(2);
  });

  it('brings home light, and everything there is to gather', () => {
    const nodes: Record<string, number> = {};
    for (const n of stage.nodes) nodes[n.resource] = (nodes[n.resource] ?? 0) + n.amount;
    for (const r of runs) {
      expect(r.light).toBeGreaterThanOrEqual(5);
      expect(r.light).toBeLessThanOrEqual(stage.id === 'ringworks-1' ? 40 : 35);
      expect(r.loot).toEqual(nodes);
    }
  });

  it('is lost by standing still', () => {
    for (const seed of [1, 2, 3]) {
      const r = runStage(stage, kit, seed, { passive: true });
      expect(r.won).toBe(false);
      // The road's first glade teaches: nothing comes hunting a traveller who stands at the
      // start reading (mechanics.test.ts covers standing still inside its fight).
      // And where a shut hedge stands between the start and everything else (the lamp that
      // opens it is taught alone and safe), nothing can come either: walls stop Hollows.
      if (isFirstGlade(stage) || SHUT_IN.includes(stage.id)) {
        expect(r.status).toBe('active');
        continue;
      }
      expect(r.status).toBe('fell');
      expect(r.flame).toBe(0);
      expect(r.time).toBeLessThan(90);
    }
  });

  it('is deterministic: same seed, same fight; another seed, another fight', () => {
    const again = runStage(stage, kit, SEEDS[0]!);
    expect(again.final).toBe(runs[0]!.final);
    expect(runs[1]!.final).not.toBe(runs[0]!.final);
  });
});

describe.each(DESTINATIONS)(
  'an expedition to %s, stage after stage on one lantern',
  (destination) => {
    const kit = EXPECTED_KIT[destination];
    const trips = SEEDS.map((seed) => runExpedition(destination, kit, seed));

    it('is won on every seed', () => {
      for (const trip of trips) {
        expect(trip).toHaveLength(STAGES[destination].length);
        for (const r of trip) expect(r.won).toBe(true);
        const last = trip[trip.length - 1]!;
        expect(last.flame).toBeGreaterThanOrEqual(WORST_FLAME * kit.maxFlame);
      }
    });

    it('costs something: hits taken add up to a fair share of the lantern', () => {
      const hurt = mean(trips.map((trip) => sum(trip, (r) => r.damageTaken)));
      expect(hurt).toBeGreaterThanOrEqual(0.15 * kit.maxFlame);
      expect(hurt).toBeLessThanOrEqual(1.2 * kit.maxFlame);
    });

    it('takes two to three minutes of fighting', () => {
      for (const trip of trips) {
        const seconds = sum(trip, (r) => r.time);
        expect(seconds).toBeGreaterThanOrEqual(destination === 'ringworks' ? 70 : 105);
        expect(seconds).toBeLessThanOrEqual(240);
      }
    });

    it('carries flame and food from stage to stage', () => {
      const trip = trips[0]!;
      for (let i = 1; i < trip.length; i++) {
        expect(trip[i]!.berries).toBeLessThanOrEqual(trip[i - 1]!.berries);
        expect(trip[i]!.tonics).toBeLessThanOrEqual(trip[i - 1]!.tonics);
      }
    });
  },
);

describe('a bot with slower hands (0.45 s reaction, misreads 35%)', () => {
  it('still wins every stage', () => {
    for (const stage of ALL_STAGES) {
      for (const seed of [1, 2, 3]) {
        const r = runStage(stage, EXPECTED_KIT[stage.destination], seed, {
          reaction: 0.45,
          miss: 0.35,
        });
        expect(r.won, `${stage.id} seed ${seed}`).toBe(true);
      }
    }
  });
});

describe('what the bot meets on the way', () => {
  const plays = ALL_STAGES.map((stage) => ({
    stage,
    play: playWithBot(stage, EXPECTED_KIT[stage.destination], 2),
  }));

  it('every attack is telegraphed: 0.5 s or more, 0.9 s or more for heavy ones', () => {
    for (const { stage, play } of plays) {
      expect(play.shortestBasic, stage.id).toBeGreaterThanOrEqual(0.5);
      expect(play.shortestHeavy, stage.id).toBeGreaterThanOrEqual(0.9);
    }
    for (const def of Object.values(HOLLOW_DEFS)) {
      if (def.kind !== 'wick') expect(def.windup).toBeGreaterThanOrEqual(def.heavy ? 0.9 : 0.5);
    }
  });

  it('every line id the rules emit exists in the combat lines', () => {
    for (const { stage, play } of plays) {
      for (const e of play.events) {
        if (e.type === 'say' || e.type === 'hint')
          expect(isCombatLine(e.id), `${stage.id}: ${e.id}`).toBe(true);
      }
      expect(isCombatLine(`objective.${play.s.objective.id}`), play.s.objective.id).toBe(true);
    }
  });

  it('nobody dies: Wardens kneel, companions are stilled, the stage ends with both standing', () => {
    for (const { stage, play } of plays) {
      if (stage.ground === 'glade') continue;
      const warden = play.s.hollows.find((h) => h.boss);
      const companion = play.s.hollows.find((h) => h.companion);
      expect(warden?.state, stage.id).toBe('kneel');
      expect(companion, stage.id).toBeDefined();
      expect(['still', 'warmed']).toContain(companion!.state);
      const names = play.events
        .filter((e) => e.type === 'say')
        .map((e) => (e.type === 'say' ? e.id : ''));
      const id = warden!.boss!.warden;
      expect(names[0]).toBe(`warden.${id}.before`);
      expect(names).toContain(`warden.${id}.after`);
      expect(play.events.filter((e) => e.type === 'wardenPhase')).toHaveLength(
        WARDEN_DEFS[id].phases.length - 1,
      );
      expect(play.events.filter((e) => e.type === 'wardenBroken')).toHaveLength(1);
    }
  });

  it('Cinder Steps ends by giving the ring back; the Ringworks ends in the choice', () => {
    const cinder = plays.find((p) => p.stage.id === 'cinderSteps-3')!.play;
    expect(cinder.sawRingReturn).toBe(true);
    expect(cinder.events.some((e) => e.type === 'ringReturned')).toBe(true);
    expect(cinder.s.hollows.find((h) => h.companion)!.state).toBe('warmed');
    const finale = plays.find((p) => p.stage.id === 'ringworks-2')!.play;
    expect(finale.s.status).toBe('choice');
    expect(finale.events.filter((e) => e.type === 'ringBroken')).toHaveLength(6);
  });

  it('the bot uses what it carries: every blessing in the expected kit gets cast', () => {
    for (const destination of DESTINATIONS) {
      const cast = new Set<string>();
      for (const { stage, play } of plays) {
        if (stage.destination !== destination) continue;
        for (const e of play.events) if (e.type === 'blessingCast') cast.add(e.blessing);
      }
      for (const slot of EXPECTED_KIT[destination].loadout) {
        if (slot) expect(cast.has(slot.blessing), `${destination}: ${slot.blessing}`).toBe(true);
      }
    }
  });
});

describe('stepping', () => {
  const stage = STAGES.lowFens[1]!;
  const kit = EXPECTED_KIT.lowFens;

  it('state is plain data: it survives a JSON round trip mid-fight and plays on identically', () => {
    const a = createCombat(stage, kit, 9);
    const inp = { ...NO_INPUT, moveX: 1, strike: true };
    for (let i = 0; i < 400; i++) stepCombat(a, inp, 1 / 60);
    const b = JSON.parse(JSON.stringify(a)) as typeof a;
    for (let i = 0; i < 400; i++) {
      stepCombat(a, inp, 1 / 60);
      stepCombat(b, inp, 1 / 60);
    }
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    expect(a.hollows.length + a.traveller.light).toBeGreaterThan(0);
  });

  it('a long frame is cut into small steps and clamped, so nothing tunnels', () => {
    const s = createCombat(stage, kit, 9);
    stepCombat(s, { ...NO_INPUT, moveX: 1 }, 5);
    expect(s.time).toBeCloseTo(0.25, 5);
    expect(s.traveller.x - stage.start.x).toBeCloseTo(TRAVELLER.speed * 0.25, 0);
  });

  it('the events array is reused and holds only the last step', () => {
    const s = createCombat(stage, kit, 9);
    const first = stepCombat(s, { ...NO_INPUT, sidestep: true, moveX: 1 }, 1 / 60);
    expect(first.some((e) => e.type === 'sidestep')).toBe(true);
    const second = stepCombat(s, NO_INPUT, 1 / 60);
    expect(second).toBe(first);
    expect(second.some((e) => e.type === 'sidestep')).toBe(false);
  });
});
