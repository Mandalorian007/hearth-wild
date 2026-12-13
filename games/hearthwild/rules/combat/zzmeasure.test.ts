import { it } from 'vitest';
import { STAGES } from '../../content/regions';
import { campaignKits } from '../campaign';
import { BOT_PROFILES, type BotOptions, botInput, createBot } from './bot';
import { createCombat, NO_INPUT, stepCombat } from './sim';
import type { CombatInput, CombatState } from './types';

const KITS = campaignKits();
type Mode = { name: string; profile?: BotOptions; hold?: 'stand' | 'chase'; eat?: boolean };
function play(mode: Mode, seed: number, berries: number) {
  const stage = STAGES.highDraught[STAGES.highDraught.length - 1]!;
  const s: CombatState = createCombat(stage, { ...KITS.highDraught, berries, tonics: 0 }, seed);
  const bot = createBot(seed, mode.profile ?? {});
  let rose = -1, taken0 = 0, secs = 0, lost = 0, biggest = 0, hits = 0;
  const hurts: { t: number; a: number; src: string }[] = [];
  const inp: CombatInput = { ...NO_INPUT };
  while (s.time < 300 && s.status !== 'left' && s.status !== 'fell') {
    const w = s.hollows.find((h) => h.boss);
    if (w && rose < 0) { rose = s.time; taken0 = s.traveller.damageTaken; }
    let i: CombatInput;
    if (mode.hold && w) {
      const t = s.traveller;
      const live = w.state !== 'kneel';
      inp.moveX = 0; inp.moveY = 0; inp.strike = live; inp.aim = null;
      inp.eat = !!mode.eat && t.flame < t.maxFlame * 0.5;
      const d = Math.hypot(w.x - t.x, w.y - t.y);
      if (live && mode.hold === 'chase' && d > 150) { inp.moveX = (w.x - t.x) / d; inp.moveY = (w.y - t.y) / d; }
      if (!live) i = botInput(bot, s); else i = inp;
    } else i = botInput(bot, s);
    for (const e of stepCombat(s, i, 1 / 30)) {
      if (e.type === 'hurt' && rose >= 0) { hurts.push({ t: s.time, a: e.amount, src: String(e.source) }); hits++; biggest = Math.max(biggest, e.amount); }
      if (e.type === 'wardenBroken') { secs = s.time - rose; lost = s.traveller.damageTaken - taken0; }
    }
  }
  const fell = s.status === 'fell';
  if (fell) { lost = s.traveller.damageTaken - taken0; secs = s.time - rose; }
  let win35 = 0, win06 = 0;
  for (let a = 0; a < hurts.length; a++) {
    let x = 0, y = 0;
    for (let b = a; b < hurts.length; b++) {
      if (hurts[b]!.t - hurts[a]!.t <= 3.5) x += hurts[b]!.a;
      if (hurts[b]!.t - hurts[a]!.t <= 0.6) y += hurts[b]!.a;
    }
    win35 = Math.max(win35, x); win06 = Math.max(win06, y);
  }
  const src: Record<string, number> = {};
  for (const h of hurts) src[h.src] = (src[h.src] ?? 0) + h.a;
  return { secs, lost, fell, eaten: berries - s.traveller.berries, biggest, hits, win35, win06, src, max: s.traveller.maxFlame, start: taken0 };
}
it('measure', () => {
  const modes: Mode[] = [
    { name: 'careful', profile: BOT_PROFILES.careful },
    { name: 'standard', profile: BOT_PROFILES.standard },
    { name: 'careless', profile: BOT_PROFILES.careless },
    { name: 'careless-noberries', profile: BOT_PROFILES.careless },
    { name: 'hold-stand', hold: 'stand' },
    { name: 'hold-chase', hold: 'chase' },
    { name: 'hold-chase-eat', hold: 'chase', eat: true },
  ];
  for (const m of modes) {
    const rs = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => play(m, seed, m.name.includes('noberries') || (m.hold && !m.eat) ? 0 : 4));
    const mean = (f: (r: (typeof rs)[number]) => number) => (rs.reduce((a, r) => a + f(r), 0) / rs.length).toFixed(1);
    const srcs: Record<string, number> = {};
    for (const r of rs) for (const k in r.src) srcs[k] = (srcs[k] ?? 0) + r.src[k]! / rs.length;
    console.log(m.name, 'max', rs[0]!.max, 'secs', mean((r) => r.secs), 'lost', mean((r) => r.lost), 'maxlost', Math.max(...rs.map((r) => r.lost)), 'falls', rs.filter((r) => r.fell).length, 'eaten', mean((r) => r.eaten), 'biggestHit', Math.max(...rs.map((r) => r.biggest)), 'worst0.6s', Math.max(...rs.map((r) => r.win06)), 'worst3.5s', Math.max(...rs.map((r) => r.win35)), 'mean3.5', mean((r) => r.win35), 'preWardenLost', mean((r) => r.start), JSON.stringify(srcs));
  }
});
