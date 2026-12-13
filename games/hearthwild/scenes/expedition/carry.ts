/** The carry line in the HUD's top right: what this run is bringing home. */
import { RESOURCE_LABELS } from '../../content/lines/hearth';
import type { ResourceId } from '../../rules/types';

/**
 * The carry line's goods: what the run banked before this stage plus this stage's, in the order
 * first gathered (" · 3 wood · 1 stone"). Loot never seems to vanish between stages.
 */
export function lootLine(
  banked: Partial<Record<ResourceId, number>>,
  here: Partial<Record<ResourceId, number>>,
): string {
  let text = '';
  for (const id of Object.keys(banked) as ResourceId[]) {
    const n = (banked[id] ?? 0) + (here[id] ?? 0);
    if (n > 0) text += ` · ${n} ${RESOURCE_LABELS[id].toLowerCase()}`;
  }
  for (const id of Object.keys(here) as ResourceId[]) {
    if (id in banked) continue;
    const n = here[id] ?? 0;
    if (n > 0) text += ` · ${n} ${RESOURCE_LABELS[id].toLowerCase()}`;
  }
  return text;
}
