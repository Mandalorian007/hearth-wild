import { describe, expect, it } from 'vitest';
import { TRAVELLER } from '../../content/blessings';
import { ALL_STAGES, STAGES } from '../../content/regions';
import { MOVE_RULES, WARDEN_DEFS, type WardenId } from '../../content/wardens';
import { campaignKits } from '../campaign';
import type { DestinationId } from '../types';
import { REGIONS } from '../types';
import { BOT_PROFILES, type BotOptions, botInput, createBot } from './bot';
import { addHazard } from './core';
import { hollowsLeft, type WardenGuard, wardenGuard, wardenPhase, wardenPhases } from './facts';
import { createCombat, stepCombat } from './sim';
import { dummy, ofType, run, setup } from './testkit';
import type { OpenCause } from './types';

/**
 * How long a Warden takes, what it costs, and what the HUD may say about it.
 * Each fight is the last stage of its road, played with the kit the hearth really gives
 * (`campaignKits()`) and a full level-1 pack of four berries.
 */
const KITS = campaignKits();
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const ROAD: DestinationId[] = [...REGIONS, 'ringworks'];
const PACK = 4;

interface Fight {
  /** Seconds from the Warden rising to its ring breaking (0 if it never broke). */
  seconds: number;
  /** Flame lost while the Warden stood, and berries eaten in the stage. */
  lost: number;
  eaten: number;
  fell: boolean;
  maxFlame: number;
  /** Every guard state seen, and whether the guard fell in a step that began and ended closed. */
  guards: Set<WardenGuard>;
  hurtWhileClosed: boolean;
  phasesSeen: number;
  /** What opened the guard, counted; Hollows called back; rings cracked by their own blessing. */
  causes: Partial<Record<OpenCause, number>>;
  called: number;
  ringsAnswered: number;
}

function fight(to: DestinationId, seed: number, profile: BotOptions): Fight {
  const stage = STAGES[to][STAGES[to].length - 1]!;
  const s = createCombat(stage, { ...KITS[to], berries: PACK, tonics: 0 }, seed);
  const bot = createBot(seed, profile);
  const out: Fight = {
    seconds: 0,
    lost: 0,
    eaten: 0,
    fell: false,
    maxFlame: s.traveller.maxFlame,
    guards: new Set(),
    hurtWhileClosed: false,
    phasesSeen: 0,
    causes: {},
    called: 0,
    ringsAnswered: 0,
  };
  let rose = -1;
  let taken = 0;
  while (s.time < 300 && s.status !== 'left' && s.status !== 'fell' && s.status !== 'choice') {
    const before = wardenGuard(s);
    const w = s.hollows.find((h) => h.boss);
    const hp = w?.hp ?? 0;
    if (w && rose < 0) {
      rose = s.time;
      taken = s.traveller.damageTaken;
    }
    out.guards.add(before);
    out.phasesSeen = Math.max(out.phasesSeen, wardenPhase(s));
    if (w) expect(wardenPhases(s)).toBe(w.boss!.phases);
    for (const e of stepCombat(s, botInput(bot, s), 1 / 30)) {
      if (e.type === 'wardenOpened') out.causes[e.cause] = (out.causes[e.cause] ?? 0) + 1;
      if (e.type === 'companionCalled') out.called++;
      if (e.type === 'ringAnswered') out.ringsAnswered++;
      if (e.type !== 'wardenBroken') continue;
      out.seconds = s.time - rose;
      out.lost = s.traveller.damageTaken - taken;
    }
    // A step that cracks the last shell layer may also land a burn tick: that step ends open.
    if (w && w.hp < hp && before !== 'open' && wardenGuard(s) === before)
      out.hurtWhileClosed = true;
  }
  out.guards.add(wardenGuard(s));
  out.fell = s.status === 'fell';
  if (out.fell) out.lost = s.traveller.damageTaken - taken;
  out.eaten = PACK - s.traveller.berries;
  return out;
}

function wardenOf(to: DestinationId): WardenId {
  for (const e of STAGES[to][STAGES[to].length - 1]!.encounters) if (e.warden) return e.warden;
  throw new Error(`no Warden on ${to}`);
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const fights = (to: DestinationId, profile: BotOptions) =>
  SEEDS.map((seed) => fight(to, seed, profile));

describe.each(ROAD)('the Warden of %s', (to) => {
  const careful = fights(to, BOT_PROFILES.careful);
  const reflex = fights(to, BOT_PROFILES.reflex);
  const standard = fights(to, BOT_PROFILES.standard);
  const careless = fights(to, BOT_PROFILES.careless);
  const first = to === 'highDraught';

  it('is a duel of the length D-049 asks for', () => {
    for (const f of [...careful, ...standard]) expect(f.fell).toBe(false);
    const std = mean(standard.map((f) => f.seconds));
    const care = mean(careful.map((f) => f.seconds));
    // The first Warden: 45 to 70 s for the standard bot, 35 to 50 s for the careful one.
    // Later Wardens: 60 to 90 s for the standard bot; the careful one is never slower.
    expect(std).toBeGreaterThanOrEqual(first ? 45 : 60);
    expect(std).toBeLessThanOrEqual(first ? 70 : 90);
    expect(care).toBeGreaterThanOrEqual(first ? 35 : 50);
    expect(care).toBeLessThanOrEqual(first ? 50 : 80);
    expect(care).toBeLessThanOrEqual(std);
    // No seed is a wall, and none is over before the phases were seen.
    for (const f of standard) {
      expect(f.seconds).toBeGreaterThanOrEqual(first ? 36 : 50);
      expect(f.seconds).toBeLessThanOrEqual(first ? 75 : 110);
    }
  });

  it('cannot be run down: holding Strike alone is slow and hurt at first, and falls after', () => {
    const std = mean(standard.map((f) => f.seconds));
    if (first) {
      // The first Warden forgives: it tires, so the careless player wins, slowly and hurt.
      for (const f of careless) {
        expect(f.fell).toBe(false);
        expect(f.seconds).toBeGreaterThan(std);
        expect(f.eaten).toBe(PACK);
      }
    } else {
      for (const f of careless) expect(f.fell).toBe(true);
    }
  });

  it('leaves the pack alone when every telegraph is dodged', () => {
    // A clean fight costs next to nothing, whether or not the player watches the ground.
    for (const f of [...careful, ...reflex]) {
      expect(f.fell).toBe(false);
      expect(f.eaten).toBe(0);
      // One seed may take one blow (the fight is not the same float for float on every machine:
      // Linux CI saw 27 of 140 where macOS sees under 21), so each fight has a loose bound...
      expect(f.lost).toBeLessThanOrEqual(0.3 * f.maxFlame);
    }
    // ...and the claim itself is held on the mean over the seeds.
    for (const list of [careful, reflex]) {
      expect(mean(list.map((f) => f.lost / f.maxFlame))).toBeLessThanOrEqual(0.15);
    }
    // The competent novice keeps half the pack on the first Warden, and some on every other.
    for (const f of standard) {
      expect(f.fell).toBe(false);
      expect(PACK - f.eaten).toBeGreaterThanOrEqual(first ? 2 : 1);
    }
  });

  it('its Hollow is part of the duel: the bots turn the Warden’s blows on it', () => {
    const seen = (list: Fight[], cause: OpenCause) =>
      list.reduce((n, f) => n + (f.causes[cause] ?? 0), 0);
    // Lured into the telegraph, the Hollow is thrown and the guard opens wide: on every road.
    expect(seen(standard, 'caught') + seen(careful, 'caught')).toBeGreaterThanOrEqual(SEEDS.length);
    // Luring is a choice, never the only way in: stepping out still opens most guards.
    expect(seen(standard, 'step')).toBeGreaterThan(seen(standard, 'caught'));
    // Each element's own trick is one the bots really use.
    if (to === 'greenwake') expect(seen(standard, 'snag')).toBeGreaterThanOrEqual(SEEDS.length);
    if (to === 'lowFens') expect(seen(careful, 'drown')).toBeGreaterThanOrEqual(3);
    if (to === 'shalefall') expect(seen(standard, 'boulder')).toBeGreaterThanOrEqual(SEEDS.length);
    if (to === 'ringworks') {
      const rings = mean(standard.map((f) => f.ringsAnswered));
      expect(rings).toBeGreaterThanOrEqual(1);
    }
    // Called back at a round change at most twice a fight: never without end.
    for (const f of [...careful, ...standard, ...careless]) expect(f.called).toBeLessThanOrEqual(2);
  });

  it('is not trivial: ignoring the telegraphs costs dearly', () => {
    const lost = mean(careless.map((f) => f.lost / f.maxFlame));
    const falls = careless.filter((f) => f.fell).length;
    // Past the first Warden, a player who never dodges falls or loses over half the lantern.
    if (first) expect(lost).toBeGreaterThanOrEqual(0.5);
    else expect(falls).toBe(SEEDS.length);
    expect(mean(careless.map((f) => f.eaten))).toBeGreaterThan(mean(careful.map((f) => f.eaten)));
  });

  it('says truly when its guard can be hurt, and which phase it is in', () => {
    for (const f of [...careful, ...standard]) {
      expect(f.hurtWhileClosed).toBe(false);
      expect(f.guards.has('absent')).toBe(true);
      expect(f.guards.has('open')).toBe(true);
      expect(f.guards.has('down')).toBe(true);
      expect(f.phasesSeen).toBe(WARDEN_DEFS[wardenOf(to)].phases.length);
    }
    const seen = new Set(careful.flatMap((f) => [...f.guards]));
    // Every guard is closed until it is opened; only Cairn and the Ringwright raise the
    // stone shell, and only Sluice and the Ringwright light a cold wick.
    expect(seen.has('closed')).toBe(true);
    expect(seen.has('shell')).toBe(to === 'shalefall' || to === 'ringworks');
    if (to !== 'lowFens' && to !== 'ringworks') expect(seen.has('wick')).toBe(false);
  });
});

describe('Hollows left to break', () => {
  it.each(ALL_STAGES.map((st) => [st.id, st] as const))('only ever falls on %s', (_id, stage) => {
    let total = 0;
    for (const e of stage.encounters) {
      if (!e.warden) for (const w of e.waves) total += w.length;
    }
    for (const seed of [1, 2, 3]) {
      const s = createCombat(stage, KITS[stage.destination], seed);
      const bot = createBot(seed);
      let last = hollowsLeft(s);
      expect(last).toBe(total);
      while (s.time < 420 && s.status !== 'left' && s.status !== 'fell' && s.status !== 'choice') {
        stepCombat(s, botInput(bot, s), 1 / 30);
        const now = hollowsLeft(s);
        expect(now).toBeLessThanOrEqual(last);
        expect(now).toBeGreaterThanOrEqual(0);
        last = now;
      }
      expect(s.status).not.toBe('fell');
      expect(last).toBe(0);
    }
  });

  it('counts waves that have not risen, where the old count rose with each wave', () => {
    const stage = ALL_STAGES.find((st) => st.encounters.some((e) => e.waves.length > 1))!;
    const s = createCombat(stage, KITS[stage.destination], 1);
    const bot = createBot(1);
    let rose = false;
    let before = s.objective.left;
    while (s.time < 420 && s.status === 'active') {
      stepCombat(s, botInput(bot, s), 1 / 30);
      if (s.objective.left > before && before > 0) rose = true;
      before = s.objective.left;
      expect(hollowsLeft(s)).toBeGreaterThanOrEqual(s.objective.left);
    }
    expect(rose).toBe(true);
  });
});

describe('thorns are fair', () => {
  const thorns = (s: ReturnType<typeof setup>, dx: number) => {
    const t = s.traveller;
    const hz = addHazard(s, 'thorns', { kind: 'circle', x: t.x + dx, y: t.y, r: 60 }, 30);
    hz.hold = MOVE_RULES.rootPatches.hold;
    return hz;
  };

  it('a strike never steps the traveller onto thorns', () => {
    const s = setup();
    dummy(s, TRAVELLER.strikeReach + 28 + 80);
    thorns(s, 80);
    const x = s.traveller.x;
    const ev = run(s, 0.4, { strike: true });
    expect(s.traveller.x).toBeCloseTo(x, 3);
    expect(s.traveller.rooted).toBe(0);
    expect(ofType(ev, 'status')).toHaveLength(0);
    // Without the thorns the same swing steps in (mechanics.test.ts).
  });

  it('a sidestep tears free of thorns', () => {
    const s = setup();
    thorns(s, 0);
    const ev = run(s, 0.1);
    expect(ofType(ev, 'status')[0]).toMatchObject({ target: 'traveller', status: 'rooted' });
    expect(s.traveller.rooted).toBeGreaterThan(0);
    const x = s.traveller.x;
    run(s, 0.1, { moveX: 1 });
    expect(s.traveller.x).toBeCloseTo(x, 3);
    const out = run(s, 0.3, { moveX: 1 }, { sidestep: true });
    expect(ofType(out, 'sidestep')).toHaveLength(1);
    expect(s.traveller.rooted).toBe(0);
    expect(s.traveller.x).toBeGreaterThan(x + 100);
  });
});
