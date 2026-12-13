// DEV gallery (`?scene=gallery`): every sprite, pose, backdrop, light preset, effect and icon
// the art module makes, for review. Pages: 1 cast, 2 poses, 3 props, 4 backdrops, 5 lights,
// 6 effects, 7 icons, 8 perf. Also `?page=<name>&sprite=<id>&amb=<id>&pal=<id>&t=<seconds>`.
import type { Scene } from '@thunderclap-engine/engine/core';
import type { Camera, Frame, Material, Renderer } from '@thunderclap-engine/engine/render';
import {
  AMBIENT,
  type AmbientId,
  type Art,
  createArt,
  ENEMIES,
  effects,
  hearthLights,
  PICTURE_BOOK_POST,
  type PlateLight,
  paletteIds,
  spriteIds,
  UNIT,
} from '../../art';
import { BUILDINGS, ELEMENTS, KEEPERS } from '../../rules/types';

/** What the gallery needs of the game ctx (the engine ctx satisfies it). */
export interface GalleryCtx {
  renderer: Renderer;
  surface: {
    canvas: HTMLCanvasElement;
    clientToLogical(x: number, y: number): { x: number; y: number };
  };
  post?: { set(patch: object): unknown };
  /** The shell's art, when it has already baked it. */
  art?: Art;
}

const PAGES = [
  'cast',
  'poses',
  'props',
  'backdrops',
  'lights',
  'effects',
  'icons',
  'perf',
  'plates',
] as const;
type Page = (typeof PAGES)[number];
const AMBS = Object.keys(AMBIENT) as AmbientId[];
const U = UNIT;

interface Label {
  x: number;
  y: number;
  text: string;
}

export function createGalleryScene(ctx: GalleryCtx): Scene<unknown, Frame> {
  const q = new URLSearchParams(location.search);
  let art: Art | null = ctx.art ?? null;
  let page: Page = (PAGES as readonly string[]).includes(q.get('page') ?? '')
    ? (q.get('page') as Page)
    : 'cast';
  let amb: AmbientId = AMBS.includes(q.get('amb') as AmbientId)
    ? (q.get('amb') as AmbientId)
    : 'dusk';
  const pals = paletteIds();
  let pal = Math.max(0, pals.indexOf(q.get('pal') ?? 'gold'));
  const ids = spriteIds().filter((s) => !s.startsWith('fx.'));
  let sel = Math.max(0, ids.indexOf(q.get('sprite') ?? 'hero'));
  const freeze = q.get('t');
  let cold = false;
  let reference = q.get('ref') === '1';
  let mx = 960;
  let my = 620;
  let panX = Number(q.get('x') ?? 0);
  let panY = Number(q.get('y') ?? 0);
  const keys = new Set<string>();
  let hud: HTMLDivElement | null = null;
  let iconGrid: HTMLDivElement | null = null;
  let plateGrid: HTMLDivElement | null = null;
  // The two lights of the lights page: [x, y] in design pixels, dragged with the pointer.
  const pair = (v: string | null, x: number, y: number): [number, number] => {
    const n = (v ?? '').split(',').map(Number);
    return n.length === 2 && n.every(Number.isFinite) ? [n[0]!, n[1]!] : [x, y];
  };
  const warmAt = pair(q.get('warm'), 700, 860);
  const coldAt = pair(q.get('cold'), 1240, 860);
  let held: [number, number] | null = null;
  let labelMat: Material | null = null;
  let labelKey = '';
  let refMat: Material | null = null;
  let frameMs = 0;
  let cpuMs = 0;
  let last = 0;
  let hudClock = 0;
  const labels: Label[] = [];
  const LS: PlateLight[] = [];
  const lp = { x: 960, y: 540, w: 1920, h: 1080, order: 9 };
  const cast = [
    'hero',
    ...KEEPERS,
    ...ENEMIES,
    ...KEEPERS.map((k) => `hollow.${k}`),
    ...ELEMENTS.map((e) => `warden.${e}`),
    'ringwright',
  ];
  const props = ids.filter((s) => !cast.includes(s));

  function setPage(p: Page): void {
    page = p;
    labelKey = '';
    if (iconGrid) iconGrid.style.display = p === 'icons' ? 'grid' : 'none';
    if (p === 'plates') fillPlates();
    if (plateGrid) plateGrid.style.display = p === 'plates' ? 'grid' : 'none';
  }
  /** Every story plate with its id, each in a box shaped like the story page's (2.8 : 1). */
  function fillPlates(): void {
    if (!art || !plateGrid || plateGrid.childElementCount) return;
    const only = q.get('plate');
    if (only) plateGrid.style.gridTemplateColumns = 'minmax(0,1fr)';
    for (const id of art.storyPlateIds()) {
      if (only && id !== only) continue;
      const cv = art.storyPlate(id);
      if (!cv) continue;
      const cell = document.createElement('figure');
      cell.dataset.plate = id;
      cell.style.cssText = 'margin:0';
      const box = document.createElement('div');
      box.style.cssText =
        'position:relative;aspect-ratio:889/317;overflow:hidden;border-radius:10px;border:2px solid #2a2130;background:#2a2130';
      cv.style.position = 'absolute';
      cv.style.inset = '0';
      cv.style.width = '100%';
      cv.style.height = '100%';
      box.appendChild(cv);
      const cap = document.createElement('figcaption');
      cap.textContent = id;
      cap.style.cssText = 'padding:3px 2px 0';
      cell.append(box, cap);
      plateGrid.appendChild(cell);
    }
  }
  function onKey(e: KeyboardEvent): void {
    keys.add(e.key);
    const n = Number(e.key);
    if (n >= 1 && n <= PAGES.length) setPage(PAGES[n - 1]!);
    else if (e.key === 'a') amb = AMBS[(AMBS.indexOf(amb) + 1) % AMBS.length]!;
    else if (e.key === 'b') pal = (pal + 1) % pals.length;
    else if (e.key === 'c') cold = !cold;
    else if (e.key === 'r') reference = !reference;
    else if (e.key === 'm' && art) art.stage.reducedMotion = !art.stage.reducedMotion;
    else if (e.key === ']') sel = (sel + 1) % ids.length;
    else if (e.key === '[') sel = (sel + ids.length - 1) % ids.length;
    else return;
    labelKey = '';
  }
  function onKeyUp(e: KeyboardEvent): void {
    keys.delete(e.key);
  }
  function onMove(e: PointerEvent): void {
    const p = ctx.surface.clientToLogical(e.clientX, e.clientY);
    mx = p.x;
    my = p.y;
    if (held) {
      held[0] = mx;
      held[1] = my;
    }
  }
  function onDown(e: PointerEvent): void {
    if (page !== 'lights') return;
    const p = ctx.surface.clientToLogical(e.clientX, e.clientY);
    const dw = Math.hypot(p.x - warmAt[0], p.y - warmAt[1]);
    const dc = Math.hypot(p.x - coldAt[0], p.y - coldAt[1]);
    held = dw <= dc ? warmAt : coldAt;
    held[0] = p.x;
    held[1] = p.y;
  }
  function onUp(): void {
    held = null;
  }

  /** Repaint the label layer (a 1920×1080 canvas of captions) when the page changes. */
  function syncLabels(key: string): void {
    if (key === labelKey) return;
    labelKey = key;
    const cv = document.createElement('canvas');
    cv.width = 1920;
    cv.height = 1080;
    const g = cv.getContext('2d')!;
    g.font = '600 20px Georgia, serif';
    g.textAlign = 'center';
    g.lineJoin = 'round';
    for (const l of labels) {
      g.lineWidth = 5;
      g.strokeStyle = 'rgba(42,33,48,.85)';
      g.strokeText(l.text, l.x, l.y);
      g.fillStyle = '#f6ead0';
      g.fillText(l.text, l.x, l.y);
    }
    const tex = ctx.renderer.textureFromSource(cv, 'gallery-labels');
    if (labelMat) labelMat.setTexture(0, tex);
    else labelMat = ctx.renderer.createSpriteMaterial({ texture: tex, label: 'gallery-labels' });
  }
  function label(x: number, y: number, text: string): void {
    labels.push({ x, y, text });
  }

  /** Lay sprites out in rows; returns nothing, draws and labels as it goes. */
  function grid(
    list: readonly string[],
    cols: number,
    top: number,
    rowH: number,
    draw: (id: string, x: number, y: number, i: number) => void,
  ): void {
    const cw = 1920 / cols;
    for (let i = 0; i < list.length; i++) {
      const x = (i % cols) * cw + cw / 2;
      const y = top + Math.floor(i / cols) * rowH;
      draw(list[i]!, x, y, i);
      label(x, y + 34, list[i]!);
    }
  }

  function drawPage(frame: Frame, camera: Camera): void {
    if (!art) return;
    const s = art.stage;
    const t = s.time;
    labels.length = 0;
    camera.x = 0;
    camera.y = 0;
    camera.zoom = 1;
    if (page === 'cast') {
      s.begin(camera, AMBIENT[amb]);
      s.plate('gold');
      grid(cast, 9, 300, 300, (id, x, y, i) => {
        s.sprite(id, x, y, { phase: i * 0.37, scale: 0.62 });
      });
      s.light(mx, my, 260, cold ? 'cold' : 'warm', 0.8);
    } else if (page === 'poses') {
      const id = ids[sel]!;
      s.begin(camera, AMBIENT.day);
      s.plate('gold');
      const d = art.atlas.sprites.get(id)!;
      const names = [...d.poses.keys()];
      const cols = Math.min(6, names.length);
      const cw = 1920 / cols;
      for (let i = 0; i < names.length; i++) {
        const x = (i % cols) * cw + cw / 2;
        const y = 420 + Math.floor(i / cols) * 330;
        s.sprite(id, x - 50, y, { pose: names[i]!, progress: (t * 0.8) % 1 });
        s.sprite(id, x + 90, y, {
          pose: names[i]!,
          progress: (t * 0.8) % 1,
          flip: true,
          scale: 0.5,
        });
        label(x, y + 40, `${id} / ${names[i]}`);
      }
    } else if (page === 'props') {
      s.begin(camera, AMBIENT[amb]);
      s.plate('gold');
      grid(BUILDINGS, 10, 250, 0, (id, x, y) => {
        s.sprite(id, x, y, { pose: 'work', scale: 0.6 });
        s.sprite(id, x, y + 190, { pose: 'plan', scale: 0.6 });
        s.sprite(id, x, y + 380, { reveal: 0.5 + 0.5 * Math.sin(t * 0.8), scale: 0.6 });
      });
      label(960, 95, 'buildings: work  /  plan  /  reveal (rising)');
      const rest = props.filter((p) => !(BUILDINGS as readonly string[]).includes(p));
      grid(rest, 13, 830, 190, (id, x, y) => {
        s.sprite(id, x, y, { scale: id.startsWith('tree') || id === 'hearth' ? 0.42 : 0.7 });
        if (id === 'lamp') s.light(x, y - 80, 110, 'warm', 0.7);
      });
      s.sprite('lamp', 1500, 1020, { pose: 'unlit', scale: 0.7 });
      s.sprite('berryBush', 1640, 1020, { pose: 'picked', scale: 0.7 });
      s.sprite('hearth', 1790, 1020, { pose: 'cold', scale: 0.42 });
      label(1640, 1054, 'unlit / picked / cold');
    } else if (page === 'backdrops') {
      if (keys.has('ArrowRight')) panX += 14;
      if (keys.has('ArrowLeft')) panX -= 14;
      if (keys.has('ArrowDown')) panY += 14;
      if (keys.has('ArrowUp')) panY -= 14;
      camera.x = panX;
      camera.y = panY;
      const id = pals[pal]!;
      s.begin(camera, id.includes('blight') || id === 'ringworks' ? AMBIENT.blight : AMBIENT.gold);
      s.field(id, 300);
      for (let i = 0; i < 24; i++) {
        const x = ((i * 397) % 3000) - 200;
        const y = 420 + ((i * 251) % 1300);
        s.sprite(
          id.includes('blight') || id === 'ringworks'
            ? 'deadTree'
            : i % 3
              ? 'tree.sage'
              : 'tree.olive',
          x,
          y,
        );
      }
      s.sprite('hero', panX + 960, panY + 700);
      s.light(panX + 960, panY + 640, 240, 'warm', 0.8);
    } else if (page === 'lights') {
      // Pitch plate II through the Stage: same ground, same figures, same light list.
      s.begin(camera, AMBIENT[amb]);
      s.plate('hearth');
      const P = (id: string, x: number, y: number, sc = 1, flip = false) =>
        s.sprite(id, x * U, y * U, { scale: sc, flip, frame: freeze ? 0 : undefined });
      P('hut', 420, 112);
      P('tree.sage', 150, 104, 0.95);
      P('tree.amber', 252, 94, 0.75);
      P('tree.sage', 505, 100, 0.85);
      P('tree.olive', 606, 132, 1.05);
      P('hearth', 331, 154);
      P('tree.deep', 76, 176, 1.12);
      P('forge', 558, 226);
      P('stalker', 27, 262);
      s.ground.bands(226 * U, 262 * U, 1, 1, 1, 0);
      P('hero', 226, 262);
      P('kilnback', 430, 262, 1, true);
      P('tree.dark', 628, 352, 1.35);
      LS.length = 0;
      hearthLights(t, LS);
      for (const l of LS) {
        const c = l[3].split(',');
        s.lightRgb(
          l[0] * U,
          l[1] * U,
          l[2] * U,
          Number(c[0]) / 255,
          Number(c[1]) / 255,
          Number(c[2]) / 255,
          l[4],
          l[5],
        );
      }
      // Two lights to drag about: one warm, one cold (press near either and move).
      if (q.get('drag') !== '0') {
        s.light(warmAt[0], warmAt[1], 240, 'warm', 0.9);
        s.light(warmAt[0], warmAt[1] + 40, 300, 'warm', 0.45, 0.42);
        s.light(coldAt[0], coldAt[1], 240, 'cold', 0.9);
        s.light(coldAt[0], coldAt[1] + 40, 300, 'cold', 0.45, 0.42);
        s.fx.ring(warmAt[0], warmAt[1], 16, 16, '#ffd983', 4, 0.9);
        s.fx.ring(coldAt[0], coldAt[1], 16, 16, '#bfeee6', 4, 0.9);
      }
      effects.smoke(s, 402 * U, 158 * U, t);
      effects.lanternMotes(s, 226 * U, 262 * U, t);
      effects.embers(s, 558 * U, 186 * U, t);
      effects.fireflies(s, t, 9);
    } else if (page === 'effects') {
      s.begin(camera, AMBIENT[amb]);
      s.plate(amb === 'blight' ? 'blight' : 'dusk');
      const u = (t * 0.6) % 1;
      const row = 420;
      s.ground.bands(200, row, 1, 1, 1, 1);
      s.sprite('hero', 200, row);
      label(200, row + 110, 'bands (4)');
      s.ground.trustRing(560, row, u);
      s.sprite('twigjack', 560, row, { pose: 'eat' });
      label(560, row + 110, 'trust ring');
      s.ground.telegraphCircle(900, row, 130, u);
      s.sprite('brute', 900, row, { pose: 'windup' });
      label(900, row + 110, 'telegraph circle');
      s.ground.telegraphCone(1230, row, 260, 0, 0.5, u);
      s.sprite('spitter', 1230, row, { pose: 'windup' });
      label(1300, row + 110, 'telegraph cone');
      s.ground.telegraphLine(1560, row, 1860, row + 60, 70, u);
      s.sprite('stalker', 1560, row, { pose: 'windup' });
      label(1700, row + 110, 'telegraph line');
      const r2 = 820;
      s.sprite('tumblemoss', 160, r2, { pose: 'happy' });
      effects.hearts(s, 160, r2 - 130, t);
      label(160, r2 + 60, 'hearts');
      s.sprite('grubble', 400, r2, { pose: 'sleep' });
      effects.zz(s, 430, r2 - 90, t);
      label(400, r2 + 60, 'zz');
      s.sprite('hut', 640, r2);
      effects.smoke(s, 590, r2 - 120, t);
      label(640, r2 + 60, 'smoke');
      s.sprite('stalker', 880, r2, { pose: 'hurt', flash: 1 - u });
      effects.strikeSparks(s, 880, r2 - 90, u);
      label(880, r2 + 60, 'strike + flash');
      s.sprite('stalker', 1120, r2, { pose: 'broken', grey: 0.4 });
      effects.motesTo(s, 1120, r2 - 80, 1320, r2 - 130, u);
      s.sprite('hero', 1340, r2);
      label(1230, r2 + 60, 'light returned (motes)');
      effects.blessingFlare(s, 1600, r2, 'fire', u);
      effects.keeperEcho(s, 'kilnback', 1700, r2, u);
      s.sprite('hero', 1600, r2, { pose: 'strike3', progress: u });
      label(1620, r2 + 60, 'blessing flare + echo');
      s.ground.pathMarker(1800, 620);
      label(1800, 680, 'path marker');
      s.light(200, row - 60, 240, 'warm', 0.8);
      s.light(1340, r2 - 80, 220, 'warm', 0.8);
      s.light(900, row - 60, 150, 'cold', 0.6);
      s.light(1230, row - 60, 150, 'cold', 0.6);
      s.light(1560, row - 60, 150, 'cold', 0.6);
      effects.fireflies(s, t, 9);
      if (amb === 'blight') effects.blightAir(s, t);
      if (amb === 'gold') effects.pollen(s, t);
    } else if (page === 'icons' || page === 'plates') {
      s.begin(camera, AMBIENT.map);
      s.plate('map');
    } else {
      // 200 sprites and 16 lights.
      s.begin(camera, AMBIENT.night);
      s.field('gold', 150);
      for (let i = 0; i < 200; i++) {
        const id = cast[i % 12]!;
        const x = 60 + ((i * 193) % 1800) + Math.sin(t * 0.7 + i) * 40;
        const y = 330 + ((i * 127) % 720);
        s.sprite(id, x, y, {
          phase: i * 0.21,
          pose: i % 3 ? 'walk' : 'idle',
          flip: Math.cos(t * 0.7 + i) < 0,
        });
      }
      for (let i = 0; i < 16; i++) {
        s.light(
          120 + (i % 8) * 240 + Math.sin(t + i) * 60,
          420 + Math.floor(i / 8) * 420,
          230,
          i % 4 === 3 ? 'cold' : 'warm',
          0.8,
          i % 2 ? 1 : 0.5,
        );
      }
    }
    s.end(frame);
    if (reference && page === 'lights' && refMat) frame.sprite(refMat, lp);
    syncLabels(`${page}:${sel}:${amb}:${labels.length}`);
    if (labelMat && labels.length) frame.sprite(labelMat, lp);
  }

  return {
    name: 'gallery',
    async preload() {
      if (!art) art = await createArt(ctx);
      // The gallery shows every big figure at once; play keeps the bank page small.
      if (art.atlas.bank) art.atlas.bank.maxHeight = 4096;
    },
    enter() {
      ctx.post?.set(PICTURE_BOOK_POST);
      addEventListener('keydown', onKey);
      addEventListener('keyup', onKeyUp);
      addEventListener('pointermove', onMove);
      addEventListener('pointerdown', onDown);
      addEventListener('pointerup', onUp);
      plateGrid = document.createElement('div');
      plateGrid.style.cssText =
        'position:fixed;inset:70px 24px 24px;z-index:19;display:none;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 14px;align-content:start;overflow:auto;font:13px Georgia,serif;color:#2a2130';
      document.body.appendChild(plateGrid);
      hud = document.createElement('div');
      hud.style.cssText =
        'position:fixed;left:10px;top:8px;z-index:20;font:13px/1.45 ui-monospace,monospace;color:#f6ead0;background:rgba(42,33,48,.78);padding:6px 10px;border-radius:6px;pointer-events:none;white-space:pre';
      document.body.appendChild(hud);
      iconGrid = document.createElement('div');
      iconGrid.style.cssText =
        'position:fixed;inset:70px 24px 24px;z-index:19;display:none;grid-template-columns:repeat(auto-fill,96px);gap:10px;align-content:start;align-items:start;overflow:auto;font:11px Georgia,serif;color:#2a2130;text-align:center';
      if (art) {
        for (const id of art.iconIds()) {
          const cell = document.createElement('div');
          cell.dataset.icon = id;
          cell.appendChild(art.icon(id, 72));
          cell.appendChild(document.createElement('br'));
          cell.appendChild(document.createTextNode(id.replace(':', ' ')));
          iconGrid.appendChild(cell);
        }
        const img = document.createElement('img');
        img.src = art.iconUrl('keeper:kilnback', 96);
        img.alt = 'iconUrl';
        iconGrid.appendChild(img);
        const pagesRow = document.createElement('div');
        pagesRow.style.cssText = 'grid-column:1 / -1;display:flex;gap:10px';
        iconGrid.appendChild(pagesRow);
        for (const pg of art.atlas.pages) {
          const th = document.createElement('canvas');
          th.width = 512;
          th.height = Math.round((512 * pg.height) / pg.width);
          th.getContext('2d')!.drawImage(pg, 0, 0, th.width, th.height);
          th.style.cssText = 'background:#8a9960;border:1px solid #2a2130';
          pagesRow.appendChild(th);
        }
        const cover = art.plate('cover', 1920, 1);
        refMat = ctx.renderer.createSpriteMaterial({
          texture: ctx.renderer.textureFromSource(cover, 'gallery-ref'),
          label: 'gallery-ref',
        });
        if (freeze) art.stage.time = Number(freeze);
      }
      document.body.appendChild(iconGrid);
      setPage(page);
    },
    exit() {
      removeEventListener('keydown', onKey);
      removeEventListener('keyup', onKeyUp);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      plateGrid?.remove();
      hud?.remove();
      iconGrid?.remove();
    },
    update(dt) {
      if (art && !freeze) art.stage.tick(dt);
      hudClock += dt;
    },
    render(frame, camera) {
      const now = performance.now();
      if (last) frameMs += (now - last - frameMs) * 0.05;
      last = now;
      drawPage(frame, camera);
      cpuMs += (performance.now() - now - cpuMs) * 0.05;
      if (hud && art && hudClock > 0.25) {
        hudClock = 0;
        const st = art.stage.stats;
        hud.textContent =
          `gallery  [1-9] ${PAGES.join(' ')}   page: ${page}\n` +
          `[a] ambient: ${amb}   [b] palette: ${pals[pal]}   [c] light: ${cold ? 'cold' : 'warm'}   [ [ ] ] sprite: ${ids[sel]}   [r] canvas reference: ${reference ? 'on' : 'off'}   [m] reduced motion: ${art.stage.reducedMotion ? 'on' : 'off'}\n` +
          `atlas ${art.info.pages} pages (${art.info.pageSizes.join(', ')}), ${art.info.frames} frames, baked in ${art.info.bakeMs.toFixed(0)} ms   ` +
          `frame ${frameMs.toFixed(1)} ms (stage cpu ${cpuMs.toFixed(2)} ms)   sprites ${st.sprites}  decals ${st.decals}  lights ${st.lights}  fx ${st.fx}`;
      }
    },
  };
}
