/**
 * Fingers on the glass: real touch events (CDP `Input.dispatchTouchEvent`), so two can be down
 * at once: a thumb on the stick while the other hand taps a button. Needs a context with
 * `hasTouch: true`.
 *
 * The harness is itself under test (tests/e2e/kit.spec.ts, on a page that only logs touches):
 * it once lifted the wrong finger, and every touch test built on it told a small lie.
 */
import type { CDPSession, Locator, Page } from '@playwright/test';

interface Point {
  x: number;
  y: number;
}

export class Fingers {
  private readonly down = new Map<number, Point>();
  private constructor(private readonly cdp: CDPSession) {}

  static async on(page: Page): Promise<Fingers> {
    return new Fingers(await page.context().newCDPSession(page));
  }

  /** The ids of the fingers this harness believes are down. */
  get held(): number[] {
    return [...this.down.keys()];
  }

  /**
   * A start or a move lists every finger that is down. An end lists only the fingers that
   * lift (Chromium ends the points it is given, and all of them when given none): the others
   * stay on the glass.
   */
  private send(
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    timestamp?: number,
    lifted?: Point & { id: number },
  ): Promise<unknown> {
    const touchPoints = lifted
      ? [lifted]
      : [...this.down].map(([id, p]) => ({ id, x: p.x, y: p.y }));
    return this.cdp.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp });
  }

  /**
   * A quick tap: down and up 80 ms apart by the events' own clocks. (Headless Chromium can
   * take a few hundred ms to acknowledge a touch start, which would read as a hold.)
   */
  async tap(id: number, x: number, y: number): Promise<void> {
    const t = Date.now() / 1000;
    this.down.set(id, { x, y });
    await this.send('touchStart', t);
    this.down.delete(id);
    await this.send('touchEnd', t + 0.08, { id, x, y });
  }

  async press(id: number, x: number, y: number): Promise<void> {
    this.down.set(id, { x, y });
    await this.send('touchStart');
  }

  async move(id: number, x: number, y: number): Promise<void> {
    if (!this.down.has(id)) return;
    this.down.set(id, { x, y });
    await this.send('touchMove');
  }

  async lift(id: number): Promise<void> {
    const at = this.down.get(id);
    if (!at) return;
    this.down.delete(id);
    await this.send('touchEnd', undefined, { id, x: at.x, y: at.y });
  }

  /** Lift every finger (the end of a test, pass or fail). */
  async liftAll(): Promise<void> {
    for (const id of this.held) await this.lift(id);
  }

  /** Put a finger on the middle of an element. */
  async pressOn(id: number, target: Locator): Promise<void> {
    const box = await target.boundingBox();
    if (!box) throw new Error('nothing to press');
    await this.press(id, box.x + box.width / 2, box.y + box.height / 2);
  }

  /** A quick tap on the middle of an element. */
  async tapOn(id: number, target: Locator): Promise<void> {
    const box = await target.boundingBox();
    if (!box) throw new Error('nothing to tap');
    await this.tap(id, box.x + box.width / 2, box.y + box.height / 2);
  }
}
