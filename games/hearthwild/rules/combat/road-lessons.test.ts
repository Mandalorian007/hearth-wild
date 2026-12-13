import { describe, expect, it } from 'vitest';
import { TRAVELLER } from '../../content/blessings';
import { CHARGER } from '../../content/enemies';
import { STAGES } from '../../content/regions';
import { WARDEN_DEFS, WARDEN_RULES } from '../../content/wardens';
import { campaignKits } from '../campaign';
import type { DestinationId } from '../types';
import { REGIONS } from '../types';
import { BOT_PROFILES, botInput, createBot, runStage } from './bot';
import { hollowBesideWarden, wardenGuard, wardenTired } from './facts';
import { createCombat, NO_INPUT, stepCombat } from './sim';
import { dummy, ofType, run, setup } from './testkit';
import type { CombatEvent, CombatInput, CombatState } from './types';

const KITS = campaignKits();
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const ROAD: DestinationId[] = [...REGIONS, 'ringworks'];
const STEP = 1 / 30;

/** Walk to the nearest Hollow and hold Strike: never sidestep, never eat. */
function standAndStrike(s: CombatState): CombatInput {
  const t = s.traveller;
  let dx = s.stage.exit.x - t.x;
  let dy = s.stage.exit.y - t.y;
  let best = Number.POSITIVE_INFINITY;
  for (const h of s.hollows) {
    if (h.broken || h.state === 'still' || h.state === 'warmed' || h.state === 'kneel') continue;
    const d = Math.hypot(h.x - t.x, h.y - t.y);
    if (d >= best) continue;
    best = d;
    dx = h.x - t.x;
    dy = h.y - t.y;
  }
  if (best === Number.POSITIVE_INFINITY) {
    // Nothing standing: walk on to wake the next encounter (or to the exit).
    for (let i = 0; i < s.encounters.length; i++) {
      if (s.encounters[i]!.state !== 'waiting') continue;
      const def = s.stage.encounters[i]!;
      dx = def.x - t.x;
      dy = def.y - t.y;
      break;
    }
  }
  const d = Math.hypot(dx, dy) || 1;
  const near = best < TRAVELLER.strikeReach;
  return { ...NO_INPUT, moveX: near ? 0 : dx / d, moveY: near ? 0 : dy / d, strike: true };
}

function play(
  to: DestinationId,
  index: number,
  seed: number,
  drive: (s: CombatState) => CombatInput,
): { s: CombatState; events: { e: CombatEvent; at: number }[] } {
  const s = createCombat(STAGES[to][index]!, { ...KITS[to], berries: 4, tonics: 0 }, seed);
  const events: { e: CombatEvent; at: number }[] = [];
  while (s.time < 300 && s.status !== 'left' && s.status !== 'fell' && s.status !== 'choice') {
    for (const e of stepCombat(s, drive(s), STEP)) events.push({ e, at: s.time });
  }
  return { s, events };
}

describe('the road teaches the sidestep before the first Warden tests it', () => {
  it('the stage before Gale ends on one charger, alone', () => {
    const waves = STAGES.highDraught[1]!.encounters.at(-1)!.waves;
    const last = waves.at(-1)!;
    expect(last).toHaveLength(1);
    expect(last[0]!.charger).toBe(true);
    // No other stage before the Warden has one: it is met once, with room to read it.
    const others = STAGES.highDraught.flatMap((st) => st.encounters.flatMap((e) => e.waves.flat()));
    expect(others.filter((sp) => sp.charger)).toHaveLength(1);
  });

  it('its charge is a long heavy frost lane, wound up long enough to read', () => {
    for (const seed of SEEDS) {
      const { events } = play('highDraught', 1, seed, standAndStrike);
      const starts = events.filter((x) => x.e.type === 'telegraphStart' && x.e.attack === 'charge');
      expect(starts.length).toBeGreaterThan(0);
      for (const x of starts) expect(x.e.type === 'telegraphStart' && x.e.heavy).toBe(true);
    }
    expect(CHARGER.windup).toBeGreaterThanOrEqual(1.2);
    expect(CHARGER.length).toBeGreaterThanOrEqual(400);
  });

  it('standing still and holding Strike gets hit by it; stepping out does not', () => {
    // Counted over 48 seeds, not 8: the share is about five in six, and eight seeds swing from
    // 5 to 7 on where a step happened to end a minute earlier (measured 40 and 41 of 48).
    const MANY = 48;
    let stood = 0;
    for (let seed = 1; seed <= MANY; seed++) {
      const { events, s } = play('highDraught', 1, seed, standAndStrike);
      expect(s.status).not.toBe('fell');
      if (events.some((x) => x.e.type === 'hurt' && x.e.source === 'charge')) stood += 1;
    }
    // The lesson lands on nearly everyone who does not step (the lane is aimed at them).
    expect(stood).toBeGreaterThanOrEqual(MANY * 0.75);
    for (const seed of SEEDS) {
      const bot = createBot(seed, BOT_PROFILES.careful);
      const { events, s } = play('highDraught', 1, seed, (st) => botInput(bot, st));
      expect(s.status).toBe('left');
      expect(events.some((x) => x.e.type === 'hurt' && x.e.source === 'charge')).toBe(false);
    }
  });
});

describe.each(ROAD)('the Warden of %s lets its lines be read', (to) => {
  const last = STAGES[to].length - 1;
  const runs = SEEDS.slice(0, 4).map((seed) => {
    const bot = createBot(seed, BOT_PROFILES.standard);
    return play(to, last, seed, (st) => botInput(bot, st));
  });

  it('starts no move while its opening line or a round-change line is up', () => {
    for (const { events } of runs) {
      let quietUntil = -1;
      let rose = false;
      let checked = 0;
      for (const { e, at } of events) {
        if (e.type === 'say' && e.id.endsWith('.before')) {
          rose = true;
          quietUntil = at + WARDEN_RULES.openingQuiet;
        } else if (e.type === 'wardenPhase') {
          // The round-change line is up `lineSeconds`; then about a second more.
          quietUntil = at + (to === 'ringworks' ? WARDEN_RULES.ringQuiet : WARDEN_RULES.phaseQuiet);
        } else if (e.type === 'telegraphStart' && rose && WARDEN_ATTACKS.has(e.attack)) {
          expect(at).toBeGreaterThanOrEqual(quietUntil - STEP);
          checked += 1;
        }
      }
      expect(checked).toBeGreaterThan(0);
    }
    expect(WARDEN_RULES.openingQuiet).toBeGreaterThanOrEqual(2);
    expect(WARDEN_RULES.phaseQuiet - WARDEN_RULES.lineSeconds).toBeGreaterThanOrEqual(1);
    expect(WARDEN_RULES.ringQuiet).toBeGreaterThanOrEqual(WARDEN_RULES.ringLineSeconds);
  });

  it('one frost mark never lands twice, and two blows never land inside the mercy window', () => {
    for (const { events } of runs) {
      const landed = new Set<number>();
      let lastHurt = Number.NEGATIVE_INFINITY;
      for (const { e, at } of events) {
        if (e.type === 'telegraphLand') {
          expect(landed.has(e.id)).toBe(false);
          landed.add(e.id);
        } else if (e.type === 'hurt' && e.source !== 'burning') {
          expect(at - lastHurt).toBeGreaterThanOrEqual(TRAVELLER.hurtMercy - STEP);
          lastHurt = at;
        }
      }
    }
  });

  it('is open only between its moves, and says so truly', () => {
    for (const seed of SEEDS.slice(0, 2)) {
      const s = createCombat(STAGES[to][last]!, { ...KITS[to], berries: 4, tonics: 0 }, seed);
      const bot = createBot(seed, BOT_PROFILES.standard);
      let open = 0;
      let closed = 0;
      while (s.time < 300 && s.status === 'active') {
        stepCombat(s, botInput(bot, s), STEP);
        const w = s.hollows.find((h) => h.boss);
        if (!w?.boss) continue;
        const guard = wardenGuard(s);
        expect(wardenTired(s)).toBe(guard === 'open');
        if (guard === 'open') {
          open += 1;
          // An open Warden is not in the middle of a move, and none of its marks is coming.
          expect(w.boss.move).toBeNull();
          expect(s.telegraphs.some((tg) => tg.owners.includes(w.id))).toBe(false);
        } else if (guard === 'closed') closed += 1;
      }
      expect(open).toBeGreaterThan(0);
      expect(closed).toBeGreaterThan(0);
    }
  });
});

const WARDEN_ATTACKS = new Set<string>([
  'wardenDash',
  'rootPatch',
  'lash',
  'wave',
  'wardenSlam',
  'boulder',
  'flameCone',
  'ember',
  'chain',
  'bolt',
]);

describe('the first Warden', () => {
  it('every dash of Gale costs the same flame: 14 from a 100 lantern', () => {
    const def = WARDEN_DEFS.gale;
    const amounts = new Set<number>();
    for (const seed of SEEDS) {
      const { events } = play('highDraught', 2, seed, standAndStrike);
      for (const { e } of events)
        if (e.type === 'hurt' && e.source === 'wardenDash') amounts.add(e.amount);
    }
    expect([...amounts]).toEqual([Math.round(14 * def.power)]);
    expect(Math.round(14 * def.power)).toBe(14);
  });

  it('stands with two Hollows at most, and its stilled companion steps well aside', () => {
    const stage = STAGES.highDraught[2]!;
    const guards = stage.encounters.find((e) => e.warden)!.waves.flat();
    expect(guards.length).toBeLessThanOrEqual(2);
    let seen = 0;
    for (const seed of SEEDS) {
      for (const drive of [standAndStrike, null]) {
        const bot = createBot(seed, BOT_PROFILES.standard);
        const { events, s } = play('highDraught', 2, seed, drive ?? ((st) => botInput(bot, st)));
        if (!events.some((x) => x.e.type === 'companionStilled')) continue;
        seen += 1;
        const c = s.hollows.find((h) => h.companion)!;
        expect(c.state === 'still' || c.state === 'warmed').toBe(true);
        // It walked well away from where it went down, and stays inside the glade.
        expect(Math.hypot(c.toX - c.fromX, c.toY - c.fromY)).toBeGreaterThan(200);
        expect(c.x).toBeGreaterThan(100);
        expect(c.x).toBeLessThan(stage.width - 100);
        expect(c.y).toBeGreaterThan(100);
        expect(c.y).toBeLessThan(stage.height - 100);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('once stilled, the companion keeps out of the heap for the rest of the fight', () => {
    let seen = 0;
    for (const seed of SEEDS) {
      const s = createCombat(STAGES.highDraught[2]!, { ...KITS.highDraught, berries: 4 }, seed);
      let since = -1;
      let steps = 0;
      let crowded = 0;
      while (s.time < 300 && s.status !== 'cleared' && s.status !== 'fell') {
        stepCombat(s, standAndStrike(s), STEP);
        const c = s.hollows.find((h) => h.companion);
        if (c?.state !== 'still' || s.status !== 'active') continue;
        if (since < 0) since = s.time;
        // Give it the walk aside and a moment to react before counting.
        if (s.time - since < WARDEN_RULES.asideSeconds + 1) continue;
        steps += 1;
        const t = s.traveller;
        if (Math.hypot(c.x - t.x, c.y - t.y) < 200) crowded += 1;
      }
      if (steps < 30) continue;
      seen += 1;
      // The traveller walks faster than it shuffles, so brief brushes happen; a heap does not.
      expect(crowded / steps).toBeLessThan(0.15);
    }
    expect(seen).toBeGreaterThan(3);
  });

  it('a player who never sidesteps does not fall to Gale (they eat instead)', () => {
    for (const seed of SEEDS) {
      const r = runStage(
        STAGES.highDraught[2]!,
        { ...KITS.highDraught, berries: 4, tonics: 0 },
        seed,
        BOT_PROFILES.careless,
      );
      expect(r.won).toBe(true);
    }
  });
});

describe('"the Hollow beside it is no shield" is only said when one is', () => {
  it('false with no Warden, true with a Hollow near it, false when that Hollow is far', () => {
    const s = setup();
    expect(hollowBesideWarden(s)).toBe(false);
    const w = dummy(s, 300);
    w.boss = { warden: 'gale' } as never;
    s.wardenId = w.id;
    expect(hollowBesideWarden(s)).toBe(false);
    const near = dummy(s, 420);
    expect(hollowBesideWarden(s)).toBe(true);
    near.x = w.x + 600;
    expect(hollowBesideWarden(s)).toBe(false);
    near.x = w.x + 100;
    near.state = 'still';
    expect(hollowBesideWarden(s)).toBe(false);
  });
});

describe('eating is never lost to a sidestep', () => {
  it('a berry pressed in the middle of a sidestep is eaten', () => {
    const s = setup();
    s.traveller.flame = 20;
    run(s, 0.05, { moveX: 1 }, { sidestep: true });
    expect(s.traveller.sidestepT).toBeGreaterThan(0);
    const events = run(s, 0.02, {}, { eat: true });
    expect(ofType(events, 'ate')).toHaveLength(1);
    expect(s.traveller.berries).toBe(3);
    run(s, TRAVELLER.berry.over + 0.2);
    expect(s.traveller.flame).toBeCloseTo(20 + TRAVELLER.berry.flame, 0);
  });

  it('a press while one is still working eats nothing, and one after does', () => {
    const s = setup();
    s.traveller.flame = 10;
    run(s, 0.02, {}, { eat: true });
    expect(s.traveller.eating).toBe('berry');
    expect(ofType(run(s, 0.02, {}, { eat: true }), 'ate')).toHaveLength(0);
    expect(s.traveller.berries).toBe(3);
    run(s, TRAVELLER.berry.over + 0.1);
    expect(ofType(run(s, 0.02, {}, { eat: true }), 'ate')).toHaveLength(1);
  });
});

describe('the strike reaches at least as far as its drawn arc', () => {
  /** The arc as drawn: radius 46 at (15, -14) art units, at the traveller's 1.5 scale. */
  const DRAWN = (15 + 46) * 1.5;

  it('the rule reaches past the drawing', () => {
    expect(TRAVELLER.strikeReach).toBeGreaterThanOrEqual(DRAWN);
  });

  it.each([40, 70, DRAWN, DRAWN + 30])(
    'a Hollow whose edge is %d px away is hit, never a whiff',
    (gap) => {
      const s = setup();
      const h = dummy(s, 0);
      h.x = s.traveller.x + gap + h.radius;
      const events = run(s, 0.6, { strike: true });
      expect(ofType(events, 'whiff')).toHaveLength(0);
      expect(ofType(events, 'hit').length).toBeGreaterThan(0);
    },
  );
});
