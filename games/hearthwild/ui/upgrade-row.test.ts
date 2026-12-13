// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { GEAR_DEFS } from '../content/gear';
import { addLoot, queueUpgrade } from '../rules/hearth/actions';
import { firstBuilt } from '../rules/hearth/core';
import { build, home } from '../rules/hearth/testkit';
import type { HearthState } from '../rules/hearth/types';
import { type UpgradeView, upgradesOf } from '../rules/hearth/upgrades';
import { opensList, upgradeGives, upgradeLine, upgradeName, upgradeRow } from './upgrade-row';

const row = (state: HearthState, id: string): UpgradeView => {
  const v = upgradesOf(state).find((x) => x.id === id);
  if (!v) throw new Error(`no row ${id}`);
  return v;
};

function empty(state: HearthState): void {
  for (const res of Object.keys(state.stock) as (keyof typeof state.stock)[]) state.stock[res] = 0;
}

/** A hearth where the first cloak can be made: its maker home, its bench standing. */
function cloakHearth(): HearthState {
  const def = GEAR_DEFS.cloak[0]!;
  const state = home(def.maker ? [def.maker] : []);
  if (!firstBuilt(state, def.at)) build(state, def.at);
  empty(state);
  return state;
}

describe('the upgrade row', () => {
  it('ready: name, the number it gives, costs all ticked, who and when, and one button', () => {
    const state = cloakHearth();
    addLoot(state, GEAR_DEFS.cloak[0]!.cost);
    const v = row(state, 'gear:cloak');
    const start = vi.fn();
    const el = upgradeRow(v, start);
    expect(el.dataset.state).toBe('ready');
    expect(el.querySelector('.hw-up-name')!.textContent).toBe('Travelling cloak');
    expect(el.querySelector('.hw-up-gives')!.textContent).toBe('Flame 120 (now 100)');
    const chips = [...el.querySelectorAll<HTMLElement>('.hw-up-cost')];
    expect(chips.length).toBe(Object.keys(v.cost).length);
    expect(chips.every((c) => 'ok' in c.dataset)).toBe(true);
    expect(chips[0]!.textContent).toContain('6 of 6');
    expect(el.querySelector('.hw-up-line')!.textContent).toMatch(/makes it\. Ready in about/);
    const buttons = el.querySelectorAll('button');
    expect(buttons.length).toBe(1);
    expect(buttons[0]!.textContent).toBe('Start it');
    expect(buttons[0]!.getAttribute('aria-label')).toBe('Start it: Travelling cloak');
    expect(buttons[0]!.dataset.key).toBe('gear:cloak');
    buttons[0]!.click();
    expect(start).toHaveBeenCalledWith(v);
    expect(el.querySelector('.hw-up-notyet')).toBeNull();
  });

  it('short: no button, "Not yet", a hollow ring, and the one good to find and where', () => {
    const state = cloakHearth();
    addLoot(state, { fibre: 4 });
    const el = upgradeRow(row(state, 'gear:cloak'), () => {});
    expect(el.querySelector('button')).toBeNull();
    expect(el.querySelector('.hw-up-notyet')!.textContent).toBe('Not yet');
    const chip = el.querySelector<HTMLElement>('.hw-up-cost[data-res="fibre"]')!;
    expect('ok' in chip.dataset).toBe(false);
    expect(chip.getAttribute('aria-label')).toBe('Fibre: 4 of 6, not enough yet');
    expect(el.querySelector('.hw-up-line')!.textContent).toBe(
      "2 more fibre. Fibre grows as reeds at the meadow's edge",
    );
  });

  it('locked by the hearth level: says the level and the warmth, no button', () => {
    const state = home(['twigjack'], { wood: 99, stone: 99, fibre: 99 });
    const b = build(state, 'sawmill');
    const v = row(state, `building:${b.uid}`);
    expect(v.state).toBe('locked');
    const el = upgradeRow(v, () => {});
    expect(el.querySelector('button')).toBeNull();
    expect(el.querySelector('.hw-up-notyet')).not.toBeNull();
    expect(el.querySelector('.hw-up-name')!.textContent).toBe('Sawmill, level 2');
    expect(el.querySelector('.hw-up-gives')!.textContent).toMatch(
      /^Makes \d+ wood a day \(now \d+\)$/,
    );
    expect(el.querySelector('.hw-up-line')!.textContent).toBe(
      `Needs hearth level ${v.needsRank}. Warmth ${v.bar!.now} of ${v.bar!.of}`,
    );
  });

  it('being made: no costs, no button, no "Not yet"; a bar and who is on it', () => {
    const state = cloakHearth();
    addLoot(state, GEAR_DEFS.cloak[0]!.cost);
    expect(queueUpgrade(state, 'cloak').ok).toBe(true);
    const el = upgradeRow(row(state, 'gear:cloak'), () => {});
    expect(el.dataset.state).toBe('making');
    expect(el.querySelector('button')).toBeNull();
    expect(el.querySelector('.hw-up-notyet')).toBeNull();
    expect(el.querySelector('.hw-up-costs')).toBeNull();
    expect(el.querySelector('.hw-up-bar')).not.toBeNull();
    expect(el.querySelector('.hw-up-gives')!.textContent).toBe('Flame will be 120');
    expect(el.querySelector('.hw-up-line')!.textContent).toMatch(/is on it\. Ready /);
  });

  it('a new building says what it is for and is set down, not started', () => {
    const state = home(['twigjack'], { wood: 99, stone: 99, fibre: 99 });
    const v = row(state, 'plan:sawmill');
    const el = upgradeRow(v, () => {}, { blurb: 'Twigjack cuts wood here.' });
    expect(el.querySelector('.hw-up-name')!.textContent).toBe('Sawmill');
    expect(el.querySelector('.hw-up-gives')!.textContent).toBe('Twigjack cuts wood here.');
    expect(el.querySelector('button')!.textContent).toBe('Set it down');
    expect(el.querySelector('.hw-up-line')!.textContent).toMatch(/^Twigjack builds it\. Done /);
    const nest = row(state, 'plan:nest');
    expect(upgradeName(nest)).toBe('Nest for Twigjack');
    expect(upgradeGives(nest)).toBe('Twigjack rests and works');
  });

  it('earned: the hearth level names what it opens and how warmth grows; never a button', () => {
    const state = home(['twigjack']);
    const hearth = row(state, 'hearth');
    const el = upgradeRow(hearth, () => {});
    expect(el.querySelector('button')).toBeNull();
    expect(el.querySelector('.hw-up-notyet')).toBeNull();
    expect(upgradeName(hearth)).toBe('Hearth level 2');
    expect(upgradeGives(hearth)).toBe(`Opens: ${opensList(hearth.opens)}`);
    expect(opensList(hearth.opens)).toContain('a second blessing');
    expect(upgradeLine(hearth)).toMatch(/^Warmth \d+ of 60\. Each keeper at home/);
    const slot = row(state, 'slot');
    expect(upgradeName(slot)).toBe('A second blessing');
    expect(upgradeGives(slot)).toBe('Carry 2 at once');
    expect(upgradeLine(slot)).toBe('Hearth level 1 of 2. The hearth opens it as it grows');
    expect(upgradeName(row(state, 'mastery:twigjack'))).toBe('Twigjack, mastery 2');
  });

  it('every row of a full hearth has a name and a line, and no word is a missing line id', () => {
    const state = home(['twigjack', 'tumblemoss', 'pailican', 'grubble', 'kilnback', 'glimmoth']);
    for (const kind of ['sawmill', 'gardenBed', 'still', 'quarry', 'forge', 'dynamo'] as const) {
      build(state, kind);
    }
    for (const stock of [0, 999]) {
      empty(state);
      if (stock)
        addLoot(state, {
          wood: 60,
          stone: 60,
          fibre: 60,
          berries: 60,
          ore: 60,
          ingots: 60,
          tonics: 60,
        });
      for (const rank of [1, 3, 5]) {
        state.rank = rank;
        for (const v of upgradesOf(state)) {
          const el = upgradeRow(v, () => {}, { blurb: 'What it is for.' });
          const text = el.textContent ?? '';
          expect(text, v.id).not.toMatch(/menu\.|undefined|NaN|\{|\}/);
          expect(upgradeName(v), v.id).not.toBe('');
          expect(upgradeLine(v), v.id).not.toBe('');
          expect(el.querySelectorAll('button').length, v.id).toBe(v.state === 'ready' ? 1 : 0);
        }
      }
    }
  });
});
