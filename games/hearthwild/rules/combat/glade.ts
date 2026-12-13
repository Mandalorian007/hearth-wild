/**
 * The Warden's ground after the fight (D-064): the blight drains out where the traveller stands,
 * and the befriending is played on the same ground. Nothing here fights. The scene stops calling
 * `stepCombat` once the stage is cleared and uses these instead:
 *
 * - `settleGlade`: everything that could still hurt or be picked is put to rest, for good;
 * - `openMended`: the same ground as a keeper left waiting finds it (no fight to have);
 * - `gladeSeat`: where the creature sits, near where the Warden fell;
 * - `walkGlade`: the traveller walks, kept out of rocks and walls as on the road.
 *
 * Pure and deterministic: no randomness at all.
 */
import { emit, sweepBody } from './core';
import type { CombatState } from './types';
import { inWall } from './walls';

/** How far from where the Warden fell the creature's ring is drawn, nearest first. */
const SEAT_OUT = [400, 480, 320, 560] as const;
/** Directions tried, as turns away from "straight past the Warden" (radians). */
const SEAT_TURN = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI] as const;
/** Open ground the seat needs around it: the traveller is never nearer than this. */
const SEAT_CLEAR = 170;
/** The seat keeps this far inside the arena (the page's chrome needs the room, top and bottom). */
const SEAT_EDGE_X = 320;
const SEAT_EDGE_TOP = 430;
const SEAT_EDGE_BOTTOM = 330;
/** The traveller must have somewhere to walk in from: at least this far from the seat. */
const SEAT_MIN_GAP = 430;

/**
 * The fight is over for good: every wind-up, shot and patch of harm is gone, the stage's pulses
 * stop, and what was left to gather is in the pack (Use becomes "offer" from here, so nothing
 * could be picked up later; a `gathered` event is emitted for each, after clearing the event
 * list). Hollows still standing stay as they are: `breakWarden` stilled them. Returns how many
 * things were gathered.
 */
export function settleGlade(s: CombatState): number {
  const t = s.traveller;
  s.events.length = 0;
  s.telegraphs.length = 0;
  s.projectiles.length = 0;
  s.hazards.length = 0;
  for (const p of s.pulses) p.stopped = true;
  s.front = null;
  s.chill = 0;
  s.inMurk = false;
  s.pathMarker = null;
  s.exitArmed = false;
  t.swing = -1;
  t.sidestepT = 0;
  t.dashT = 0;
  t.hurtT = 0;
  t.invulnerable = 0;
  t.eatT = 0;
  t.eating = null;
  t.rooted = 0;
  t.burning = 0;
  t.soaked = 0;
  t.slowed = 0;
  t.inBramble = false;
  t.pushX = 0;
  t.pushY = 0;
  t.holdProgress = 0;
  t.moving = false;
  let taken = 0;
  for (let i = 0; i < s.nodes.length; i++) {
    const n = s.nodes[i]!;
    if (n.taken) continue;
    n.taken = true;
    t.loot[n.resource] = (t.loot[n.resource] ?? 0) + n.amount;
    emit(s, { type: 'gathered', node: i, resource: n.resource, amount: n.amount });
    taken++;
  }
  return taken;
}

/** Where the Warden of this stage stands (its encounter), or the middle of the ground. */
export function wardenGround(s: CombatState, out: { x: number; y: number }): void {
  const encs = s.stage.encounters;
  for (let i = encs.length - 1; i >= 0; i--) {
    const e = encs[i]!;
    if (e.warden) {
      out.x = e.x;
      out.y = e.y;
      return;
    }
  }
  out.x = s.stage.width / 2;
  out.y = s.stage.height / 2;
}

/**
 * A Warden's ground opened after the fact (the keeper was left waiting, and the traveller has
 * come back): cleared, nobody on it, nothing to gather (it was gathered, or left, the day the
 * Warden fell), nothing that harms. The loot of the pack is untouched. `fall` receives where the
 * Warden fell.
 */
export function openMended(s: CombatState, fall: { x: number; y: number }): void {
  s.status = 'cleared';
  s.hollows.length = 0;
  s.wardenId = -1;
  s.stray = null;
  for (const e of s.encounters) e.state = 'cleared';
  for (const n of s.nodes) n.taken = true;
  settleGlade(s);
  s.events.length = 0;
  wardenGround(s, fall);
}

function seatOk(s: CombatState, x: number, y: number): boolean {
  const st = s.stage;
  if (x < SEAT_EDGE_X || x > st.width - SEAT_EDGE_X) return false;
  if (y < SEAT_EDGE_TOP || y > st.height - SEAT_EDGE_BOTTOM) return false;
  if (inWall(s, x, y, SEAT_CLEAR)) return false;
  for (const o of st.obstacles) {
    const min = o.r + SEAT_CLEAR;
    if ((o.x - x) * (o.x - x) + (o.y - y) * (o.y - y) < min * min) return false;
  }
  for (const h of s.hollows) {
    if (h.broken) continue;
    const min = h.radius + 120;
    if ((h.x - x) * (h.x - x) + (h.y - y) * (h.y - y) < min * min) return false;
  }
  return true;
}

/**
 * Where the creature's ring is drawn: beside where the Warden fell (`fx`, `fy`), on open ground
 * clear of rocks, walls and the ones still standing, on the far side from the traveller so there
 * is a walk in to make (`BEFRIEND_RULES.startGap` is the meadow's; here the fight decides where
 * you stand, and the seat keeps at least `SEAT_MIN_GAP`). Writes `out`; always finds somewhere
 * (the last resort is the fall point itself, pulled inside the arena).
 */
export function gladeSeat(s: CombatState, fx: number, fy: number, out: { x: number; y: number }) {
  const t = s.traveller;
  let dx = fx - t.x;
  let dy = fy - t.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) {
    // Standing on the spot: toward the middle of the ground.
    dx = s.stage.width / 2 - fx || 1;
    dy = 0;
  }
  const base = Math.atan2(dy, dx);
  for (let pass = 0; pass < 2; pass++) {
    for (const out0 of SEAT_OUT) {
      for (const turn of SEAT_TURN) {
        const a = base + turn;
        const x = fx + Math.cos(a) * out0;
        // The ground is drawn flattened: a step up or down the page is half a step across.
        const y = fy + Math.sin(a) * out0 * 0.6;
        if (!seatOk(s, x, y)) continue;
        // Second pass: anywhere clear will do, however near the traveller stands.
        if (pass === 0 && Math.hypot(x - t.x, y - t.y) < SEAT_MIN_GAP) continue;
        out.x = Math.round(x);
        out.y = Math.round(y);
        return;
      }
    }
  }
  const st = s.stage;
  out.x = Math.round(Math.max(SEAT_EDGE_X, Math.min(st.width - SEAT_EDGE_X, fx)));
  out.y = Math.round(Math.max(SEAT_EDGE_TOP, Math.min(st.height - SEAT_EDGE_BOTTOM, fy)));
}

/**
 * Stand the traveller `gap` px from the seat (the meadow's opening distance), on its left when
 * there is room and its right when there is not, clear of rocks and walls.
 */
export function standOff(s: CombatState, seat: { x: number; y: number }, gap: number): void {
  const t = s.traveller;
  const left = seat.x - gap >= t.radius + 80;
  t.x = left ? seat.x - gap : seat.x + gap;
  t.y = seat.y + 30;
  t.fx = left ? 1 : -1;
  t.fy = 0;
  t.moving = false;
  sweepBody(s, t, t.x, t.y);
}

/**
 * The traveller walks (`mx`, `my`: any length; over 1 is walked as 1) at `speed` px a second,
 * stopped by rocks, walls and the edge of the ground like any walk on the road. Nothing else
 * moves and nothing can be struck, gathered or stepped into.
 */
export function walkGlade(s: CombatState, mx: number, my: number, speed: number, dt: number): void {
  const t = s.traveller;
  const len = Math.hypot(mx, my);
  if (len < 0.01) {
    t.moving = false;
    return;
  }
  const k = len > 1 ? 1 / len : 1;
  const x0 = t.x;
  const y0 = t.y;
  t.x += mx * k * speed * dt;
  t.y += my * k * speed * dt;
  t.fx = mx / len;
  t.fy = my / len;
  t.moving = true;
  sweepBody(s, t, x0, y0);
}
