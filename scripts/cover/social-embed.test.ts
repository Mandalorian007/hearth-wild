import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The page carries share tags, and the image they point at ships in public/ at the size they
// claim (1200×630). Regenerate the images with `pnpm social`.
const root = resolve(__dirname, '../..');
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const SITE = 'https://mandalorian007.github.io/hearth-wild/';

function meta(attr: 'property' | 'name', key: string): string | undefined {
  const re = new RegExp(`<meta\\s+${attr}="${key.replace(/[:.]/g, '\\$&')}"\\s+content="([^"]*)"`);
  return re.exec(html)?.[1];
}

function link(rel: string): string | undefined {
  return new RegExp(`<link\\s+rel="${rel}"\\s+href="([^"]*)"`).exec(html)?.[1];
}

function jpegSize(path: string): { w: number; h: number } {
  const b = readFileSync(path);
  expect([b[0], b[1]]).toEqual([0xff, 0xd8]);
  let i = 2;
  while (i < b.length) {
    const m = b[i + 1]!;
    if (m >= 0xc0 && m <= 0xc3) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  throw new Error('no SOF marker');
}

function pngSize(path: string): { w: number; h: number } {
  const b = readFileSync(path);
  expect(b.subarray(1, 4).toString('ascii')).toBe('PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

const OG = [
  'og:type',
  'og:site_name',
  'og:title',
  'og:description',
  'og:url',
  'og:image',
  'og:image:type',
  'og:image:width',
  'og:image:height',
  'og:image:alt',
];
const NAMED = [
  'description',
  'theme-color',
  'twitter:card',
  'twitter:title',
  'twitter:description',
  'twitter:image',
  'twitter:image:alt',
];

describe('social embed', () => {
  it('has Open Graph and Twitter tags with an absolute image URL', () => {
    for (const k of OG) expect(meta('property', k), k).toBeTruthy();
    for (const k of NAMED) expect(meta('name', k), k).toBeTruthy();
    expect(meta('name', 'twitter:card')).toBe('summary_large_image');
    expect(meta('property', 'og:url')).toBe(SITE);
    expect(meta('property', 'og:image')).toBe(`${SITE}social.jpg`);
    expect(meta('name', 'twitter:image')).toBe(`${SITE}social.jpg`);
    expect(meta('property', 'og:image:type')).toBe('image/jpeg');
    expect(link('canonical')).toBe(SITE);
    expect(link('apple-touch-icon')).toBe('./apple-touch-icon.png');
  });

  it('says the same thing in every title and names the game', () => {
    expect(meta('property', 'og:site_name')).toBe('Hearthwild');
    expect(meta('property', 'og:title')).toContain('Hearthwild');
    expect(meta('name', 'twitter:title')).toBe(meta('property', 'og:title'));
    expect(meta('name', 'twitter:image:alt')).toBe(meta('property', 'og:image:alt'));
  });

  it('keeps the copy short and plain: no em dashes, nothing a card would cut', () => {
    const copy = [
      meta('name', 'description'),
      meta('property', 'og:title'),
      meta('property', 'og:description'),
      meta('property', 'og:image:alt'),
      meta('name', 'twitter:description'),
    ];
    for (const text of copy) expect(text).not.toMatch(/[—–]/);
    expect(meta('property', 'og:title')!.length).toBeLessThanOrEqual(60);
    expect(meta('property', 'og:description')!.length).toBeLessThanOrEqual(200);
    expect(meta('name', 'twitter:description')!.length).toBeLessThanOrEqual(200);
  });

  it('ships the share image and home-screen icon at the sizes the tags claim', () => {
    const jpg = resolve(root, 'public/social.jpg');
    const png = resolve(root, 'public/apple-touch-icon.png');
    expect(existsSync(jpg), 'public/social.jpg (pnpm social)').toBe(true);
    expect(existsSync(png), 'public/apple-touch-icon.png (pnpm social)').toBe(true);
    expect(jpegSize(jpg)).toEqual({
      w: Number(meta('property', 'og:image:width')),
      h: Number(meta('property', 'og:image:height')),
    });
    expect(meta('property', 'og:image:width')).toBe('1200');
    expect(meta('property', 'og:image:height')).toBe('630');
    expect(pngSize(png)).toEqual({ w: 180, h: 180 });
    // Link previews give up on a heavy picture.
    expect(statSync(jpg).size).toBeLessThan(300 * 1024);
  });
});
