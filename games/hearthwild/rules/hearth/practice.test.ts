import { describe, expect, it } from 'vitest';
import { BLESSING_META, TRAVELLER } from '../../content/blessings';
import { HOLLOW_DEFS } from '../../content/enemies';
import type { CombatEvent, CombatInput } from '../combat';
import { carry, DT, input, kit } from '../combat/testkit';
import {
  callNight,
  createPractice,
  dismissNight,
  figureInReach,
  figureOf,
  nightOf,
  PRACTICE_OFFSET,
  type Practice,
  refitPractice,
  STAND_SECONDS,
  setFigure,
  stepPractice,
} from './practice';

/** Step for `seconds`; `first` is pressed on the first step only. Collects every event. */
function run(
  p: Practice,
  seconds: number,
  held: Partial<CombatInput> = {},
  first: Partial<CombatInput> = {},
): CombatEvent[] {
  const out: CombatEvent[] = [];
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    const inp = i === 0 ? input({ ...held, ...first }) : input(held);
    for (const e of stepPractice(p, inp, DT)) out.push({ ...e });
  }
  return out;
}

/** Put the traveller at a hearth world position. */
function stand(p: Practice, x: number, y: number): void {
  p.sim.traveller.x = x + PRACTICE_OFFSET;
  p.sim.traveller.y = y + PRACTICE_OFFSET;
}

function home(loadout: Parameters<typeof kit>[0] = [carry('galeStep')], over = {}): Practice {
  const p = createPractice(kit(loadout, over), 5);
  setFigure(p, true, 300, 0);
  stand(p, 150, 0);
  run(p, 1);
  return p;
}

describe('the fighting kit at home', () => {
  it('stands a practice figure that rises with the road’s Brute numbers', () => {
    const p = home();
    const f = figureOf(p);
    expect(f).not.toBeNull();
    expect(f!.kind).toBe('brute');
    expect(f!.maxHp).toBe(HOLLOW_DEFS.brute.hp);
    expect(f!.x - PRACTICE_OFFSET).toBeCloseTo(300, 3);
    expect(f!.y - PRACTICE_OFFSET).toBeCloseTo(0, 3);
  });

  it('a strike hurts the figure by the road’s damage, and a whole combo is three swings', () => {
    const p = home();
    const events = run(p, 1.2, { strike: true });
    const hits = events.filter((e) => e.type === 'hit');
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(hits[0]).toMatchObject({ amount: TRAVELLER.swings[0].damage, source: 'strike' });
    expect(hits[2]).toMatchObject({ amount: TRAVELLER.swings[2].damage, source: 'strike' });
    expect(
      events
        .filter((e) => e.type === 'strike')
        .map((e) => e.step)
        .slice(0, 3),
    ).toEqual([0, 1, 2]);
  });

  it('a tempered staff hits harder here too', () => {
    const p = home([], { staffLevel: 2 });
    const hit = run(p, 0.3, {}, { strike: true }).find((e) => e.type === 'hit');
    expect(hit?.type === 'hit' ? hit.amount : 0).toBeCloseTo(
      TRAVELLER.swings[0].damage * TRAVELLER.staffDamage[2],
      6,
    );
  });

  it('the figure breaks, gives no light, and stands back up whole', () => {
    const p = home();
    const events = run(p, 6, { strike: true });
    expect(events.some((e) => e.type === 'broken')).toBe(true);
    expect(p.sim.traveller.light).toBe(0);
    expect(p.nightBroken).toBe(false);
    // Stop swinging and wait: it is down, then up again with all its hp.
    const p2 = home();
    let down = false;
    for (let i = 0; i < 60 * 8 && !down; i++) {
      stepPractice(p2, input({ strike: true }), DT);
      down = p2.figureId < 0;
    }
    expect(down).toBe(true);
    expect(figureOf(p2)).toBeNull();
    expect(p2.standT).toBeCloseTo(STAND_SECONDS, 1);
    run(p2, STAND_SECONDS + 1);
    const f = figureOf(p2);
    expect(f).not.toBeNull();
    expect(f!.hp).toBe(f!.maxHp);
  });

  it('no Hollow at home ever moves or winds up, however long the traveller stands by it', () => {
    const p = home();
    callNight(p, -400, 100);
    stand(p, -330, 100);
    const events = run(p, 30);
    expect(events.some((e) => e.type === 'telegraphStart' || e.type === 'hurt')).toBe(false);
    expect(p.sim.telegraphs.length).toBe(0);
    const n = nightOf(p)!;
    expect(n.kind).toBe('stalker');
    expect(n.x - PRACTICE_OFFSET).toBeCloseTo(-400, 3);
    expect(n.y - PRACTICE_OFFSET).toBeCloseTo(100, 3);
    const f = figureOf(p)!;
    expect(f.x - PRACTICE_OFFSET).toBeCloseTo(300, 3);
    expect(p.sim.traveller.damageTaken).toBe(0);
    expect(p.sim.status).toBe('active');
  });

  it('nothing costs flame, and the flame is never full so a bite can be tried', () => {
    const p = home();
    const t = p.sim.traveller;
    run(p, 3, { strike: true }, { sidestep: true, blessing: 0 });
    expect(t.flame).toBe(t.maxFlame - 1);
    expect(t.damageTaken).toBe(0);
  });

  it('a bite is a practice bite: it is eaten, and the pack is whole again', () => {
    const p = home([], { berries: 2, tonics: 1 });
    const events = run(p, 0.5, {}, { eat: true });
    expect(events.some((e) => e.type === 'ate' && e.food === 'berry')).toBe(true);
    expect(p.sim.traveller.eating).toBe('berry');
    run(p, 3);
    expect(p.sim.traveller.berries).toBe(2);
    expect(p.sim.traveller.tonics).toBe(1);
    expect(p.berries).toBe(2);
  });

  it('with nothing in the pack there is nothing to eat', () => {
    const p = home([], { berries: 0, tonics: 0 });
    const events = run(p, 0.5, {}, { eat: true });
    expect(events.some((e) => e.type === 'ate')).toBe(false);
    expect(p.sim.traveller.nextEat).toBeNull();
  });

  it('the sidestep is the road’s: same distance, same cooldown', () => {
    const p = home();
    setFigure(p, false);
    stand(p, 0, 400);
    const t = p.sim.traveller;
    const x0 = t.x;
    const events = run(p, 0.4, { moveX: 0, moveY: 0 }, { sidestep: true, moveX: 1 });
    expect(events.some((e) => e.type === 'sidestep')).toBe(true);
    expect(t.x - x0).toBeCloseTo(TRAVELLER.sidestep.distance, 0);
    expect(t.sidestepCooldownMax).toBe(TRAVELLER.sidestep.cooldown);
    expect(t.sidestepCooldown).toBeGreaterThan(0);
    // A second press inside the cooldown does nothing.
    const again = run(p, 0.1, {}, { sidestep: true });
    expect(again.some((e) => e.type === 'sidestep')).toBe(false);
  });

  it('a blessing is cast with its road cooldown, touches the figure, and waits to be cast again', () => {
    const p = home([carry('kilnBreath')]);
    const events = run(p, 1.5, {}, { blessing: 0 });
    expect(events.some((e) => e.type === 'blessingCast' && e.blessing === 'kilnBreath')).toBe(true);
    expect(events.some((e) => e.type === 'hit' && e.source === 'kilnBreath')).toBe(true);
    const slot = p.sim.traveller.slots[0]!;
    expect(slot.cooldownMax).toBe(BLESSING_META.kilnBreath.cooldown);
    expect(slot.cooldown).toBeGreaterThan(0);
    const again = run(p, 0.2, {}, { blessing: 0 });
    expect(again.some((e) => e.type === 'blessingCast')).toBe(false);
  });

  it('a pushed figure walks back to its post', () => {
    const p = home([carry('tideWall')]);
    run(p, 0.6, {}, { blessing: 0 });
    run(p, 6);
    const f = figureOf(p)!;
    expect(f.x - PRACTICE_OFFSET).toBeCloseTo(300, 1);
    expect(f.y - PRACTICE_OFFSET).toBeCloseTo(0, 1);
  });

  it('tonight’s Hollow is the real thing: it breaks under the same strikes, and says so once', () => {
    const p = createPractice(kit(), 9);
    callNight(p, 200, 0);
    stand(p, 80, 0);
    run(p, 1);
    expect(nightOf(p)!.maxHp).toBe(HOLLOW_DEFS.stalker.hp);
    let broke = 0;
    for (let i = 0; i < 60 * 4; i++) {
      stepPractice(p, input({ strike: true }), DT);
      if (p.nightBroken) broke += 1;
    }
    expect(broke).toBe(1);
    expect(p.nightOn).toBe(false);
    expect(nightOf(p)).toBeNull();
    expect(p.sim.traveller.light).toBe(0);
    expect(p.sim.hazards.length).toBe(0);
  });

  it('a dismissed Hollow is gone without a break', () => {
    const p = createPractice(kit(), 9);
    callNight(p, 200, 0);
    run(p, 1);
    dismissNight(p);
    const events = run(p, 1);
    expect(nightOf(p)).toBeNull();
    expect(p.nightBroken).toBe(false);
    expect(events.some((e) => e.type === 'broken' || e.type === 'spawn')).toBe(false);
  });

  it('a changed kit is taken up, and a blessing kept in its slot keeps its cooldown', () => {
    const p = home([carry('galeStep'), null]);
    run(p, 0.5, {}, { blessing: 0 });
    const left = p.sim.traveller.slots[0]!.cooldown;
    expect(left).toBeGreaterThan(0);
    refitPractice(
      p,
      kit([carry('galeStep', 2), carry('rootSnare')], { maxFlame: 130, staffLevel: 1, berries: 6 }),
    );
    const t = p.sim.traveller;
    expect(t.slots[0]).toMatchObject({ blessing: 'galeStep', tier: 2, cooldown: left });
    expect(t.slots[1]).toMatchObject({ blessing: 'rootSnare', cooldown: 0 });
    expect(t.maxFlame).toBe(130);
    expect(p.sim.staffLevel).toBe(1);
    run(p, 0.1);
    expect(t.berries).toBe(6);
    expect(t.flame).toBe(129);
  });

  it('is deterministic', () => {
    const a = home([carry('chainSpark')]);
    const b = home([carry('chainSpark')]);
    run(a, 4, { strike: true }, { blessing: 0 });
    run(b, 4, { strike: true }, { blessing: 0 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('the figure is "in reach" only where a held strike lands on it, from every side', () => {
    const radius = HOLLOW_DEFS.brute.radius;
    const edge = TRAVELLER.autoAim.range + radius;
    for (let a = 0; a < 8; a++) {
      const cx = Math.cos((a * Math.PI) / 4);
      const cy = Math.sin((a * Math.PI) / 4);
      // From the far edge of the reach inward, in small steps: wherever the prompt would
      // show, swings land. (At 296 px the old prompt showed and every swing met air.)
      for (let d = edge + 60; d > radius + 40; d -= 7) {
        const p = createPractice(kit([carry('galeStep')]), 5);
        setFigure(p, true, 300, 0);
        stand(p, 300 + cx * d, cy * d);
        run(p, 0.2);
        if (!figureInReach(p)) continue;
        const hits = run(p, 1.2, { strike: true }).filter((e) => e.type === 'hit');
        expect(hits.length, `at ${d} px, side ${a}`).toBeGreaterThan(0);
      }
    }
  });

  it('in reach near the figure, out of reach far off, with no figure, and steady as it falls', () => {
    const p = home();
    expect(figureInReach(p)).toBe(true);
    stand(p, 300 - (TRAVELLER.autoAim.range + HOLLOW_DEFS.brute.radius + 2), 0);
    expect(figureInReach(p)).toBe(false);
    stand(p, 150, 0);
    // Broken and lying down, the place to stand is still the place to stand.
    figureOf(p)!.hp = 1;
    run(p, 0.6, { strike: true });
    expect(figureOf(p)).toBeNull();
    expect(figureInReach(p)).toBe(true);
    setFigure(p, false);
    expect(figureInReach(p)).toBe(false);
  });
});
