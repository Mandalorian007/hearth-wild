/**
 * Copy the expedition and befriending scenes add on top of `combat.ts`, `story.ts`,
 * `tutorial.ts` and `ui.ts` (those are used first; only what they do not say lives here).
 * Ids start `expedition.` (the fight) or `meadow.` (making a friend).
 */
export const LINES = {
  // Where you are.
  'expedition.stage': 'Glade {stage} of {total}',
  'expedition.stage.ringworks': 'Hall {stage} of {total}',
  'expedition.objective.left': '{objective} · {left} left',

  // The action bar and the pack.
  'expedition.action.strike': 'Strike',
  'expedition.action.sidestep': 'Sidestep',
  'expedition.slot.empty': 'Empty blessing slot',
  'expedition.slot.active': 'Shield up',
  'expedition.pack.berries': 'Berries',
  'expedition.pack.tonics': 'Tonics',
  'expedition.pack.eat': 'Eat a berry',
  'expedition.pack.drink': 'Drink a tonic',
  'expedition.gathered': '+{amount} {resource}',

  // Why you are slow, stuck or hurting.
  'expedition.status.rooted': 'Rooted',
  'expedition.status.soaked': 'Soaked',
  'expedition.status.burning': 'Burning',
  'expedition.status.slowed': 'Slowed',
  'expedition.status.bramble': 'In brambles',
  'expedition.status.shield': 'Stone skin',

  // The way on.
  'expedition.exit.notYet': 'The way on opens when the Hollows are broken',
  'expedition.exit.warden': 'The way on opens when the ring breaks',
  'expedition.exit.open': 'Walk on through the gold marker',
  'expedition.exit.gather': 'The way is open. Step off the marker to stay and gather',

  // The Ringworks, once the last ring breaks.
  'expedition.choice.prompt': 'Hold {key} to take up the ember',

  // Walking home early.
  'expedition.retreat.body': 'Walk home now? You keep what you carry.',
  'expedition.retreat.yes': 'Walk home',
  'expedition.retreat.no': 'Stay',

  // Making a friend.
  'meadow.walk': 'Walk up to {keeper}',
} as const;

export type ExpeditionSceneLineId = keyof typeof LINES;
