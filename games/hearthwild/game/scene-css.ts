/**
 * A scene's own stylesheet. Written like `ui/styles.ts` (design px, scoped under `.tc-overlay`)
 * and injected once per document the first time the scene is entered.
 */
import { scaleFontSizes, toFrameUnits } from '@thunderclap-engine/engine/ui';

const done = new Set<string>();

export function ensureSceneCss(id: string, css: string, doc: Document = document): void {
  if (done.has(id) && doc.head.querySelector(`style[data-hw="${id}"]`)) return;
  done.add(id);
  const el = doc.createElement('style');
  el.dataset.hw = id;
  el.textContent = toFrameUnits(scaleFontSizes(css));
  doc.head.append(el);
}
