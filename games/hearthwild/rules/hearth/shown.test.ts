import { describe, expect, it } from 'vitest';
import { GEAR_DEFS } from '../../content/gear';
import { GEAR, MAX_SLOTS, RESOURCES } from '../types';
import { addKeeper, addLoot, gatherByHand, queueUpgrade } from './actions';
import { createHearth } from './core';
import { stockChips } from './selectors';
import { SHOWN_THINGS, shown } from './shown';
import { playStory } from './story';
import { build, home, nestAll } from './testkit';

describe('nothing is shown before it works (D-054)', () => {
  it('shows a new hearth nothing but what the traveller can use', () => {
    const state = createHearth(1);
    for (const thing of SHOWN_THINGS) expect(shown(state, thing), thing).toBe(false);
  });

  it('answers for every good, slot and gear, and says no to what it does not know', () => {
    for (const res of RESOURCES) expect(SHOWN_THINGS).toContain(`goods:${res}`);
    for (const gear of GEAR) expect(SHOWN_THINGS).toContain(`gear:${gear}`);
    for (let i = 0; i < MAX_SLOTS; i++) expect(SHOWN_THINGS).toContain(`slot:${i}`);
    expect(shown(createHearth(1), `slot:${MAX_SLOTS}`)).toBe(false);
    expect(shown(createHearth(1), 'nonsense' as never)).toBe(false);
  });

  it('counts a good once the store has held it, and agrees with the store chips', () => {
    const state = createHearth(1);
    const bush = state.nodes.find((n) => n.res === 'berries')!;
    expect(shown(state, 'goods:berries')).toBe(false);
    expect(shown(state, 'pack')).toBe(false);
    expect(shown(state, 'bite')).toBe(false);
    gatherByHand(state, bush.id);
    expect(shown(state, 'goods:berries')).toBe(true);
    expect(shown(state, 'pack')).toBe(true);
    expect(shown(state, 'bite')).toBe(true);
    expect(shown(state, 'goods:tonics')).toBe(false);
    addLoot(state, { ore: 1 });
    for (const res of RESOURCES) {
      expect(shown(state, `goods:${res}`)).toBe(stockChips(state).some((c) => c.res === res));
    }
  });

  it('hides the bite when only the keepers’ supper is in the store', () => {
    const state = home(['twigjack', 'grubble'], { berries: 3 });
    expect(shown(state, 'bite')).toBe(false);
    addLoot(state, { berries: 1 });
    expect(shown(state, 'bite')).toBe(true);
    const tonic = home(['twigjack', 'grubble'], { berries: 0, tonics: 1 });
    expect(shown(tonic, 'bite')).toBe(true);
  });

  it('shows the Plans and Ledger buttons and the first slot with the first keeper', () => {
    const state = createHearth(1);
    addKeeper(state, 'twigjack');
    expect(shown(state, 'plans')).toBe(true);
    expect(shown(state, 'ledger')).toBe(true);
    expect(shown(state, 'slot:0')).toBe(true);
    for (let i = state.slots; i < MAX_SLOTS; i++) expect(shown(state, `slot:${i}`)).toBe(false);
    state.slots = 3;
    expect(shown(state, 'slot:2')).toBe(true);
    expect(shown(state, 'slot:3')).toBe(false);
  });

  it('shows a gear row when its maker is home, and keeps it once the gear is made', () => {
    // The first staff is bound by the traveller: its row waits only for wood in the store.
    expect(GEAR_DEFS.staff[0]!.maker).toBeNull();
    const fresh = createHearth(1);
    expect(shown(fresh, 'gear:staff')).toBe(false);
    fresh.seen.push('wood');
    expect(shown(fresh, 'gear:staff')).toBe(true);

    const state = home(['tumblemoss'], { berries: 20, ...GEAR_DEFS.cloak[0]!.cost });
    expect(GEAR_DEFS.cloak[0]!.maker).toBe('tumblemoss');
    expect(shown(state, 'gear:cloak')).toBe(true);
    for (const gear of GEAR) {
      const maker = GEAR_DEFS[gear][0]!.maker;
      if (maker !== null) expect(shown(state, `gear:${gear}`), gear).toBe(maker === 'tumblemoss');
    }
    expect(GEAR.some((gear) => !shown(state, `gear:${gear}`))).toBe(true);
    nestAll(state);
    build(state, 'gardenBed');
    expect(queueUpgrade(state, 'cloak').ok).toBe(true);
    state.keepers.length = 0;
    expect(shown(state, 'gear:cloak')).toBe(true);
    state.gearQueue.length = 0;
    expect(shown(state, 'gear:cloak')).toBe(false);
    state.gear.cloak = 1;
    expect(shown(state, 'gear:cloak')).toBe(true);
  });

  it('keeps tonics out of sight until the first one is brewed, and never hides a thing again', () => {
    let seenTonic = false;
    const was = new Map<string, boolean>();
    let checks = 0;
    playStory('ideal', 7, {
      onStep: (state) => {
        if (state.tally.made.tonics > 0 || state.stock.tonics > 0) seenTonic = true;
        expect(shown(state, 'goods:tonics')).toBe(seenTonic);
        for (const thing of SHOWN_THINGS) {
          if (thing === 'bite') continue;
          const now = shown(state, thing);
          if (was.get(thing)) expect(now, `${thing} on day ${state.day}`).toBe(true);
          was.set(thing, now);
        }
        checks++;
      },
    });
    expect(seenTonic).toBe(true);
    expect(checks).toBeGreaterThan(10);
    // By the end everything the hearth can show is shown.
    for (const thing of SHOWN_THINGS)
      if (thing !== 'bite') expect(was.get(thing), thing).toBe(true);
  });
});
