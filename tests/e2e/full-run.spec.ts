/**
 * The whole story, played: New story → the prologue → the hearth's first visit by real keys →
 * the road sign → the map → each region's three glades (the rules bot holds the controls,
 * `?bot=1`) → the keeper's meadow by real keys → the homecoming page → the chores a player
 * does at home (a nest, the new blessing, the pack, a night's rest) → … → the Ringworks → the
 * last page → the ending → the credits → the hearth.
 *
 * Nothing is passed through `__hw.flow`: every scene change comes from a key, a click or the
 * bot's hands. `__hw` is only read, to check the save says what the screen says.
 *
 * It is long (about 12 minutes at the default pace). `FULL_RUN_PACE=1` plays the bot's fights
 * in real time (about 30 minutes); `FULL_RUN_SEED` changes the seed. A fall is not a failure:
 * a careless hearth falls sometimes, and the run then does what a player does: wakes at the
 * hearth, reads why, and sets out again.
 */
import type { Page } from '@playwright/test';
import { turnToTheEnd } from './ending-steps';
import { expect, test } from './fixtures';
import { action, boot, DEV_URL, panel, readStory, screen, shot } from './helpers';
import {
  askForGear,
  type Chores,
  carryBlessings,
  closeHomecomingPage,
  followChip,
  hearthHud,
  hurryBot,
  momentsLine,
  openHearthstone,
  playFirstVisit,
  playMeadow,
  readHomecoming,
  readOpenChapter,
  restUntilMorning,
  type SavedGame,
  type StageNote,
  saved,
  setDownWork,
  setQuery,
  takeRoad,
  upgradeBuildings,
  waitWhere,
  watchStage,
} from './play-steps';

const PACE = Math.max(1, Number(process.env.FULL_RUN_PACE) || 8);
const SEED = Number(process.env.FULL_RUN_SEED) || 11;
/** The longest a stage may take, in real time. */
const STAGE_MS = Math.round(420_000 / PACE) + 60_000;

const ROAD = [
  { region: 'highDraught', keeper: 'twigjack', blessing: 'galeStep', turn: false },
  { region: 'greenwake', keeper: 'tumblemoss', blessing: 'rootSnare', turn: true },
  { region: 'lowFens', keeper: 'pailican', blessing: 'tideWall', turn: true },
  { region: 'shalefall', keeper: 'grubble', blessing: 'stoneSkin', turn: true },
  { region: 'cinderSteps', keeper: 'kilnback', blessing: 'kilnBreath', turn: true },
  { region: 'stormfield', keeper: 'glimmoth', blessing: 'chainSpark', turn: true },
] as const;

interface Trip {
  to: string;
  attempt: number;
  stages: StageNote[];
  fell: boolean;
}
const trips: Trip[] = [];
const visits: {
  after: string;
  chores: Chores;
  work: string[];
  gear: string[];
  upgrades: number;
  hearth: SavedGame['hearth'];
}[] = [];

const beat = (page: Page, name: string) => shot(page, `full-run-${name}`);

/** From the map: set out for `dest`, reading its chapter page the first time. */
async function setOut(page: Page, dest: string, attempt: number): Promise<void> {
  await setQuery(page, 'bot', '1');
  await setQuery(page, 'seed', String(SEED + (attempt - 1) * 97));
  await action(page, `place-${dest}`).click();
  await expect(action(page, `embark-${dest}`)).toBeEnabled();
  await action(page, `embark-${dest}`).click();
  const at = await waitWhere(page, ['story', 'expedition', 'befriend']);
  if (at === 'story') {
    const chapter = await readOpenChapter(page);
    expect(chapter).toBe(dest === 'ringworks' ? 'ringworks' : `chapter.${dest}`);
  }
}

/**
 * Play the road to `dest` until its last stage is cleared, setting out again after a fall.
 * Leaves the page on what follows the last stage (the meadow, or the last page).
 */
async function playRoad(page: Page, dest: string, stageCount: number): Promise<void> {
  for (let attempt = 1; attempt <= 5; attempt++) {
    await setOut(page, dest, attempt);
    const trip: Trip = { to: dest, attempt, stages: [], fell: false };
    trips.push(trip);
    let at = await waitWhere(page, ['expedition', 'befriend']);
    while (at === 'expedition') {
      const root = screen(page, 'expedition');
      await expect(root).toHaveAttribute('data-destination', dest);
      const stage = Number(await root.getAttribute('data-stage'));
      // The meadow after the last glade is played by hand: the bot lets go of the next scene.
      if (stage === stageCount && dest !== 'ringworks') await setQuery(page, 'bot', null);
      if (trip.stages.length === 0) await beat(page, `${dest}-stage${stage}-try${attempt}`);
      const note = await watchStage(page, STAGE_MS);
      trip.stages.push(note);
      at = await waitWhere(page, ['expedition', 'befriend', 'ending', 'homecoming'], 60_000);
      if (note.status === 'fell') break;
    }
    if (at !== 'homecoming') return;

    // The lantern guttered. Wake at the hearth, read why, mend what can be mended, go again.
    trip.fell = true;
    const home = await readHomecoming(page);
    expect(home.kind).toBe('fell');
    await beat(page, `${dest}-fell-try${attempt}`);
    await closeHomecomingPage(page);
    await expect(hearthHud(page)).toBeVisible();
    const s = await saved(page);
    expect(s.falls).toBeGreaterThan(0);
    expect(s.run).toBeNull();
    await homeVisit(page, `${dest} (fell)`, null);
    await takeRoad(page);
  }
  throw new Error(`fell five times on the road to ${dest}`);
}

/**
 * The visit between two roads, as an attentive player makes it: what the chip asks (a nest,
 * the new blessing), what the homecoming page and the ledger ask (a building for a keeper
 * with nothing to do, gear when the store can pay), the pack, and a night's rest.
 */
async function homeVisit(page: Page, after: string, blessing: string | null): Promise<void> {
  await expect(hearthHud(page)).toBeVisible();
  const chores = await followChip(page);
  const work: string[] = [];
  const kind = await setDownWork(page, visits.length * 2 + 3);
  if (kind) {
    work.push(kind);
    const raise = await followChip(page, 6);
    chores.steps.push(`[${kind}]`, ...raise.steps);
    chores.built += raise.built;
    chores.work.push(...raise.work);
    chores.gear.push(...raise.gear);
  }
  const upgrades = await upgradeBuildings(page);

  // Whatever the chip said, a player checks what they carry and wear before the road.
  await openHearthstone(page);
  chores.carried.push(...(await carryBlessings(page)));
  if (blessing) await beat(page, `hearthstone-after-${after}`);
  await page.keyboard.press('Escape');
  await expect(page.locator('.tc-panel')).toHaveCount(0);
  const gear = await askForGear(page);

  await openHearthstone(page);
  const before = await saved(page);
  await restUntilMorning(page);
  const s = await saved(page);
  expect(s.hearth?.day).toBe((before.hearth?.day ?? 0) + 1);
  // The morning may ask for something new (a plan to raise, the pack).
  const more = await followChip(page, 8);
  chores.steps.push('rest', ...more.steps);
  chores.built += more.built;
  chores.packed ||= more.packed;
  chores.work.push(...more.work);
  chores.gear.push(...more.gear);
  const end = await saved(page);
  visits.push({ after, chores, work, gear, upgrades, hearth: end.hearth });
  if (blessing) {
    // Every open slot carries a blessing while there is one on the bench to put there.
    const open = end.hearth?.slots ?? 0;
    const carried = (end.hearth?.loadout ?? []).slice(0, open);
    if (open >= end.befriended.length) expect(carried).toContain(blessing);
    expect(carried.filter((b) => b !== null).length).toBe(Math.min(open, end.befriended.length));
  }
}

test.describe('the whole story', () => {
  // Moments are taken the way a player takes them (play-steps `takeMoments`), and counted.
  test.use({ takeMoments: false });
  test('is played from New story to an ending through the real scenes', async ({ page }) => {
    test.setTimeout(Math.round((30 * 60_000) / Math.min(PACE, 2)) + 20 * 60_000);
    await hurryBot(page, PACE);
    await boot(page, `${DEV_URL}?seed=${SEED}`);

    // ── Title → prologue → the first visit, by real keys ──────────────────────────────────
    await beat(page, 'title');
    await action(page, 'new-story').click();
    await expect(screen(page, 'story')).toHaveAttribute('data-chapter', 'prologue');
    await beat(page, 'prologue');
    await readStory(page);
    await playFirstVisit(page, (name) => beat(page, name));
    {
      const s = await saved(page);
      expect(s.beats).toContain('prologue');
      expect(s.hearth?.pack.berries ?? 0).toBeGreaterThan(0);
      expect(s.freed).toEqual([]);
    }
    await beat(page, 'map-first');
    await expect(action(page, 'place-greenwake')).toHaveAttribute('data-state', 'locked');

    // ── Six regions ───────────────────────────────────────────────────────────────────────
    for (const [i, stop] of ROAD.entries()) {
      const light0 = (await saved(page)).hearth?.light ?? 0;
      await playRoad(page, stop.region, 3);

      // The meadow, by hand.
      await expect(screen(page, 'befriend')).toHaveAttribute('data-keeper', stop.keeper);
      const meadow = await playMeadow(page, (name) => beat(page, name));
      expect(meadow.keeper).toBe(stop.keeper);

      // Home, with the keeper: the page says so and the save agrees.
      const home = await readHomecoming(page);
      expect(home.kind).toBe('keeper');
      await expect(
        panel(page, 'hw-homecoming-panel').locator('[data-role="new-keeper"]'),
      ).toBeVisible();
      await beat(page, `homecoming-${stop.region}`);
      {
        const s = await saved(page);
        expect(s.freed).toEqual(ROAD.slice(0, i + 1).map((r) => r.region));
        expect(s.befriended).toContain(stop.keeper);
        expect(s.hearth?.keepers).toContain(stop.keeper);
        expect(s.hearth?.light ?? 0).toBeGreaterThan(light0);
        expect(s.run).toBeNull();
      }
      await closeHomecomingPage(page);
      if (stop.turn) expect(await readOpenChapter(page)).toBe(`turn.${stop.region}`);
      await expect(hearthHud(page)).toBeVisible();

      // Chores, then the road again.
      await homeVisit(page, stop.region, stop.blessing);
      await beat(page, `hearth-after-${stop.region}`);

      if (i === 1) {
        // Close the book at home and open it again: the hearth is as it was left.
        const before = await saved(page);
        await boot(page, `${DEV_URL}?seed=${SEED}`);
        await action(page, 'continue').click();
        await expect(hearthHud(page)).toBeVisible();
        const after = await saved(page);
        expect(after.freed).toEqual(before.freed);
        expect(after.hearth?.keepers).toEqual(before.hearth?.keepers);
        expect(after.hearth?.loadout).toEqual(before.hearth?.loadout);
        expect(after.hearth?.light).toBe(before.hearth?.light);
      }
      await takeRoad(page);
      const next = ROAD[i + 1]?.region ?? 'ringworks';
      await expect(action(page, `place-${stop.region}`)).toHaveAttribute('data-state', 'freed');
      await expect(action(page, `place-${next}`)).toHaveAttribute('data-state', 'next');

      if (i === 2) {
        // Close the book on the road, one glade in: what was gathered comes home with you.
        await setOut(page, next, 1);
        const note = await watchStage(page, STAGE_MS);
        if (note.status !== 'fell') {
          await expect(screen(page, 'expedition')).toHaveAttribute('data-stage', '2', {
            timeout: 60_000,
          });
          const mid = await saved(page);
          expect(mid.run?.destination).toBe(next);
          expect(mid.run?.light ?? 0).toBeGreaterThan(0);
          expect(mid.stages[next]).toBe(1);
          await boot(page, `${DEV_URL}?seed=${SEED}`);
          await action(page, 'continue').click();
          const back = await readHomecoming(page);
          expect(back.kind).toBe('retreat');
          await beat(page, 'homecoming-after-reload');
          const s = await saved(page);
          expect(s.run).toBeNull();
          expect(s.stages[next]).toBe(1);
          expect(s.hearth?.light ?? 0).toBe((mid.hearth?.light ?? 0) + (mid.run?.light ?? 0));
        } else {
          await readHomecoming(page);
        }
        await closeHomecomingPage(page);
        await takeRoad(page);
      }
    }

    // ── The Ringworks and the last page ───────────────────────────────────────────────────
    await beat(page, 'map-ringworks');
    await playRoad(page, 'ringworks', 2);
    await expect(screen(page, 'ending')).toBeVisible({ timeout: 60_000 });
    await beat(page, 'ending-choice');
    await action(page, 'ending-mend').click();
    await turnToTheEnd(page, 'mend');
    await beat(page, 'the-end');
    await action(page, 'ending-tend').click();
    const last = await readHomecoming(page);
    expect(last.kind).toBe('home');
    await closeHomecomingPage(page);
    await expect(hearthHud(page)).toBeVisible();
    await expect(hearthHud(page)).toHaveAttribute('data-ended', 'true');
    await beat(page, 'hearth-after-ending');
    {
      const s = await saved(page);
      expect(s.ending).toBe('mend');
      expect(s.freed.length).toBe(6);
      expect(s.hearth?.keepers.length).toBe(6);
      expect(s.stages.ringworks).toBe(2);
      expect(s.run).toBeNull();
    }

    // What the run was like, for docs/design/balance.md.
    const falls = trips.filter((t) => t.fell).length;
    console.log(`full run: seed ${SEED}, pace ${PACE}, ${trips.length} trips, ${falls} falls`);
    console.log(`  moments taken: ${momentsLine()}`);
    for (const t of trips) {
      const stages = t.stages
        .map((s) => `${s.stage}:${Math.round(s.flameIn)}→${Math.round(s.flameOut)} ${s.status}`)
        .join('  ');
      console.log(`  ${t.to} try ${t.attempt}${t.fell ? ' FELL' : ''}  ${stages}`);
    }
    // Per road: tries, falls, flame lost to the glades (sum of in minus out, never below 0 for
    // a stage that ended brighter), and the fights' length in game seconds (wall time × pace).
    for (const to of [...ROAD.map((r) => r.region), 'ringworks']) {
      const mine = trips.filter((t) => t.to === to);
      const stages = mine.flatMap((t) => t.stages);
      const lost = stages.reduce((a, s) => a + Math.max(0, s.flameIn - s.flameOut), 0);
      const secs = stages.reduce((a, s) => a + s.seconds, 0) * PACE;
      console.log(
        `  road ${to}: ${mine.length} tries, ${mine.filter((t) => t.fell).length} falls, ` +
          `flame lost ${Math.round(lost)}, about ${Math.round(secs)} game s`,
      );
    }
    for (const v of visits) {
      const h = v.hearth;
      console.log(
        `  home after ${v.after}: day ${h?.day}, rank ${h?.rank}, slots ${h?.slots}, ` +
          `carries ${h?.loadout.filter(Boolean).join(', ') || 'nothing'}, ` +
          `pack ${h?.pack.berries}b ${h?.pack.tonics}t, berries ${h?.stock.berries}, ` +
          `built ${h?.built.join(' ')}; set down ${v.work.join(' ') || '-'}, ` +
          `gear ${v.gear.join(' ') || '-'}, upgrades ${v.upgrades}, raised ${v.chores.built}, ` +
          `by the chip: work ${v.chores.work.join(' ') || '-'}, gear ${v.chores.gear.join(' ') || '-'}, ` +
          `chip ${v.chores.steps.join('>')}` +
          (v.chores.gaveUp ? ` (gave up at ${v.chores.gaveUp})` : ''),
      );
    }
  });
});
