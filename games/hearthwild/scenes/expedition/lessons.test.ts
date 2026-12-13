import { describe, expect, it } from 'vitest';
import { hasLine, line } from '../../content/lines';
import type { SlotState } from '../../rules/combat';
import {
  answerLesson,
  answersMove,
  blessingPressNote,
  flameLow,
  gatherOffered,
  hintStale,
  hurtLesson,
  LOW_FLAME,
} from './lessons';

describe('a Warden blow is explained the first time it lands', () => {
  it('the dash names itself and the way out', () => {
    expect(hurtLesson('wardenDash')).toBe('expedition.hurt.wardenDash');
  });
  const NAMED = [
    'wardenDash',
    'charge',
    'rootPatch',
    'lash',
    'wave',
    'wardenSlam',
    'boulder',
    'flameCone',
    'ember',
    'chain',
    'bolt',
  ] as const;
  it('every Warden blow, and the charge, has words of its own; an ordinary hit does not', () => {
    const said = new Set<string>();
    for (const a of NAMED) {
      expect(hurtLesson(a)).toBe(`expedition.hurt.${a}`);
      said.add(line(hurtLesson(a)!, { key: 'Space' }));
    }
    // Not one line worn by all of them: each names its own blow.
    expect(said.size).toBe(NAMED.length);
    for (const a of ['lunge', 'peck', 'shard', 'slam', 'gust', 'burning'] as const)
      expect(hurtLesson(a)).toBeNull();
  });
  it('the words exist and name the key to step out', () => {
    for (const a of NAMED) {
      const id = hurtLesson(a)!;
      expect(hasLine(id)).toBe(true);
      expect(line(id, { key: 'Space' })).toContain('Space');
    }
    expect(line('expedition.lesson.charge', { key: 'Space' })).toContain('(Space)');
  });
});

describe('a lesson comes down when it stops being true', () => {
  const standing = (over: Partial<Parameters<typeof hintStale>[1]> = {}) => ({
    status: 'active',
    telegraphs: [],
    hollows: [],
    ...over,
  });
  const hollow = (kind: string, over: object = {}) => ({
    kind,
    broken: false,
    state: 'approach',
    ...over,
  });
  it('frost on the ground is only spoken of while frost is on the ground', () => {
    expect(hintStale('hint.sidestep', standing())).toBe(true);
    expect(hintStale('hint.sidestep', standing({ telegraphs: [{ attack: 'lunge' }] }))).toBe(false);
    // A gust is wind, not frost.
    expect(hintStale('hint.sidestep', standing({ telegraphs: [{ attack: 'gust' }] }))).toBe(true);
  });
  it('a Hollow is only named while one of its kind stands', () => {
    expect(hintStale('hint.flits', standing())).toBe(true);
    expect(hintStale('hint.flits', standing({ hollows: [hollow('flit')] }))).toBe(false);
    expect(hintStale('hint.flits', standing({ hollows: [hollow('flit', { broken: true })] }))).toBe(
      true,
    );
    expect(hintStale('hint.spitter', standing({ hollows: [hollow('stalker')] }))).toBe(true);
    const charger = hollow('stalker', { charger: true });
    expect(hintStale('expedition.lesson.charge', standing({ hollows: [charger] }))).toBe(false);
    expect(hintStale('expedition.lesson.charge', standing({ hollows: [hollow('stalker')] }))).toBe(
      true,
    );
  });
  it('fight lessons go when the fight is won; other words stay', () => {
    const won = standing({ status: 'cleared' });
    expect(hintStale('expedition.hurt.wardenDash', won)).toBe(true);
    expect(hintStale('hint.warden', won)).toBe(true);
    expect(hintStale('expedition.ring.taken', won)).toBe(false);
    expect(hintStale('expedition.hurt.wardenDash', standing())).toBe(false);
    expect(hintStale('', standing())).toBe(false);
  });
});

describe('the answer to a Warden move is shown with its frost', () => {
  it('every Warden blow has an answer of its own that names the key; nothing else does', () => {
    const said = new Set<string>();
    for (const a of ['wardenDash', 'rootPatch', 'lash', 'wave', 'wardenSlam'] as const) {
      const id = answerLesson(a)!;
      expect(id).toBe(`expedition.answer.${a}`);
      expect(hasLine(id)).toBe(true);
      said.add(line(id, { key: 'Space' }));
      expect(line(id, { key: 'Space' })).toContain('(Space)');
    }
    for (const a of ['boulder', 'flameCone', 'ember', 'chain', 'bolt'] as const) {
      expect(hasLine(answerLesson(a)!)).toBe(true);
      said.add(line(answerLesson(a)!, { key: 'Space' }));
    }
    expect(said.size).toBe(10);
    for (const a of ['charge', 'lunge', 'peck', 'shard', 'slam', 'gust'] as const)
      expect(answerLesson(a)).toBeNull();
  });
  it('it goes when that frost has landed, and stays while it is on the ground', () => {
    const up = { status: 'active', telegraphs: [{ attack: 'wave' as const }], hollows: [] };
    const none = { status: 'active', telegraphs: [], hollows: [] };
    expect(hintStale('expedition.answer.wave', up)).toBe(false);
    expect(hintStale('expedition.answer.lash', up)).toBe(true);
    expect(hintStale('expedition.answer.wave', none)).toBe(true);
  });
  it('an opening earned by the move answers it; tiring, or a Hollow or wick put out, does not', () => {
    for (const c of ['step', 'caught', 'snag', 'drown', 'boulder', 'shell', 'link'])
      expect(answersMove(c)).toBe(true);
    for (const c of ['tired', 'companion', 'wick']) expect(answersMove(c)).toBe(false);
  });
  it('the Hollow lessons and tags have words', () => {
    for (const id of ['lure', 'caught', 'carrier', 'ring'])
      expect(hasLine(`expedition.lesson.${id}`)).toBe(true);
    for (const id of ['stands', 'lured', 'thrown', 'carries'])
      expect(line(`expedition.companion.${id}`, { name: 'Its Hollow' })).toContain('Its Hollow');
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

describe('the low-flame warning comes early enough to act on', () => {
  it('is said from two fifths of the flame down, and not once it is out', () => {
    expect(LOW_FLAME).toBeGreaterThanOrEqual(0.4);
    expect(flameLow(41, 100)).toBe(false);
    expect(flameLow(40, 100)).toBe(true);
    expect(flameLow(56, 140)).toBe(true);
    expect(flameLow(1, 100)).toBe(true);
    expect(flameLow(0, 100)).toBe(false);
  });
});

describe('"Hold to gather" is not offered during a Warden fight', () => {
  it('only with no Warden standing', () => {
    expect(gatherOffered('absent')).toBe(true);
    expect(gatherOffered('down')).toBe(true);
    for (const guard of ['open', 'shell', 'wick']) expect(gatherOffered(guard)).toBe(false);
  });
});
