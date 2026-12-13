import { describe, expect, it } from 'vitest';
import { createHearth } from '../rules/hearth/core';
import { TOP_RANK } from '../rules/hearth/selectors';
import { newProgress } from '../rules/progress';
import { KEEPERS, REGIONS } from '../rules/types';
import {
  DISCORD_INVITE_URL,
  discordHref,
  ENDING_PATH,
  ENDING_WORDS,
  FINALE_BUILDING_ROOM,
  finaleCast,
  hoursMinutes,
  linkHost,
  STORY_NUMBERS,
  safeLink,
  storyNumbers,
} from './ending';
import { line } from './lines';
import { PLATE_IDS } from './lines/story';

describe('the Discord link', () => {
  it('is one https invite on discord.gg', () => {
    expect(DISCORD_INVITE_URL).toBe('https://discord.gg/thunderclap');
    expect(discordHref()).toBe(DISCORD_INVITE_URL);
    expect(linkHost(DISCORD_INVITE_URL)).toBe('discord.gg');
  });

  it('shows no button for a blank, non-https or malformed value', () => {
    for (const bad of [
      '',
      '   ',
      null,
      undefined,
      'http://discord.gg/thunderclap',
      'discord.gg/thunderclap',
      '//discord.gg/thunderclap',
      'javascript:alert(1)',
      'data:text/html,hello',
      'https://',
      'https:// discord.gg/x',
      'https://discord.gg/a b',
      'https://user:pass@discord.gg/x',
      'ftp://discord.gg/x',
    ]) {
      expect(safeLink(bad), String(bad)).toBeNull();
    }
  });

  it('keeps a good link as written, trimmed', () => {
    expect(safeLink('  https://discord.gg/thunderclap ')).toBe('https://discord.gg/thunderclap');
    expect(safeLink('HTTPS://example.org/a?b=1')).toBe('HTTPS://example.org/a?b=1');
    expect(linkHost('https://www.example.org/a')).toBe('example.org');
    expect(linkHost('nonsense')).toBe('');
  });
});

describe('the story in numbers', () => {
  it('reads a new save as a first day with nothing yet', () => {
    const rows = storyNumbers(newProgress(), createHearth(1), TOP_RANK);
    expect(rows.map((r) => r.id)).toEqual([...STORY_NUMBERS]);
    const by = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(by.days?.value).toBe(1);
    expect(by.keepers).toMatchObject({ of: KEEPERS.length });
    expect(by.level).toMatchObject({ of: TOP_RANK });
    expect(by.falls?.value).toBe(0);
    expect(by.time?.value).toBe(0);
    for (const r of rows) expect(Number.isInteger(r.value) && r.value >= 0, r.id).toBe(true);
  });

  it('counts what the save records, and only raised buildings', () => {
    const hearth = createHearth(7);
    const progress = newProgress();
    hearth.day = 23;
    hearth.rank = 4;
    hearth.light = 310.7;
    hearth.gear = { staff: 2, cloak: 1, pack: 3 };
    hearth.tally.made.berries = 40;
    hearth.tally.made.ingots = 6;
    const before = hearth.buildings.filter((b) => b.built).length;
    hearth.buildings.push(
      { ...hearth.buildings[0]!, uid: 901, kind: 'forge', x: 3, y: 1, built: true },
      { ...hearth.buildings[0]!, uid: 902, kind: 'nest', x: -4, y: 2, built: false },
    );
    progress.stats.falls = 5;
    progress.stats.timeMs = 125 * 60000 + 59000;
    const by = Object.fromEntries(storyNumbers(progress, hearth, TOP_RANK).map((r) => [r.id, r]));
    expect(by.days?.value).toBe(23);
    expect(by.level?.value).toBe(4);
    expect(by.light?.value).toBe(310);
    expect(by.gear?.value).toBe(6);
    expect(by.goods?.value).toBe(46);
    expect(by.buildings?.value).toBe(before + 1);
    expect(by.falls?.value).toBe(5);
    expect(by.time?.value).toBe(125);
    expect(hoursMinutes(125)).toEqual({ hours: 2, minutes: 5 });
  });

  it('has a label for every number', () => {
    for (const id of STORY_NUMBERS) {
      expect(line(`ending.numbers.${id}`), id).not.toBe(`ending.numbers.${id}`);
    }
  });
});

describe('the last picture', () => {
  it('casts this hearth: its keepers, its raised buildings by side, its freed regions', () => {
    const hearth = createHearth(3);
    const progress = newProgress();
    const first = hearth.buildings[0]!;
    hearth.buildings = [
      { ...first, uid: 1, kind: 'forge', x: 4, y: 2, built: true },
      { ...first, uid: 2, kind: 'nest', x: -3, y: -1, built: true },
      { ...first, uid: 3, kind: 'still', x: 0, y: 5, built: false },
      { ...first, uid: 4, kind: 'gardenBed', x: -6, y: 2, built: true },
    ];
    const keeper = hearth.keepers[0]!;
    hearth.keepers = [
      { ...keeper, id: 'pailican' },
      { ...keeper, id: 'twigjack' },
    ];
    progress.freed = ['highDraught', 'greenwake'];
    const cast = finaleCast(progress, hearth);
    expect(cast.keepers).toEqual(['pailican', 'twigjack']);
    expect(cast.buildings).toEqual([
      { kind: 'nest', side: -1 },
      { kind: 'gardenBed', side: -1 },
      { kind: 'forge', side: 1 },
    ]);
    expect(cast.freed).toEqual(progress.freed.filter((r) => REGIONS.includes(r)));
    expect(FINALE_BUILDING_ROOM).toBeGreaterThanOrEqual(20);
  });
});

describe('the pages of each answer', () => {
  it('uses real plates and real lines, and only the warm ending has the picture', () => {
    for (const pages of Object.values(ENDING_WORDS)) {
      expect(pages.length).toBeGreaterThan(0);
      for (const p of pages) {
        expect(PLATE_IDS).toContain(p.plate);
        for (const id of [p.title, ...p.body]) expect(line(id), id).not.toBe(id);
      }
    }
    expect(ENDING_PATH.mend).toEqual(['words', 'home', 'numbers', 'thanks']);
    expect(ENDING_PATH.keep).toEqual(['words', 'numbers', 'thanks']);
  });
});
