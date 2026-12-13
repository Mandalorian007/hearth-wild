/**
 * The storybook palette and type (art-direction.md) as CSS colours, and the engine theme
 * overrides built from them. Frost is listed so nobody reinvents it: it means harm and is never
 * used for UI chrome.
 */

import type { ThemeOverrides } from '@thunderclap-engine/engine/ui';

export const PALETTE = {
  dusk: '#3b3350',
  sage: '#6f8256',
  ochre: '#b99766',
  parchment: '#e6d5ae',
  lantern: '#f2b54a',
  lanternGlow: '#ffd983',
  /** Harm only (blight, damage). Never UI chrome. */
  frost: '#bfeee6',
  page: '#2a2433',
  textOnDark: '#eadcbd',
  ink: '#2a2130',
} as const;

/**
 * No font files are bundled (none could be added without a network fetch, see the shell log):
 * the named faces are used when the player has them, else the fallbacks.
 */
export const FONT_DISPLAY =
  "'IM Fell English', 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";
export const FONT_BODY = "'Alegreya Sans', 'Gill Sans', 'Gill Sans MT', 'Trebuchet MS', sans-serif";

export const THEME: ThemeOverrides = {
  fontDisplay: FONT_DISPLAY,
  fontBody: FONT_BODY,
  fontUi: FONT_BODY,
  colorBg: PALETTE.page,
  colorSurface: PALETTE.parchment,
  colorSurfaceAlt: '#f0e3c4',
  colorBorder: PALETTE.ink,
  colorText: PALETTE.textOnDark,
  colorTextMuted: '#b8ab95',
  colorAccent: PALETTE.lantern,
  colorAccentText: PALETTE.ink,
  colorFocus: PALETTE.lanternGlow,
  colorBackdrop: 'rgba(28, 23, 36, 0.74)',
  colorInfo: PALETTE.ochre,
  colorSuccess: PALETTE.sage,
  colorWarn: PALETTE.lantern,
  colorDanger: '#a4503c',
  borderWidth: '3px',
  focusRing: '4px',
  shadow: '5px 6px 0 rgba(42, 33, 48, 0.55)',
};
