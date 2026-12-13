/**
 * The picture in a "you got something" moment (ui/moment.ts): an icon from the art module drawn
 * large, a caller's own drawing, or, when there is neither (no art module, an unknown id), a
 * plain gold spark so the moment is never empty. Drawn once into the moment's canvas; the motion
 * around it is CSS.
 */

/** Just enough of the art module for this: `ctx.art.icon`. */
export interface MomentArt {
  icon(id: string, size?: number): HTMLCanvasElement;
}

/**
 * What to show: an icon id the art module knows (`keeper:twigjack`, `building:forge`,
 * `blessing:galeStep`, `sprite:player`, `lantern`), a canvas already painted, or a function that
 * draws into a square of `size` px with (0, 0) at its top left.
 */
export type MomentPicture =
  string | HTMLCanvasElement | ((g: CanvasRenderingContext2D, size: number) => void);

/** Backing size of a moment's picture, px. Big enough for the large moment at 1080p. */
export const MOMENT_PICTURE_PX = 384;

/** A four-point gold spark in a warm round glow: the stand-in picture. */
export function paintSpark(g: CanvasRenderingContext2D, size: number): void {
  const c = size / 2;
  const glow = g.createRadialGradient(c, c, 0, c, c, c * 0.9);
  glow.addColorStop(0, 'rgba(255, 231, 166, 0.95)');
  glow.addColorStop(0.45, 'rgba(255, 217, 131, 0.5)');
  glow.addColorStop(1, 'rgba(242, 181, 74, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, size, size);
  const long = c * 0.62;
  const short = c * 0.16;
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? long : short;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const x = c + Math.cos(a) * r;
    const y = c + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fillStyle = '#ffd983';
  g.strokeStyle = '#2a2130';
  g.lineWidth = Math.max(2, size / 64);
  g.lineJoin = 'round';
  g.fill();
  g.stroke();
}

/**
 * Paint `picture` into `canvas` (cleared first). Returns false when it fell back to the spark:
 * no picture was given, the art module is absent, or the canvas has no 2D context.
 */
export function paintMomentPicture(
  canvas: HTMLCanvasElement,
  picture: MomentPicture | undefined,
  art: MomentArt | null,
): boolean {
  const size = MOMENT_PICTURE_PX;
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return false;
  g.clearRect(0, 0, size, size);
  if (typeof picture === 'function') {
    g.save();
    picture(g, size);
    g.restore();
    return true;
  }
  const src = typeof picture === 'string' ? (art ? art.icon(picture, size) : null) : picture;
  if (src && src.width > 0 && src.height > 0) {
    const s = Math.min(size / src.width, size / src.height);
    const w = src.width * s;
    const h = src.height * s;
    g.imageSmoothingQuality = 'high';
    g.drawImage(src, (size - w) / 2, (size - h) / 2, w, h);
    return true;
  }
  paintSpark(g, size);
  return false;
}
