// Throwaway probe (not committed): open every panel at each size, shoot it, list buttons off-screen.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
const URL = process.env.URL ?? 'http://127.0.0.1:5471/';
const TAG = process.env.TAG ?? 'before';
const OUT = `docs/design/screens/local/panels-r5/${TAG}`;
mkdirSync(OUT, { recursive: true });
const SIZES = [
  { name: '667', width: 667, height: 375, touch: true, mobile: true },
  { name: '844', width: 844, height: 390, touch: true, mobile: true },
  { name: '1180', width: 1180, height: 820, touch: true, mobile: false },
  ...(process.env.ALL ? [{ name: '1280', width: 1280, height: 720, touch: false, mobile: false }] : []),
];
const SCALES = process.env.ALL ? [100, 150] : [100];
const browser = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-angle=metal'] });
const report = [];
async function check(page, name) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  const bad = await page.evaluate(() => {
    const out = [];
    const panels = [...document.querySelectorAll('.tc-panel')];
    const top = panels[panels.length - 1] ?? document.querySelector('.tc-overlay');
    const vw = innerWidth, vh = innerHeight;
    for (const el of top.querySelectorAll('button, input, [role="button"]')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      const off = r.top < -1 || r.left < -1 || r.bottom > vh + 1 || r.right > vw + 1;
      const small = r.height < 43.5 || r.width < 43.5;
      if (off || small)
        out.push(`${off ? 'OFF' : 'small'} "${(el.textContent || el.getAttribute('aria-label') || el.type || '').trim().slice(0, 24)}" ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return out;
  });
  report.push(`${name}: ${bad.length ? `\n    ${bad.join('\n    ')}` : 'ok'}`);
}
for (const size of SIZES) for (const scale of SCALES) {
  const tag = `${size.name}${scale > 100 ? '-big' : ''}`;
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, hasTouch: size.touch, isMobile: size.mobile });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.push(`ERR ${tag} ${e.message}`));
  const boot = async (q = '') => { await page.goto(URL + q); await page.waitForSelector('#app[data-ready="true"]'); };
  const setScale = () => page.evaluate((s) => window.__hw.settings.set({ textScale: s }), scale);
  const esc = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(150); };
  try {
    await boot(); await setScale();
    await check(page, `title-${tag}`);
    await page.click('[data-action="settings"]'); await check(page, `settings-${tag}`);
    await page.click('[data-action="reset-story"]'); await check(page, `reset-${tag}`);
    await esc(); await esc();
    await page.click('[data-action="how-to-play"]'); await check(page, `how-${tag}`); await esc();
    await page.evaluate(() => { const c = window.__hw; c.save.update((d) => { d.progress.tutorialDone = true; d.progress.freed = ['highDraught', 'greenwake']; d.progress.befriended = ['twigjack', 'mossback']; }); c.save.flush(); });
    await boot('?scene=hearth'); await setScale();
    await page.waitForSelector(".hw-screen[data-screen=hearth]");
    await page.evaluate(() => { const k = window.__hwHearth; const s = k.state(); s.pack.berries = 3; Object.assign(s.stock, { berries: 30, wood: 40, stone: 30 }); s.loadout[0] = 'galeStep'; k.changed(); });
    await check(page, `hearth-${tag}`);
    const P = async (name, call) => { await page.evaluate(call); await page.waitForSelector('.tc-panel'); await check(page, `${name}-${tag}`); await page.evaluate(() => window.__hwHearth.panels.close()); await page.waitForTimeout(100); };
    await P('plans', () => window.__hwHearth.panels.plans());
    await P('ledger', () => window.__hwHearth.panels.ledger());
    await P('keeper', () => window.__hwHearth.panels.keeper('twigjack'));
    await P('hearthstone', () => window.__hwHearth.panels.hearthstone());
    await P('gear', () => window.__hwHearth.panels.gear());
    await P('store', () => window.__hwHearth.panels.store());
    await page.evaluate(() => window.__hw.pause?.());
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    if (await page.locator('.hw-pause-panel').count()) await check(page, `pause-${tag}`);
    await boot('?scene=expedition'); await setScale();
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    if (await page.locator('.hw-pause-panel').count()) { await check(page, `pause-road-${tag}`);
      await page.getByRole('button', { name: 'Walk home to the hearth' }).click(); await check(page, `walk-home-${tag}`); }
    await boot('?scene=homecoming'); await setScale(); await check(page, `homecoming-${tag}`);
    await boot('?scene=homecoming&woke'); await setScale(); await check(page, `fall-${tag}`);
    await boot('?scene=story&chapter=chapter.greenwake'); await setScale(); await check(page, `story-${tag}`);
    await boot('?scene=map'); await setScale(); await check(page, `map-${tag}`);
  } catch (e) { report.push(`FAIL ${tag}: ${String(e).slice(0, 300)}`); }
  await ctx.close();
}
await browser.close();
console.log(report.join('\n'));
