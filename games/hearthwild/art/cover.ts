// The title cover: the hearth at dusk, alive, drawn through the Stage behind the title's DOM.
// The title and tagline sit in the top third and the menu in a column down the middle, so the
// picture keeps a wide dusk sky up top and its figures to the left and right of the menu.
import type { Frame, Renderer } from '@thunderclap-engine/engine/render';
import * as effects from './effects';
import { AMBIENT, type Stage, UNIT } from './stage';

const U = UNIT;
/** The horizon, in design pixels: the title sits in the sky above it. */
const HORIZON = 118 * U;
const DIRT = '#a9835c';

/** What the title scene asks for (`scenes/title/title-scene.ts` CoverArt). */
export interface TitleCover {
  update(dt: number): void;
  render(frame: Frame): void;
  dispose(): void;
}

export function createTitleCover(stage: Stage, renderer: Renderer): TitleCover {
  let still = false;
  let poll = 1;
  let t = stage.time;
  const tree = (id: string, x: number, y: number, scale: number) =>
    stage.sprite(id, x * U, y * U, { scale, frame: still ? 0 : undefined });
  return {
    update(dt) {
      // "Less motion" (the setting, or the system's) holds the picture still.
      poll += dt;
      if (poll > 0.5) {
        poll = 0;
        still =
          stage.reducedMotion ||
          (typeof document !== 'undefined' &&
            document.querySelector('[data-reduced-motion]') !== null);
      }
      if (!still) stage.tick(dt);
    },
    render(frame) {
      const s = stage;
      t = still ? 1 : s.time;
      const fl = 0.9 + 0.07 * Math.sin(t * 11) + 0.04 * Math.sin(t * 23.7);
      const hpl = 0.5 + 0.5 * Math.sin(t * 1.7);
      const bp = 0.5 + 0.5 * Math.sin(t * 2.2);
      const fr = still ? 0 : undefined;
      s.begin(renderer.camera, AMBIENT.dusk);
      s.field('dusk', HORIZON);
      // Trodden earth: the forge's clearing and the path from the hearthstone to the road.
      s.ground.dab(520 * U, 300 * U, 104 * U, 30 * U, DIRT, 0.5, 0.5);
      s.ground.dab(150 * U, 262 * U, 46 * U, 13 * U, DIRT, 0.42, 0.6);
      s.ground.dab(186 * U, 300 * U, 30 * U, 30 * U, DIRT, 0.36, 0.7);
      s.ground.dab(206 * U, 344 * U, 44 * U, 22 * U, DIRT, 0.4, 0.6);

      tree('tree.sage', 34, 176, 0.9);
      tree('tree.amber', 196, 170, 0.7);
      tree('tree.sage', 476, 172, 0.75);
      tree('tree.olive', 612, 184, 1);
      s.sprite('hut', 74 * U, 206 * U, { scale: 0.9, frame: fr });
      s.sprite('stalker', 618 * U, 232 * U, { scale: 0.7, flip: true, frame: fr });
      s.sprite('hearth', 150 * U, 258 * U, { frame: fr });
      s.sprite('forge', 566 * U, 296 * U, { frame: fr });
      s.sprite('lamp', 226 * U, 322 * U, { frame: fr });
      s.ground.bands(120 * U, 318 * U, 1, 1, 1, 0);
      s.sprite('hero', 120 * U, 318 * U, { frame: fr });
      s.sprite('kilnback', 470 * U, 330 * U, { flip: true, frame: fr });
      tree('tree.deep', -6, 300, 1.15);
      tree('tree.dark', 632, 372, 1.35);

      // The forge and Kilnback's oven.
      s.lightRgb(565 * U, 272 * U, 150 * U, 1, 0.784, 0.51, 0.95 * fl, 1);
      s.lightRgb(530 * U, 326 * U, 150 * U, 1, 0.73, 0.43, 0.6 * fl, 0.42);
      s.lightRgb(465 * U, 302 * U, 50 * U, 1, 0.69, 0.376, 0.75 * fl, 1);
      // The lantern and its pool.
      s.lightRgb(151 * U, 274 * U, 74 * U, 1, 0.863, 0.627, 0.9, 1);
      s.lightRgb(124 * U, 320 * U, 104 * U, 1, 0.824, 0.569, 0.7 + 0.12 * bp, 0.44);
      // The hearthstone, breathing.
      s.lightRgb(150 * U, 216 * U, 66 * U, 1, 0.878, 0.647, 0.6 + 0.25 * hpl, 1);
      s.lightRgb(150 * U, 260 * U, 80 * U, 1, 0.84, 0.588, 0.45, 0.4);
      // The hut's window, the lamp by the road.
      s.lightRgb(81 * U, 194 * U, 24 * U, 1, 0.84, 0.588, 0.8, 1);
      s.lightRgb(226 * U, 288 * U, 60 * U, 1, 0.84, 0.588, 0.8, 1);
      // The Hollow at the edge of the light: the only cold thing on the page.
      s.light(618 * U, 198 * U, 30 * U, 'cold', 0.6);

      effects.smoke(s, 444 * U, 226 * U, t);
      effects.lanternMotes(s, 120 * U, 318 * U, t);
      effects.embers(s, 566 * U, 258 * U, t);
      effects.fireflies(s, t, 9);
      s.end(frame);
    },
    dispose() {},
  };
}
