/**
 * Copy the expedition and befriending scenes add on top of `combat.ts`, `story.ts`,
 * `tutorial.ts` and `ui.ts` (those are used first; only what they do not say lives here).
 * Ids start `expedition.` (the fight) or `meadow.` (making a friend).
 */
export const LINES = {
  // Where you are.
  'expedition.stage': 'Stage {stage} of {total}',
  'expedition.stage.warden': 'The Warden’s ground',
  'expedition.stage.ringworks': 'Hall {stage} of {total}',
  'expedition.objective.left': '{objective} · {left} left',

  // The Warden's bar: how far along, and why a swing did nothing.
  'expedition.warden.round': 'Round {n} of {m}',
  'expedition.warden.shell': 'Stone shell: land all three swings',
  'expedition.warden.wick': 'Lit by a cold wick: snuff it',
  'expedition.warden.open': 'Your hits count. The Hollow beside it is no shield',
  'expedition.companion.down': 'Out of the fight',
  'expedition.flame.gain': '+{n}',

  // The action bar and the pack.
  'expedition.action.strike': 'Strike',
  'expedition.action.sidestep': 'Sidestep',
  'expedition.slot.empty': 'Empty blessing slot',
  'expedition.slot.empty.word': 'Empty',
  'expedition.slot.shut': 'Blessing slot, not open yet. Keepers and a bigger hearth open it.',
  'expedition.slot.shut.word': 'Not open',
  'expedition.slots': 'Blessings',
  'expedition.slots.none': 'Blessings · lent by keepers at your hearth',
  'expedition.slot.active': 'Shield up',
  'expedition.pack.berries': 'Berries',
  'expedition.pack.tonics': 'Tonics',
  'expedition.pack.eat': 'Eat a berry',
  'expedition.pack.drink': 'Drink a tonic',
  'expedition.pack.eating': 'Still eating',
  'expedition.pack.flameFull': 'Your flame is full',
  'expedition.pack.empty': 'Your pack is empty',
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

  // The first glade, and a low flame.
  'expedition.lesson.strike': 'Strike the Hollow. Tap or hold: you turn to the nearest one.',
  'expedition.lesson.strike.mouse':
    'Strike the Hollow. Tap or hold (a click strikes too): you turn to the nearest one.',
  'expedition.lesson.briar': 'Frost patches hold you where you stand. Step off before the lash.',
  'expedition.lesson.sluice': 'Waves roll out and push you back. Sidestep through them.',
  'expedition.lesson.ashmother': 'Her flame leaves the ground burning. Keep off it.',
  'expedition.lesson.ringwright': 'All six rings. Empty the frost bar to crack them one by one.',
  'expedition.low.eat': 'Your flame is low. Eat a berry ({key}).',
  'expedition.low.drink': 'Your flame is low. Drink a tonic ({key}).',
  'expedition.low.home':
    'Your flame is low and the pack is empty. Berries grow at your hearth. Pause ({key}) to walk home.',

  // Things to take.
  'expedition.prompt.gather': 'Hold {key} to gather {what}',
  'expedition.ring.taken': 'You take the cracked ring. It goes home with you.',

  // The fall.
  'expedition.fall.body':
    'You wake at your hearthstone at dawn. Stages you finished stay cleared. This one starts again.',

  // The Ringworks, once the last ring breaks.
  'expedition.choice.prompt': 'Hold {key} to take up the ember',

  // Walking home early.
  'expedition.retreat.body':
    'Walk home now? You keep what you carry. {days} days pass at your hearth, and this stage starts again when you come back. Stages you finished stay cleared.',

  // Making a friend.
  'meadow.walk': 'Walk up to {keeper}',
  'meadow.berries': 'Berries to offer',
  'meadow.offer.none': 'No berries left. Hold {key} to hold out an open hand',
  'meadow.retreat.body': 'Walk home now? {keeper} will wait here in the meadow.',
  'meadow.holding': 'Keep holding. The ring is closing.',
} as const;

export type ExpeditionSceneLineId = keyof typeof LINES;
