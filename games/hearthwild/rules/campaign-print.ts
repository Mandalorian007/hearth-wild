/**
 * Prints the economy tables for docs/workstreams/economy.md:
 * `pnpm exec tsx games/hearthwild/rules/campaign-print.ts`.
 */
import { REGION_LIGHT, regionLoot } from '../content/regions';
import { type Campaign, playCampaign, type Trip } from './campaign';
import type { StoryStyle } from './hearth/story';
import { DESTINATIONS } from './progress';
import { type ExpeditionKit, KEEPERS, RESOURCES, type Stock } from './types';

/** Seeds played: 1..SEEDS (the softness target is stated over seeds 1–8). */
const SEEDS = 8;
const ROMAN = ['', 'I', 'II', 'III'];
const SHORT: Record<string, string> = {
  galeStep: 'Gale',
  rootSnare: 'Root',
  tideWall: 'Tide',
  stoneSkin: 'Stone',
  kilnBreath: 'Kiln',
  chainSpark: 'Spark',
};
const seeds = Array.from({ length: SEEDS }, (_, i) => i + 1);
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const range = (v: number[]) => {
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  return lo === hi ? `${Math.round(lo)}` : `${Math.round(lo)}–${Math.round(hi)}`;
};
const goods = (s: Partial<Stock>) =>
  RESOURCES.filter((r) => (s[r] ?? 0) > 0)
    .map((r) => `${s[r]} ${r}`)
    .join(', ') || 'none';
const kitText = (k: ExpeditionKit) =>
  `${k.maxFlame} | ${k.staffLevel} | ${
    k.loadout
      .map((b) =>
        b ? `${SHORT[b.blessing]} ${ROMAN[b.tier]}${b.dimmed ? ' (dim)' : ''}` : 'empty',
      )
      .join(', ') || 'none'
  } | ${k.berries} | ${k.tonics}`;

console.log('### Yield (content)\n\n| Destination | Nodes | Light (nominal) |\n|---|---|---|');
for (const d of DESTINATIONS)
  console.log(`| ${d} | ${goods(regionLoot(d))} | ${REGION_LIGHT[d]} |`);

for (const style of ['ideal', 'neglectful'] as StoryStyle[]) {
  const t0 = Date.now();
  const runs: Campaign[] = seeds.map((seed) => playCampaign(style, seed));
  console.log(
    `\n## ${style} (seeds ${seeds[0]}–${seeds[seeds.length - 1]}, ${Date.now() - t0} ms)`,
  );
  const first = runs[0]!;

  console.log(
    '\n### Pacing (seed 1; the hearth as the traveller walks in)\n\n| Home from | Day | Rank | Warmth | Slots | Tiers | Dimmed | Staff/Cloak/Pack | Built | Store |\n|---|---|---|---|---|---|---|---|---|---|',
  );
  for (const h of first.homecomings) {
    const tiers = KEEPERS.filter((k) => h.tiers[k])
      .map((k) => `${k.slice(0, 4)} ${ROMAN[h.tiers[k]!]}`)
      .join(', ');
    console.log(
      `| ${h.from} | ${h.day} | ${h.rank} | ${h.warmth} | ${h.slots} | ${tiers || '-'} | ${h.dimmed.length} | ${h.gear.staff}/${h.gear.cloak}/${h.gear.pack} | ${h.buildings} | ${goods(h.stock)} |`,
    );
  }
  console.log('\nRank / slots across seeds:');
  for (let i = 0; i < DESTINATIONS.length; i++) {
    const hs = runs.map((r) => r.homecomings[i]!);
    console.log(
      `  ${DESTINATIONS[i]}: rank ${range(hs.map((h) => h.rank))}, warmth ${range(hs.map((h) => h.warmth))}, slots ${range(hs.map((h) => h.slots))}, staff ${range(hs.map((h) => h.gear.staff))}, cloak ${range(hs.map((h) => h.gear.cloak))}, pack ${range(hs.map((h) => h.gear.pack))}, dimmed ${range(hs.map((h) => h.dimmed.length))}`,
    );
  }

  console.log(
    '\n### Kit carried (seed 1)\n\n| To | Max flame | Staff | Blessings | Berries | Tonics |\n|---|---|---|---|---|---|',
  );
  for (const t of first.trips) {
    console.log(`| ${t.to}${t.attempt > 1 ? ` (try ${t.attempt})` : ''} | ${kitText(t.kit)} |`);
  }

  console.log(
    '\n### Expeditions\n\n| To | Won first try | Falls | Fight time (s) | Damage taken, mean (range) | % of lantern | Flame at the end | Light | Eaten (berries, tonics) | Loot |\n|---|---|---|---|---|---|---|---|---|---|',
  );
  for (const d of DESTINATIONS) {
    const all: Trip[] = runs.flatMap((r) => r.trips.filter((t) => t.to === d));
    const firsts = all.filter((t) => t.attempt === 1);
    const won = all.filter((t) => t.won);
    const dmg = firsts.map((t) => t.damageTaken);
    const pct = mean(firsts.map((t) => t.damageTaken / t.kit.maxFlame)) * 100;
    console.log(
      `| ${d} | ${firsts.filter((t) => t.won).length}/${firsts.length} | ${all.length - won.length} | ${range(won.map((t) => t.seconds))} | ${Math.round(mean(dmg))} (${range(dmg)}) | ${Math.round(pct)}% | ${range(won.map((t) => t.stages[t.stages.length - 1]!.flame))} / ${range(won.map((t) => t.kit.maxFlame))} | ${range(runs.map((r) => r.trips.filter((t) => t.to === d).reduce((a, t) => a + t.light, 0)))} | ${range(firsts.map((t) => t.berriesEaten))}, ${range(firsts.map((t) => t.tonicsEaten))} | ${goods(won[0]?.loot ?? {})} |`,
    );
  }
  console.log('\nPer stage, mean damage taken (first tries):');
  const byStage = new Map<string, number[]>();
  for (const r of runs) {
    for (const t of r.trips) {
      if (t.attempt > 1) continue;
      for (const s of t.stages)
        byStage.set(s.stage, [...(byStage.get(s.stage) ?? []), s.damageTaken]);
    }
  }
  console.log(
    [...byStage].map(([id, v]) => `  ${id}: ${Math.round(mean(v))} (${range(v)})`).join('\n'),
  );
}
