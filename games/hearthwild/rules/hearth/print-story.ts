/** Prints the pacing table for the workstream log: `pnpm exec tsx games/hearthwild/rules/hearth/print-story.ts`. */
import { hearthLine } from '../../content/lines/hearth';
import { KEEPERS } from '../types';
import { playStory, type StoryStyle } from './story';

const ROMAN = ['', 'I', 'II', 'III'];

for (const style of ['ideal', 'neglectful'] as StoryStyle[]) {
  const story = playStory(style, 7);
  console.log(`\n### ${style} (seed 7)\n`);
  console.log(
    '| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built |',
  );
  console.log('|---|---|---|---|---|---|---|---|---|');
  for (const h of story.homecomings) {
    const tiers = KEEPERS.filter((k) => h.tiers[k])
      .map((k) => `${k.slice(0, 4)} ${ROMAN[h.tiers[k]!]}`)
      .join(', ');
    console.log(
      `| ${h.from} | ${h.day} | ${h.rank} | ${h.warmth} | ${h.slots} | ${tiers || '-'} | ${h.dimmed.length} | ${h.gear.staff}/${h.gear.cloak}/${h.gear.pack} | ${h.buildings} |`,
    );
  }
  for (const h of story.homecomings) {
    console.log(`\n${h.from} (day ${h.day}) stock ${JSON.stringify(h.stock)}`);
    for (const l of h.report.lines) console.log(`  [${l.tone}] ${hearthLine(l.id, l.params)}`);
  }
}
