import { describe, expect, it } from 'vitest';
import { hasLine, line } from '../../content/lines';
import type { SlotState } from '../../rules/combat';
import { blessingPressNote, hurtLesson } from './lessons';

describe('a Warden blow is explained the first time it lands', () => {
  it('the dash names itself and the way out', () => {
    expect(hurtLesson('wardenDash')).toBe('expedition.hurt.wardenDash');
  });
  it('every other Warden blow has words; an ordinary Hollow hit does not', () => {
    for (const a of ['lash', 'wave', 'wardenSlam', 'boulder', 'flameCone', 'bolt'] as const)
      expect(hurtLesson(a)).toBe('expedition.hurt.wardenBlow');
    for (const a of ['lunge', 'peck', 'shard', 'slam', 'gust', 'burning'] as const)
      expect(hurtLesson(a)).toBeNull();
  });
  it('the words exist and name the key to step out', () => {
    for (const id of ['expedition.hurt.wardenDash', 'expedition.hurt.wardenBlow']) {
      expect(hasLine(id)).toBe(true);
      expect(line(id, { key: 'Space' })).toContain('(Space)');
    }
  });
});

describe('a blessing press is never silent', () => {
  const slot = (over: Partial<SlotState> = {}): SlotState => ({
    blessing: 'galeStep',
    tier: 2,
    dimmed: false,
    cooldown: 0,
    cooldownMax: 4,
    ...over,
  });

  it('a ready blessing just casts', () => {
    expect(blessingPressNote(slot(), false)).toBeNull();
    expect(blessingPressNote(null, false)).toBeNull();
  });

  it('a press while it cools says it is not ready, every time', () => {
    expect(blessingPressNote(slot({ cooldown: 1 }), false)).toBe('expedition.slot.cooling');
    expect(blessingPressNote(slot({ cooldown: 1, dimmed: true }), true)).toBe(
      'expedition.slot.cooling',
    );
  });

  it('a dimmed blessing casts, and says once why it is weaker and what undoes it', () => {
    expect(blessingPressNote(slot({ dimmed: true }), false)).toBe('expedition.slot.dimmed');
    expect(blessingPressNote(slot({ dimmed: true }), true)).toBeNull();
    const words = line('expedition.slot.dimmed', { blessing: 'Gale Step', keeper: 'Twigjack' });
    expect(words).toContain('never below I');
    expect(words).toContain('Twigjack');
    expect(line('expedition.slot.cooling', { blessing: 'Gale Step' })).toBe(
      'Gale Step is not ready yet',
    );
  });

  it('the bramble hint has words for a traveller without Gale Step', () => {
    expect(hasLine('expedition.hint.bramble.none')).toBe(true);
    expect(line('expedition.hint.bramble.none')).not.toContain('{key}');
  });
});
