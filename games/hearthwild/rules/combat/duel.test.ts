/**
 * The Warden duel (D-049, docs/design/wardens.md §2): the guard is closed until a move is
 * answered; a move turned on the Warden opens it longer; unanswered moves tire it.
 */
import { describe, expect, it } from 'vitest';
import { TRAVELLER } from '../../content/blessings';
import { isCombatLine } from '../../content/lines/combat';
import {
  MOVE_OPEN,
  MOVE_RULES,
  MOVES,
  type MoveId,
  WARDEN_DEFS,
  WARDEN_RULES,
  type WardenId,
} from '../../content/wardens';
import { addHazard, answerRing, damageHollow, spawnHollow, spawnWarden } from './core';
import {
  companionMood,
  wardenAct,
  wardenActs,
  wardenGuard,
  wardenOpenLeft,
  wardenRingOpen,
  wardenSnagged,
  wardenTired,
} from './facts';
import { pointInShape } from './geom';
import { carry, DT, ofType, run, runUntil, setup } from './testkit';
import type { CombatEvent, CombatState, Hollow } from './types';

const WARDEN_IDS = Object.keys(WARDEN_DEFS) as WardenId[];

/** A Warden `dx` to the right of the traveller, risen, its line read, about to move. */
function duel(id: WardenId, dx = 300, phase = 0, loadout: Parameters<typeof setup>[0] = []) {
  const s = setup(loadout);
  const w = spawnWarden(s, id, s.traveller.x + dx, s.traveller.y, 0);
  const comp = s.hollows.find((h) => h.companion)!;
  const b = w.boss!;
  b.phase = phase;
  const until = phase > 0 ? WARDEN_DEFS[id].phases[phase - 1]!.until : 1;
  w.hp = w.maxHp * until;
  b.intro = 99; // the round, not the introduction, unless a test asks for it
  b.quiet = 0;
  b.stepT = 0;
  w.state = 'approach';
  w.speed = 0;
  s.traveller.maxFlame = 1e6;
  s.traveller.flame = 1e6;
  s.events.length = 0;
  return { s, w, b, comp };
}

/** Make the next move of the round this one. */
function next(w: Hollow, move: MoveId): void {
  const b = w.boss!;
  const moves = WARDEN_DEFS[b.warden].phases[b.phase]!.moves;
  const i = moves.indexOf(move);
  if (i < 0) throw new Error(`${b.warden} has no ${move} in phase ${b.phase + 1}`);
  b.moveIndex = i;
}

function says(ev: CombatEvent[], id: string): number {
  return ev.filter((e) => e.type === 'say' && e.id === id).length;
}

function away(s: CombatState, comp: Hollow): void {
  comp.x = s.traveller.x - 900;
  comp.speed = 0;
  comp.pause = 1e9;
}

describe('the closed guard', () => {
  it('takes nothing and says so every time; fire on the ground says nothing', () => {
    const { s, w } = duel('briar');
    w.boss!.stepT = 99;
    expect(wardenGuard(s)).toBe('closed');
    expect(wardenTired(s)).toBe(false);
    for (let i = 0; i < 3; i++) expect(damageHollow(s, w, 20, 'strike')).toBe(0);
    expect(w.hp).toBe(w.maxHp);
    expect(ofType(s.events, 'wardenKnock')).toHaveLength(3);
    expect(ofType(s.events, 'hit')).toHaveLength(0);
    damageHollow(s, w, 5, 'burning');
    expect(ofType(s.events, 'wardenKnock')).toHaveLength(3);
  });

  it('a real swing on it knocks: one knock a swing, no hit, no silent swing', () => {
    const { s, w, comp } = duel('briar', 100);
    away(s, comp);
    w.boss!.stepT = 99;
    const ev = run(s, 1.0, { strike: true, aim: { x: 1, y: 0 } });
    const swings = ofType(ev, 'strike').length;
    expect(swings).toBeGreaterThanOrEqual(3);
    expect(ofType(ev, 'wardenKnock').length).toBeGreaterThanOrEqual(3);
    expect(ofType(ev, 'whiff')).toHaveLength(0);
    expect(ofType(ev, 'hit')).toHaveLength(0);
    expect(w.hp).toBe(w.maxHp);
  });

  it('is closed while it rises and while it winds up', () => {
    const s = setup();
    const w = spawnWarden(s, 'gale', s.traveller.x + 300, s.traveller.y, 0);
    expect(w.state).toBe('rising');
    expect(wardenGuard(s)).toBe('closed');
    const d = duel('gale');
    runUntil(d.s, 'telegraphStart', 5);
    expect(wardenGuard(d.s)).toBe('closed');
    expect(damageHollow(d.s, d.w, 20, 'strike')).toBe(0);
  });
});

describe('answering a move', () => {
  it('stepping out of it opens the guard for that move’s time, then it closes', () => {
    const { s, w, b } = duel('gale', 360);
    const ev = runUntil(s, 'wardenOpened', 5, { moveY: 1 });
    const o = ofType(ev, 'wardenOpened')[0]!;
    expect(o.cause).toBe('step');
    expect(o.seconds).toBe(MOVE_OPEN.dash.open);
    expect(ofType(ev, 'hurt')).toHaveLength(0);
    expect(wardenGuard(s)).toBe('open');
    expect(wardenTired(s)).toBe(true);
    expect(wardenOpenLeft(s)).toBeCloseTo(1, 1);
    expect(damageHollow(s, w, 20, 'strike')).toBe(20);
    run(s, MOVE_OPEN.dash.open / 2);
    expect(wardenOpenLeft(s)).toBeCloseTo(0.5, 1);
    // No move begins while it is open.
    expect(s.telegraphs).toHaveLength(0);
    const rest = runUntil(s, 'wardenClosed', 5);
    expect(ofType(rest, 'telegraphStart')).toHaveLength(0);
    expect(wardenGuard(s)).toBe('closed');
    expect(wardenOpenLeft(s)).toBe(0);
    expect(damageHollow(s, w, 20, 'strike')).toBe(0);
    expect(b.unanswered).toBe(0);
  });

  it('a sidestep through the blow is an answer too', () => {
    const { s, w, comp } = duel('cairn', 120);
    away(s, comp);
    runUntil(s, 'telegraphStart', 5);
    run(s, MOVE_RULES.slam.windup - 0.1);
    // Still inside the slam when it lands, but in the middle of a sidestep.
    const ev = run(s, DT, {}, { sidestep: true, moveY: 1 });
    for (const e of runUntil(s, 'telegraphLand', 1)) ev.push(e);
    const t = s.traveller;
    expect(Math.hypot(t.x - w.x, t.y - w.y)).toBeLessThan(MOVE_RULES.slam.radius);
    expect(t.invulnerable).toBeGreaterThan(0);
    for (const e of run(s, 0.6)) ev.push(e);
    expect(ofType(ev, 'hurt')).toHaveLength(0);
    const o = ofType(ev, 'wardenOpened')[0]!;
    expect(o.cause).toBe('step');
    expect(o.seconds).toBe(MOVE_OPEN.slam.open);
  });

  it('a move that touches the traveller earns nothing, and after a few it tires', () => {
    const { s, w, b } = duel('briar', 200);
    const def = WARDEN_DEFS.briar;
    const ev = runUntil(s, 'wardenOpened', 30);
    expect(ofType(ev, 'telegraphLand').filter((e) => e.hit).length).toBeGreaterThanOrEqual(
      def.tireAfter,
    );
    const o = ofType(ev, 'wardenOpened')[0]!;
    expect(o.cause).toBe('tired');
    expect(o.seconds).toBe(def.tireOpen);
    expect(b.unanswered).toBe(0);
    expect(damageHollow(s, w, 10, 'strike')).toBe(10);
    // Tiring is not an answer: the Warden does not say its `opened` line for it.
    expect(says(ev, 'warden.briar.opened')).toBe(0);
  });

  it('Stone Skin taking the blow is not an answer', () => {
    const { s } = duel('cairn', 120);
    s.traveller.shieldHits = 1;
    const ev = runUntil(s, 'telegraphLand', 5);
    expect(ofType(ev, 'hurt')).toHaveLength(0);
    expect(ofType(run(s, 1), 'wardenOpened')).toHaveLength(0);
  });

  it('every move has an opening rule, and no opening is shorter than a combo needs to start', () => {
    for (const m of MOVES) {
      expect(MOVE_OPEN[m], m).toBeDefined();
      if (MOVE_OPEN[m].open > 0) expect(MOVE_OPEN[m].open, m).toBeGreaterThanOrEqual(1.2);
    }
    for (const id of WARDEN_IDS) {
      expect(WARDEN_DEFS[id].tireAfter, id).toBeGreaterThanOrEqual(2);
      expect(WARDEN_DEFS[id].tireOpen, id).toBeGreaterThanOrEqual(1.2);
    }
  });
});

describe('a new move is shown alone first', () => {
  it('the first move of a phase is its new one, and the rest after it is longer', () => {
    for (const id of WARDEN_IDS) {
      const phases = WARDEN_DEFS[id].phases;
      for (let p = 0; p < phases.length; p++) {
        const intro = phases[p]!.intro;
        if (!intro) continue;
        const { s, b } = duel(id, 300, p);
        b.intro = 0;
        run(s, DT * 2);
        expect(b.move, `${id} phase ${p + 1}`).toBe(intro[0]);
        expect(b.introMove).toBe(true);
      }
    }
  });

  it('Gale shows the run-through once, alone, with both lanes drawn and numbered', () => {
    const { s, b } = duel('gale', 360, 1);
    b.intro = 0;
    const ev = runUntil(s, 'telegraphStart', 2);
    expect(b.move).toBe('dash2');
    expect(ofType(ev, 'telegraphStart')).toHaveLength(2);
    expect(s.telegraphs.map((t) => t.order)).toEqual([1, 2]);
    expect(s.telegraphs[1]!.duration).toBeGreaterThan(s.telegraphs[0]!.duration + 0.5);
    // Standing still, the second lane passes beside the traveller.
    const t = s.traveller;
    expect(pointInShape(s.telegraphs[0]!.shape, t.x, t.y)).toBe(true);
    expect(pointInShape(s.telegraphs[1]!.shape, t.x, t.y)).toBe(false);
    runUntil(s, 'wardenOpened', 6, { moveY: 1 });
    // An introduction is followed by a longer rest than a move of the round.
    expect(b.stepT).toBeCloseTo(
      MOVE_OPEN.dash2.open + WARDEN_DEFS.gale.phases[1]!.rest * WARDEN_RULES.introRest,
      1,
    );
  });
});

describe('the companion', () => {
  it('is held back while Gale runs alone: it never attacks and a blow on it knocks', () => {
    const { s, comp } = duel('gale', 360);
    expect(companionMood(s)).toBe('held');
    const ev = run(s, 8, { moveY: 0 });
    for (const e of ofType(ev, 'telegraphStart')) expect(e.attack).toBe('wardenDash');
    expect(damageHollow(s, comp, 99, 'strike')).toBe(0);
    expect(ofType(s.events, 'wardenKnock').some((e) => e.id === comp.id)).toBe(true);
    expect(comp.state).not.toBe('still');
  });

  it('joins in phase 2, and stilling it opens the Warden', () => {
    const { s, w, comp } = duel('gale', 360, 1);
    expect(companionMood(s)).toBe('free');
    damageHollow(s, comp, 9999, 'strike');
    expect(comp.state).toBe('still');
    const o = ofType(s.events, 'wardenOpened')[0]!;
    expect(o.cause).toBe('companion');
    expect(o.seconds).toBe(WARDEN_RULES.companionDown);
    expect(wardenGuard(s)).toBe('open');
    expect(damageHollow(s, w, 10, 'strike')).toBe(10);
  });

  it("Cairn's refuses in the last phase: it stands by and never strikes", () => {
    const { s, comp } = duel('cairn', 300, 2);
    expect(companionMood(s)).toBe('refuses');
    comp.x = s.traveller.x - 60;
    comp.y = s.traveller.y;
    const ev = run(s, 10);
    for (const e of ofType(ev, 'telegraphStart')) expect(e.attack).not.toBe('lunge');
    expect(damageHollow(s, comp, 99, 'strike')).toBe(0);
    expect(Math.hypot(comp.x - s.traveller.x, comp.y - s.traveller.y)).toBeGreaterThan(100);
  });
});

/** Stand a Warden's Hollow still at an offset from the traveller, striking nothing. */
function post(s: CombatState, comp: Hollow, dx: number, dy = 0): void {
  comp.x = s.traveller.x + dx;
  comp.y = s.traveller.y + dy;
  comp.speed = 0;
  comp.pause = 1e9;
  comp.state = 'approach';
}

describe("a Warden's blow on its own Hollow", () => {
  it('throws the Hollow down and opens the guard wide, with a line; the Hollow gets up again', () => {
    const { s, w, comp } = duel('cairn', 120);
    // The Hollow stands inside the slam ring; the traveller walks out of it.
    post(s, comp, 120, 120);
    const ev = runUntil(s, 'wardenOpened', 6, { moveX: -1 });
    const caught = ofType(ev, 'companionCaught');
    expect(caught).toHaveLength(1);
    expect(caught[0]!.id).toBe(comp.id);
    expect(ofType(ev, 'hurt')).toHaveLength(0);
    const o = ofType(ev, 'wardenOpened')[0]!;
    expect(o.cause).toBe('caught');
    expect(o.seconds).toBe(WARDEN_RULES.caughtOpen);
    expect(o.seconds).toBeGreaterThan(MOVE_OPEN.slam.open);
    expect(w.boss!.bonus).toBe(1 + WARDEN_RULES.caughtBonus);
    expect(says(ev, 'warden.cairn.caught')).toBe(1);
    expect(wardenGuard(s)).toBe('open');
    // Thrown, not stilled: it lies for a while and then stands again, the same Hollow.
    expect(comp.state).toBe('stagger');
    expect(ofType(ev, 'companionStilled')).toHaveLength(0);
    w.boss!.stepT = 99;
    run(s, WARDEN_RULES.caughtDown + 0.2);
    expect(comp.state).not.toBe('stagger');
    expect(comp.state).not.toBe('still');
    expect(comp.hp).toBe(comp.maxHp);
  });

  it('earns nothing when the blow touched the traveller too, but the Hollow is still thrown', () => {
    const { s, comp } = duel('cairn', 120);
    post(s, comp, 120, 120);
    const ev = runUntil(s, 'telegraphLand', 6);
    for (const e of run(s, 1)) ev.push(e);
    expect(ofType(ev, 'hurt').length).toBeGreaterThan(0);
    expect(ofType(ev, 'companionCaught')).toHaveLength(1);
    expect(ofType(ev, 'wardenOpened')).toHaveLength(0);
  });

  it('a Hollow outside the blow, one held back, or one already down is not caught', () => {
    const far = duel('cairn', 120);
    post(far.s, far.comp, -700);
    const a = runUntil(far.s, 'wardenOpened', 6, { moveX: -1 });
    expect(ofType(a, 'companionCaught')).toHaveLength(0);
    expect(ofType(a, 'wardenOpened')[0]!.cause).toBe('step');

    // Gale holds its Hollow back in the first round: the dash runs past it.
    const held = duel('gale', 300);
    held.comp.x = held.s.traveller.x + 150;
    held.comp.y = held.s.traveller.y;
    held.comp.speed = 0;
    const b = runUntil(held.s, 'wardenOpened', 6, { moveY: 1 });
    expect(ofType(b, 'companionCaught')).toHaveLength(0);

    // Thrown once, it is not thrown again while it lies.
    const down = duel('cairn', 120);
    post(down.s, down.comp, 120, 120);
    runUntil(down.s, 'wardenOpened', 6, { moveX: -1 });
    down.w.boss!.openFor = 0.01;
    down.w.boss!.stepT = 0;
    const c = runUntil(down.s, 'telegraphLand', 4);
    expect(down.comp.state).toBe('stagger');
    expect(ofType(c, 'companionCaught')).toHaveLength(0);
  });

  it('every Warden has a line for it, and every Warden but the last has a round that frees its Hollow', () => {
    for (const id of WARDEN_IDS) {
      expect(isCombatLine(`warden.${id}.caught`), id).toBe(true);
      expect(WARDEN_DEFS[id].phases.some((p) => (p.companion ?? 'free') === 'free')).toBe(true);
    }
  });
});

describe('the call at a round change', () => {
  it('a stilled Hollow is called back up with a line, whole, and waits out the line', () => {
    const { s, w, comp } = duel('briar', 300, 1);
    damageHollow(s, comp, 9999, 'strike');
    expect(comp.state).toBe('still');
    run(s, 0.5);
    s.events.length = 0;
    // Empty the round's guard: the last round begins.
    w.boss!.openFor = 9;
    const ev: CombatEvent[] = [];
    damageHollow(s, w, 9999, 'strike');
    for (const e of s.events) ev.push(e);
    expect(w.boss!.phase).toBe(2);
    const called = ofType(ev, 'companionCalled');
    expect(called).toHaveLength(1);
    expect(called[0]!.carries).toBe(false);
    expect(says(ev, 'warden.briar.call')).toBe(1);
    expect(comp.state).toBe('rising');
    expect(comp.hp).toBe(comp.maxHp);
    expect(comp.pause).toBeGreaterThanOrEqual(WARDEN_RULES.phaseQuiet);
    for (const e of run(s, WARDEN_RULES.phaseQuiet)) {
      if (e.type === 'telegraphStart') expect(e.attack).not.toBe('shard');
    }
  });

  it('a round that does not call leaves it down, and no Warden calls more than twice', () => {
    const { s, w, comp } = duel('briar', 300, 0);
    // Briar's first round has the Hollow free; the second does not call.
    damageHollow(s, comp, 9999, 'strike');
    w.boss!.openFor = 9;
    damageHollow(s, w, 9999, 'strike');
    expect(w.boss!.phase).toBe(1);
    expect(comp.state).toBe('still');
    expect(ofType(s.events, 'companionCalled')).toHaveLength(0);
    for (const id of WARDEN_IDS) {
      const calls = WARDEN_DEFS[id].phases.filter((p) => p.call).length;
      expect(calls, id).toBeLessThanOrEqual(2);
      if (calls > 0) expect(isCombatLine(`warden.${id}.call`), id).toBe(true);
      // The first Warden's Hollow is never called back: one lesson at a time.
      if (id === 'gale') expect(calls).toBe(0);
    }
  });

  it('a Hollow still standing is not called, and is whole only if it was', () => {
    const { s, w, comp } = duel('briar', 300, 1);
    damageHollow(s, comp, 10, 'strike');
    const hp = comp.hp;
    w.boss!.openFor = 9;
    damageHollow(s, w, 9999, 'strike');
    expect(w.boss!.phase).toBe(2);
    expect(ofType(s.events, 'companionCalled')).toHaveLength(0);
    expect(comp.hp).toBe(hp);
  });
});

describe("Sluice's Hollow carries the wick", () => {
  /** Sluice entering the last round with its Hollow stilled (or not). */
  function lastRound(stilled: boolean) {
    const d = duel('sluice', 300, 1);
    if (stilled) damageHollow(d.s, d.comp, 9999, 'strike');
    run(d.s, 0.3);
    d.w.boss!.openFor = 9;
    d.s.events.length = 0;
    damageHollow(d.s, d.w, 9999, 'strike');
    expect(d.w.boss!.phase).toBe(2);
    return d;
  }

  it('called back, it carries the cold wick: the guard is shut by it wherever it stands', () => {
    const { s, w, comp } = lastRound(true);
    expect(ofType(s.events, 'companionCalled')[0]!.carries).toBe(true);
    expect(comp.carries).toBe(true);
    post(s, comp, -600, 300);
    w.boss!.stepT = 99;
    w.state = 'approach';
    run(s, DT * 3);
    expect(w.shielded).toBe(true);
    expect(wardenGuard(s)).toBe('wick');
    expect(damageHollow(s, w, 20, 'strike')).toBe(0);
    // A Hollow that was never stilled takes up the wick too.
    expect(lastRound(false).comp.carries).toBe(true);
  });

  it('the wave over the carrier drowns the wick: thrown down, and the long opening', () => {
    const { s, w, comp } = lastRound(true);
    w.state = 'approach';
    w.boss!.quiet = 0;
    w.boss!.intro = 99;
    w.boss!.stepT = 0;
    comp.pause = 1e9;
    // Behind the traveller, on the wave's line; the traveller steps out sideways.
    post(s, comp, -200);
    next(w, 'wave');
    const ev = runUntil(s, 'wardenOpened', 6, { moveY: 1 });
    expect(ofType(ev, 'companionCaught')).toHaveLength(1);
    expect(comp.carries).toBe(false);
    const o = ofType(ev, 'wardenOpened')[0]!;
    expect(o.cause).toBe('drown');
    expect(o.seconds).toBe(WARDEN_RULES.drownOpen);
    expect(wardenGuard(s)).toBe('open');
    // No planted wick while the carried one burns; afterwards the round goes on.
    expect(s.hollows.some((h) => h.kind === 'wick')).toBe(false);
  });

  it('stilling the carrier by hand puts the wick out too, for the short opening', () => {
    const { s, w, comp } = lastRound(true);
    w.state = 'approach';
    w.boss!.stepT = 99;
    comp.state = 'approach';
    run(s, DT * 3);
    expect(wardenGuard(s)).toBe('wick');
    s.events.length = 0;
    damageHollow(s, comp, 9999, 'strike');
    expect(comp.carries).toBe(false);
    expect(comp.state).toBe('still');
    expect(ofType(s.events, 'wardenOpened')[0]!.cause).toBe('companion');
    run(s, DT * 2);
    expect(w.shielded).toBe(false);
    expect(damageHollow(s, w, 20, 'strike')).toBe(20);
  });
});

describe('Briar', () => {
  it('a patch leaves bramble of its own; a lash through it snags, and the opening is long and hard', () => {
    const { s, w, b, comp } = duel('briar', 400, 1);
    away(s, comp);
    const t = s.traveller;
    const hz = addHazard(s, 'bramble', { kind: 'circle', x: t.x + 200, y: t.y, r: 80 }, 8);
    hz.owner = w.id;
    next(w, 'lash');
    runUntil(s, 'telegraphStart', 2);
    const tg = s.telegraphs[0]!;
    expect(tg.attack).toBe('lash');
    expect(tg.turn).toBe(hz.id);
    // The whip stops at the bramble: it never reaches the traveller.
    expect(pointInShape(tg.shape, t.x, t.y)).toBe(false);
    const ev = runUntil(s, 'wardenOpened', 3);
    const o = ofType(ev, 'wardenOpened')[0]!;
    expect(o.cause).toBe('snag');
    expect(o.seconds).toBe(WARDEN_RULES.snagOpen);
    expect(wardenSnagged(s)).toBe(true);
    expect(s.hazards.includes(hz)).toBe(false);
    expect(says(ev, 'warden.briar.opened')).toBe(1);
    expect(damageHollow(s, w, 20, 'strike')).toBeCloseTo(20 * (1 + WARDEN_RULES.snagBonus), 5);
    expect(damageHollow(s, w, 20, 'tideWall')).toBe(20);
    runUntil(s, 'wardenClosed', 5);
    expect(b.bonus).toBe(1);
    expect(wardenSnagged(s)).toBe(false);
  });

  it('a lash with no bramble in the way is a plain lash', () => {
    const { s, w, comp } = duel('briar', 300, 1);
    away(s, comp);
    next(w, 'lash');
    runUntil(s, 'telegraphStart', 2);
    expect(s.telegraphs[0]!.turn).toBeUndefined();
    expect(pointInShape(s.telegraphs[0]!.shape, s.traveller.x, s.traveller.y)).toBe(true);
  });

  it('its patches stay as dull bramble, never as frost', () => {
    const { s, w, comp } = duel('briar', 300, 0);
    away(s, comp);
    runUntil(s, 'telegraphLand', 4, { moveY: 1 });
    const own = s.hazards.filter((h) => h.owner === w.id);
    expect(own.length).toBeGreaterThan(0);
    for (const h of own) expect(h.kind).toBe('bramble');
  });

  it('the hedge always leaves a gap, away from Briar the first time', () => {
    const { s, w, comp } = duel('briar', 300, 2);
    away(s, comp);
    next(w, 'hedge');
    runUntil(s, 'telegraphStart', 2);
    const t = s.traveller;
    const r = MOVE_RULES.hedge;
    expect(s.telegraphs.length).toBe(r.places);
    // Straight away from Briar, the ring is open.
    const gx = t.x - (r.ring + 20);
    for (const tg of s.telegraphs) expect(pointInShape(tg.shape, gx, t.y)).toBe(false);
  });
});

describe('Sluice', () => {
  it('a cold wick anywhere in the arena shuts the guard; the wave over the wick drowns it', () => {
    const { s, w, comp } = duel('sluice', 300, 2);
    away(s, comp);
    const t = s.traveller;
    // The wick stands behind the traveller, on the wave's line.
    const wick = spawnHollow(s, 'wick', t.x - 250, t.y, w.encounter);
    w.boss!.wicks = MOVE_RULES.summonWick.total;
    next(w, 'wave');
    run(s, DT * 3);
    expect(w.shielded).toBe(true);
    expect(wardenGuard(s)).toBe('wick');
    expect(damageHollow(s, w, 20, 'strike')).toBe(0);
    const ev = runUntil(s, 'wardenOpened', 5, { moveY: 1 });
    expect(wick.broken).toBe(true);
    const o = ofType(ev, 'wardenOpened')[0]!;
    expect(o.cause).toBe('drown');
    expect(o.seconds).toBe(WARDEN_RULES.drownOpen);
    expect(says(ev, 'warden.sluice.opened')).toBe(1);
    expect(wardenGuard(s)).toBe('open');
  });

  it('putting its last wick out by hand makes it reel', () => {
    const { s, w, comp } = duel('sluice', 300, 2);
    away(s, comp);
    const wick = spawnHollow(s, 'wick', s.traveller.x - 250, s.traveller.y, w.encounter);
    w.boss!.stepT = 99;
    run(s, DT * 2);
    damageHollow(s, wick, 9999, 'strike');
    const o = ofType(s.events, 'wardenOpened')[0]!;
    expect(o.cause).toBe('wick');
    expect(w.state).toBe('stagger');
    expect(w.stateDuration).toBe(WARDEN_RULES.wickBrokenStagger);
    expect(damageHollow(s, w, 20, 'strike')).toBe(20);
  });

  it('with no wick yet, the plain line', () => {
    const { s, comp } = duel('sluice', 300, 0);
    away(s, comp);
    const ev = runUntil(s, 'wardenOpened', 5, { moveY: 1 });
    expect(says(ev, 'warden.sluice.opened.dry')).toBe(1);
    expect(says(ev, 'warden.sluice.opened')).toBe(0);
  });

  it('the cross-current shows both waves at once, numbered', () => {
    const { s, w, comp } = duel('sluice', 300, 1);
    away(s, comp);
    next(w, 'crossWave');
    runUntil(s, 'telegraphStart', 2);
    expect(s.telegraphs.map((t) => t.order)).toEqual([1, 2]);
  });
});

describe('Cairn', () => {
  it('its own boulder on its head cracks a shell layer, or with no shell makes it reel', () => {
    const { s, w, b, comp } = duel('cairn', 60, 2);
    away(s, comp);
    b.shellWait = 99;
    next(w, 'boulders');
    const ev = runUntil(s, 'wardenOpened', 6);
    const o = ofType(ev, 'wardenOpened')[0]!;
    expect(o.cause).toBe('boulder');
    expect(w.state).toBe('stagger');
    expect(w.stateDuration).toBe(WARDEN_RULES.boulderStagger);

    const d = duel('cairn', 60, 2);
    away(d.s, d.comp);
    d.b.shell = 2;
    d.b.shellWait = 99;
    next(d.w, 'boulders');
    const ev2 = runUntil(d.s, 'shellCrack', 6);
    expect(ofType(ev2, 'shellCrack')[0]!.left).toBe(1);
  });

  it('boulders come one at a time, each at where the traveller stands then', () => {
    const { s, w, b, comp } = duel('cairn', 500, 2);
    away(s, comp);
    b.shellWait = 99;
    next(w, 'boulders');
    const starts: number[] = [];
    for (let i = 0; i < 400 && starts.length < MOVE_RULES.boulders.count; i++) {
      for (const e of run(s, DT, { moveY: 1 }))
        if (e.type === 'telegraphStart') starts.push(s.time);
    }
    expect(starts).toHaveLength(MOVE_RULES.boulders.count);
    expect(starts[1]! - starts[0]!).toBeCloseTo(MOVE_RULES.boulders.gap, 1);
  });

  it('the shell stands between an answer and the guard: cracking it through is the opening', () => {
    const { s, w, b, comp } = duel('cairn', 110, 1);
    away(s, comp);
    b.shell = 1;
    b.stepT = 99;
    const ev = run(s, 1.1, { strike: true, aim: { x: 1, y: 0 } });
    expect(ofType(ev, 'shellBroken')).toHaveLength(1);
    expect(ofType(ev, 'wardenOpened')[0]!.cause).toBe('shell');
    expect(w.state).toBe('stagger');
    expect(wardenGuard(s)).toBe('open');
  });
});

describe('Ashmother', () => {
  it('opens long for a traveller who went round her, and briefly for one who ran away', () => {
    const near = duel('ashmother', 100);
    away(near.s, near.comp);
    runUntil(near.s, 'telegraphStart', 5);
    // Round her: a short walk to her side, still at arm's length.
    run(near.s, 0.45, { moveY: 1 });
    const evN = runUntil(near.s, 'wardenOpened', 5);
    const t = near.s.traveller;
    expect(Math.hypot(t.x - near.w.x, t.y - near.w.y)).toBeLessThan(MOVE_OPEN.cone.near!);
    expect(ofType(evN, 'hurt')).toHaveLength(0);
    expect(ofType(evN, 'wardenOpened')[0]!.seconds).toBe(MOVE_OPEN.cone.open);

    const far = duel('ashmother', 300);
    away(far.s, far.comp);
    const evF = runUntil(far.s, 'wardenOpened', 5, { moveX: -1, moveY: 1 });
    expect(ofType(evF, 'hurt')).toHaveLength(0);
    expect(ofType(evF, 'wardenOpened')[0]!.seconds).toBe(WARDEN_RULES.openFar);
    expect(WARDEN_RULES.openFar).toBeLessThan(MOVE_OPEN.cone.open);
  });

  it('the turning breath shows all three cones at once, numbered, and embers keep clear of her', () => {
    const { s, w, comp } = duel('ashmother', 150, 1);
    away(s, comp);
    next(w, 'sweep');
    runUntil(s, 'telegraphStart', 2);
    expect(s.telegraphs.map((t) => t.order)).toEqual([1, 2, 3]);

    let seen = 0;
    const d2 = duel('ashmother', 60, 2);
    away(d2.s, d2.comp);
    next(d2.w, 'embers');
    for (let i = 0; i < 300; i++) {
      run(d2.s, DT);
      for (const tg of d2.s.telegraphs) {
        if (tg.attack !== 'ember' || tg.shape.kind !== 'circle') continue;
        seen += 1;
        expect(Math.hypot(tg.shape.x - d2.w.x, tg.shape.y - d2.w.y)).toBeGreaterThanOrEqual(
          MOVE_RULES.embers.clear - 1,
        );
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('Glass', () => {
  it('the chain runs through her Flits; break a link before it fires and it comes back on her', () => {
    const { s, w, b, comp } = duel('glass', 300, 1);
    away(s, comp);
    const t = s.traveller;
    const f1 = spawnHollow(s, 'flit', w.x, w.y - 200, w.encounter);
    const f2 = spawnHollow(s, 'flit', t.x + 100, t.y - 250, w.encounter);
    for (const f of [f1, f2]) {
      f.speed = 0;
      f.pause = 1e9;
      f.state = 'approach';
    }
    b.flitCalls = MOVE_RULES.summonFlits.total;
    next(w, 'chain');
    runUntil(s, 'telegraphStart', 2);
    expect(b.links).toEqual([f1.id, f2.id]);
    expect(s.telegraphs.filter((x) => x.attack === 'chain')).toHaveLength(3);
    expect(f1.state).toBe('channel');
    damageHollow(s, f2, 9999, 'strike');
    const ev = runUntil(s, 'wardenOpened', 2);
    const o = ofType(ev, 'wardenOpened')[0]!;
    expect(o.cause).toBe('link');
    expect(o.seconds).toBe(WARDEN_RULES.linkOpen);
    expect(s.telegraphs.filter((x) => x.attack === 'chain')).toHaveLength(0);
    expect(ofType(ev, 'hurt')).toHaveLength(0);
  });

  it('the fork passes either side of a traveller who stands still, however close', () => {
    for (const dx of [90, 160, 300, 520]) {
      const { s, w, comp } = duel('glass', dx, 2);
      away(s, comp);
      w.boss!.flitCalls = MOVE_RULES.summonFlits.total;
      next(w, 'fork');
      runUntil(s, 'telegraphStart', 2);
      expect(s.telegraphs).toHaveLength(2);
      const t = s.traveller;
      for (const tg of s.telegraphs)
        expect(pointInShape(tg.shape, t.x, t.y, TRAVELLER.radius), `at ${dx}`).toBe(false);
      const ev = runUntil(s, 'wardenOpened', 3);
      expect(ofType(ev, 'hurt')).toHaveLength(0);
      expect(ofType(ev, 'wardenOpened')[0]!.seconds).toBe(MOVE_OPEN.fork.open);
    }
  });
});

describe('the Ringwright', () => {
  it('plays three acts: three rings, three rings, then all of it in pairs', () => {
    const acts: number[] = [];
    for (let p = 0; p < WARDEN_DEFS.ringwright.phases.length; p++) {
      const { s } = duel('ringwright', 300, p);
      expect(wardenActs(s)).toBe(3);
      acts.push(wardenAct(s));
    }
    expect(acts).toEqual([1, 1, 1, 2, 2, 2, 3]);
    const g = duel('gale');
    expect(wardenActs(g.s)).toBe(0);
    expect(wardenAct(g.s)).toBe(0);
  });

  it('a blessing of the open ring’s own element cracks that ring at once', () => {
    // The wind ring, open, and Gale Step in hand.
    const { s, w } = duel('ringwright', 200, 0, [carry('galeStep'), carry('rootSnare')]);
    const floor = WARDEN_DEFS.ringwright.phases[0]!.until * w.maxHp;
    w.boss!.stepT = 99;
    // Closed: the blessing is only a blessing.
    let ev = run(s, DT, {}, { blessing: 0 });
    expect(ofType(ev, 'blessingCast')).toHaveLength(1);
    expect(ofType(ev, 'ringAnswered')).toHaveLength(0);
    expect(w.boss!.phase).toBe(0);
    // Open, but the wrong ring's blessing: nothing cracks.
    run(s, 1);
    w.boss!.stepT = 99;
    w.boss!.openFor = 3;
    ev = run(s, DT, {}, { blessing: 1 });
    expect(ofType(ev, 'blessingCast')).toHaveLength(1);
    expect(ofType(ev, 'ringAnswered')).toHaveLength(0);
    expect(w.boss!.phase).toBe(0);
    // Open, and its own: the ring goes at once, whatever guard it had left.
    run(s, 1);
    s.traveller.slots[0]!.cooldown = 0;
    w.boss!.stepT = 99;
    w.boss!.openFor = 3;
    w.state = 'recover';
    // The HUD's fact says the same: this ring is open to its own blessing now, and only now.
    expect(wardenRingOpen(s)).toBe('wind');
    w.boss!.openFor = 0;
    expect(wardenRingOpen(s)).toBeNull();
    w.boss!.openFor = 3;
    ev = run(s, DT, {}, { blessing: 0 });
    // (Reeling from the crack: not an opening for the next ring.)
    expect(wardenRingOpen(s)).toBeNull();
    const a = ofType(ev, 'ringAnswered');
    expect(a).toHaveLength(1);
    expect(a[0]!.element).toBe('wind');
    expect(ofType(ev, 'ringBroken')[0]!.element).toBe('wind');
    expect(w.boss!.phase).toBe(1);
    expect(w.hp).toBeCloseTo(floor);
    // One ring an opening: while it reels from that crack, the next ring's blessing is only a blessing.
    expect(w.state).toBe('stagger');
    answerRing(s, WARDEN_DEFS.ringwright.phases[1]!.ring!);
    expect(w.boss!.phase).toBe(1);
  });

  it('only stolen rings crack so: a Warden’s own ring, and the last act, do not', () => {
    const g = duel('gale', 200, 0, [carry('galeStep')]);
    g.w.boss!.stepT = 99;
    g.w.boss!.openFor = 3;
    expect(ofType(run(g.s, DT, {}, { blessing: 0 }), 'ringAnswered')).toHaveLength(0);
    expect(g.w.boss!.phase).toBe(0);
    const last = WARDEN_DEFS.ringwright.phases.length - 1;
    const r = duel('ringwright', 200, last, [carry('galeStep')]);
    r.w.boss!.stepT = 99;
    r.w.boss!.openFor = 3;
    expect(ofType(run(r.s, DT, {}, { blessing: 0 }), 'ringAnswered')).toHaveLength(0);
    expect(r.w.state).not.toBe('kneel');
  });

  it('each pair of the last act lands as drawn, slower than the rings it is made of', () => {
    const last = WARDEN_DEFS.ringwright.phases.length - 1;
    const slow = WARDEN_DEFS.ringwright.phases[last]!.slow!;
    expect(slow).toBeGreaterThan(0);
    for (const move of ['windFire', 'leafSpark', 'waterStone'] as const) {
      const { s, w, comp } = duel('ringwright', 320, last);
      away(s, comp);
      next(w, move);
      const ev = runUntil(s, 'telegraphStart', 2);
      expect(ofType(ev, 'telegraphStart').length, move).toBeGreaterThanOrEqual(1);
      const first = Math.min(...s.telegraphs.map((t) => t.duration));
      const base =
        move === 'windFire'
          ? MOVE_RULES.dash.windup
          : move === 'leafSpark'
            ? MOVE_RULES.rootPatches.windup
            : MOVE_RULES.wave.windup;
      expect(first, move).toBeGreaterThanOrEqual(base + slow - 0.001);
      run(s, 8, { moveY: 1 });
      expect(s.status, move).toBe('active');
    }
  });

  it('says its act lines once, and a ring line for every ring', () => {
    const s = setup();
    const w = spawnWarden(s, 'ringwright', s.traveller.x + 300, s.traveller.y, 0);
    const all: CombatEvent[] = [];
    for (let i = 0; i < 6; i++) {
      w.boss!.openFor = 1;
      damageHollow(s, w, 99999, 'strike');
      for (const e of s.events) all.push(e);
      s.events.length = 0;
    }
    expect(says(all, 'warden.ringwright.phase2')).toBe(1);
    expect(says(all, 'warden.ringwright.all')).toBe(1);
    expect(all.filter((e) => e.type === 'say' && e.id.includes('.ring.'))).toHaveLength(6);
  });
});

describe('what a Warden says in the fight', () => {
  it('every Warden has all six kinds of line', () => {
    for (const id of WARDEN_IDS) {
      for (const k of ['before', 'phase2', 'hit', 'opened', 'low', 'after'])
        expect(isCombatLine(`warden.${id}.${k}`), `${id}.${k}`).toBe(true);
    }
  });

  it('`hit` the first time its move costs flame, then not again for a while', () => {
    const { s } = duel('cairn', 120);
    const ev = run(s, WARDEN_RULES.hitLineEvery - 1);
    expect(ofType(ev, 'hurt').length).toBeGreaterThanOrEqual(2);
    expect(says(ev, 'warden.cairn.hit')).toBe(1);
    const more = run(s, 10);
    expect(says(more, 'warden.cairn.hit')).toBe(1);
  });

  it('`opened` the first time an answer opens it in each phase, and `low` once at a quarter', () => {
    const { s, w } = duel('gale', 360);
    const ev = runUntil(s, 'wardenOpened', 5, { moveY: 1 });
    expect(says(ev, 'warden.gale.opened')).toBe(1);
    runUntil(s, 'wardenClosed', 5, { moveY: 0 });
    const again = runUntil(s, 'wardenOpened', 8, { moveY: -1 });
    expect(ofType(again, 'wardenOpened')[0]!.cause).toBe('step');
    expect(says(again, 'warden.gale.opened')).toBe(0);
    // Down to a quarter: `low`, once.
    s.events.length = 0;
    w.boss!.openFor = 5;
    damageHollow(s, w, w.maxHp, 'strike'); // to the phase floor
    w.boss!.openFor = 5;
    damageHollow(s, w, w.maxHp * 0.3, 'strike');
    damageHollow(s, w, 1, 'strike');
    expect(says(s.events, 'warden.gale.low')).toBe(1);
  });
});
