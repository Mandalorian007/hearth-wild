/** Prints the room table for the workstream log: `pnpm exec tsx games/hearthwild/rules/hearth/print-room.ts`. */
import { HEARTH } from '../../content/hearth';
import { createHearth, radiusAt } from './core';
import { roomThroughStory } from './room';
import { cellsGained, freeLitCells, litCells, roomGained, TOP_RANK } from './selectors';

const bare = createHearth(7);
console.log('\n### Bare meadow\n');
console.log('| Level | Radius | Lit cells | Free lit cells | Cells gained | Room gained (2×2) |');
console.log('|---|---|---|---|---|---|');
for (let rank = 1; rank <= TOP_RANK; rank++) {
  const gained = rank > 1 ? cellsGained(bare, rank - 1, rank) : 0;
  const room = rank > 1 ? roomGained(bare, rank - 1, rank) : 0;
  console.log(
    `| ${rank} | ${radiusAt(rank)} | ${litCells(radiusAt(rank))} | ${freeLitCells(bare, rank)} | ${gained} | ${room} |`,
  );
}

for (const [name, base, per] of [
  ['before (640 + 60 a level)', 640, 60],
  [
    `after (${HEARTH.warmBase} + ${HEARTH.warmPerRank} a level)`,
    HEARTH.warmBase,
    HEARTH.warmPerRank,
  ],
] as const) {
  console.log(`\n### The story, ideal player, seed 7: ${name}\n`);
  console.log(
    '| Home from | Level | Radius | Lit cells | Free lit cells | Next worksite | Lit spots | Wholly lit | At once | Left for a second |',
  );
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  for (const r of roomThroughStory(7, base, per)) {
    console.log(
      `| ${r.from} | ${r.rank} | ${r.radius} | ${r.lit} | ${r.freeLit} | ${r.next} | ${r.spots} | ${r.whollyLit} | ${r.atOnce} | ${r.secondWorst} to ${r.secondMiddle} |`,
    );
  }
}
