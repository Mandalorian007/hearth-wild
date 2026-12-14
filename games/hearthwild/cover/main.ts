/**
 * The social card page: the hearth at dusk painted by the game's own Canvas2D painters into a
 * 1200×630 canvas (og:image for Discord, iMessage, Slack, X), with the name in the book's display
 * face, plus a 180×180 home-screen icon. Not part of the game bundle: `pnpm social` builds it
 * with vite.cover.config.ts into build/cover-image/ and saves public/social.jpg and
 * public/apple-touch-icon.png (scripts/cover/). Dev: `pnpm exec vite -c vite.cover.config.ts`.
 *
 * Nothing here reads the clock or `Math.random`: the painters draw from a seeded generator and
 * one fixed moment, so the picture is the same on every run.
 */
import '../ui/fonts';
import { INK, PALETTE } from '../art/ink';
import { renderSpec } from '../art/painters/backdrops';
import { FONT_DISPLAY } from '../ui/theme';
import { CARD, CARD_T } from './card';

declare global {
  interface Window {
    /** For scripts/cover: whether the card has painted, and any error. */
    __cover?: { painted: boolean; error?: string };
  }
}

/** The game's name (`GAME_TITLE` in game/ctx.ts, which this page does not load). */
const GAME_TITLE = 'Hearthwild';
const COVER_W = 1200;
const COVER_H = 630;
/** The plate is painted at twice the card's size and scaled down, for clean ink edges. */
const SUPERSAMPLE = 2;
const ICON = 180;

/** The name: its face, its place (centre x, baseline y) and its size, in card px. */
const TITLE = { x: 600, y: 156, size: 162 } as const;
const TITLE_FACE = `italic 400 ${TITLE.size}px ${FONT_DISPLAY}`;

const statusEl = document.getElementById('status') as HTMLElement;
const state: NonNullable<Window['__cover']> = { painted: false };
window.__cover = state;

function fail(msg: string): void {
  state.error = msg;
  statusEl.textContent = msg;
}

/** The name as the title screen sets it: cream, an ink drop below, a lantern glow around. */
function paintTitle(g: CanvasRenderingContext2D): void {
  g.save();
  g.font = TITLE_FACE;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  if ('letterSpacing' in g) (g as { letterSpacing: string }).letterSpacing = '2px';
  // A soft dusk behind the letters, so they hold over the hills.
  g.shadowColor = 'rgba(42, 33, 48, 0.9)';
  g.shadowBlur = 36;
  g.fillStyle = 'rgba(42, 33, 48, 0.55)';
  g.fillText(GAME_TITLE, TITLE.x, TITLE.y + 4);
  g.shadowColor = 'rgba(255, 217, 131, 0.6)';
  g.shadowBlur = 46;
  g.fillStyle = INK;
  g.fillText(GAME_TITLE, TITLE.x, TITLE.y + 5);
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  g.lineJoin = 'round';
  g.lineWidth = 5;
  g.strokeStyle = INK;
  g.strokeText(GAME_TITLE, TITLE.x, TITLE.y);
  g.fillStyle = '#f6e6bd';
  g.fillText(GAME_TITLE, TITLE.x, TITLE.y);
  g.restore();
}

/** The flame of the page's favicon (index.html), in its 32-unit box: the body and the heart. */
const FLAME = 'M16 5c5 6 7 9 7 13a7 7 0 0 1-14 0c0-4 2-7 7-13z';
const FLAME_HEART = 'M16 13c2 3 3 4 3 6a3 3 0 0 1-6 0c0-2 1-3 3-6z';

/** The home-screen icon: the favicon's lantern flame on dusk, with the lantern's glow. */
function paintIcon(g: CanvasRenderingContext2D): void {
  g.fillStyle = PALETTE.dusk;
  g.fillRect(0, 0, ICON, ICON);
  const glow = g.createRadialGradient(ICON / 2, ICON * 0.56, 0, ICON / 2, ICON * 0.56, ICON * 0.62);
  glow.addColorStop(0, 'rgba(255, 217, 131, 0.55)');
  glow.addColorStop(0.5, 'rgba(255, 196, 104, 0.18)');
  glow.addColorStop(1, 'rgba(255, 196, 104, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, ICON, ICON);
  g.save();
  // The 32-unit flame, a little larger than the favicon's and centred on the square.
  const k = (ICON / 32) * 1.12;
  g.translate(ICON / 2 - 16 * k, ICON / 2 - 15 * k);
  g.scale(k, k);
  g.lineJoin = 'round';
  g.lineWidth = 1.3;
  g.strokeStyle = INK;
  g.stroke(new Path2D(FLAME));
  g.fillStyle = PALETTE.lantern;
  g.fill(new Path2D(FLAME));
  g.fillStyle = PALETTE.glow;
  g.fill(new Path2D(FLAME_HEART));
  g.restore();
}

async function start(): Promise<void> {
  const full = document.getElementById('full') as HTMLCanvasElement;
  const thumb = document.getElementById('thumb') as HTMLCanvasElement;
  const icon = document.getElementById('icon') as HTMLCanvasElement;
  full.width = COVER_W;
  full.height = COVER_H;
  thumb.width = 400;
  thumb.height = 210;
  icon.width = icon.height = ICON;
  const g = full.getContext('2d');
  const tg = thumb.getContext('2d');
  const ig = icon.getContext('2d');
  if (!g || !tg || !ig) {
    fail('This page needs a 2D canvas.');
    return;
  }
  // The bundled display face must be in before the name is drawn (no fallback face on the card).
  await document.fonts.load(TITLE_FACE, GAME_TITLE);
  if (!document.fonts.check(TITLE_FACE, GAME_TITLE)) {
    fail('The display face did not load.');
    return;
  }

  const plate = renderSpec(CARD, COVER_W * SUPERSAMPLE, CARD_T);
  if (plate.height !== COVER_H * SUPERSAMPLE) {
    fail(`The plate is ${plate.width}×${plate.height}, not twice the card.`);
    return;
  }
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(plate, 0, 0, COVER_W, COVER_H);
  paintTitle(g);
  // What Discord shows: the card about 400 px wide.
  tg.imageSmoothingEnabled = true;
  tg.imageSmoothingQuality = 'high';
  tg.drawImage(full, 0, 0, 400, 210);
  paintIcon(ig);
  statusEl.textContent = '';
  state.painted = true;
}

start().catch((e: unknown) =>
  fail(`Social card page failed: ${(e as Error).message ?? String(e)}`),
);
