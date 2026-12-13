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
  'expedition.objective.lightWay': 'Light the way',
  /** A glade that is reached, not cleared (Shalefall's slide). */
  'expedition.objective.reach': 'Reach the bottom',

  // The Warden's bar: how far along, and why a swing did nothing.
  'expedition.warden.round': 'Round {n} of {m}',
  'expedition.warden.act': 'Act {n} of {m}',
  'expedition.warden.closed': 'Guard closed: answer its move',
  'expedition.warden.open': 'Open: strike now',
  'expedition.warden.snagged': 'Snagged: strike now',
  'expedition.warden.shell': 'Stone shell: land all three swings',
  'expedition.warden.wick': 'Lit by a cold wick: snuff it',
  'expedition.companion.refuses': '{name} will not strike. Leave it be',
  'expedition.companion.down': '{name}: out of the fight',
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
  'expedition.slot.ring': 'Cast now',
  // A blessing press the rules let pass, or drop, says what happened.
  'expedition.slot.cooling': '{blessing} is not ready yet',
  'expedition.slot.dimmed':
    '{blessing} is dimmed: a tier lower (never below I) until {keeper} is cared for',
  'expedition.pack.berries': 'Berries',
  'expedition.pack.tonics': 'Tonics',
  'expedition.pack.eat': 'Eat a berry',
  'expedition.pack.drink': 'Drink a tonic',
  'expedition.pack.eating': 'Still eating: the last one is still working',
  'expedition.pack.eatingStrike': 'Still eating: no swing until it is down',
  'expedition.pack.working': 'Eating: the flame is rising',
  'expedition.pack.keep': 'Berries are also what you offer a creature. Keep one or two.',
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
  'expedition.status.murk': 'Cold dark: reach a lit lamp',
  'expedition.hint.bramble.none':
    'Brambles slow you to a crawl. Go round them, or bring Gale Step.',
  // The first time a Warden's blow lands: what hit you, and how not to be there next time.
  'expedition.hurt.wardenDash':
    'Its dash hit you. When a frost lane points at you, step out ({key}).',
  'expedition.hurt.charge':
    'Its charge hit you. When a long frost lane points at you, step out sideways ({key}).',
  'expedition.hurt.rootPatch':
    'Its roots caught you. Step off a frost patch before it closes ({key}).',
  'expedition.hurt.lash': 'Its lash hit you. Step out of the frost lane before it cracks ({key}).',
  'expedition.hurt.wave': 'Its wave hit you. Sidestep through the frost band as it rolls ({key}).',
  'expedition.hurt.wardenSlam':
    'Its slam hit you. Step out of the wide frost ring before it lands ({key}).',
  'expedition.hurt.boulder':
    'A boulder hit you. Step out of the frost circle where it will fall ({key}).',
  'expedition.hurt.flameCone':
    'Her flame hit you. Step out of the frost fan before it lights ({key}).',
  'expedition.hurt.ember':
    'An ember hit you. Step out of the frost circle where it will fall ({key}).',
  'expedition.hurt.chain':
    'The chain hit you. Keep off the frost lines between the Hollows ({key} steps out).',
  'expedition.hurt.bolt': 'Its bolt hit you. Step out of the thin frost lane ({key}).',
  // What to do about a Warden's move, shown with its frost until that move is answered once.
  'expedition.answer.wardenDash': 'It will rush down the frost lane. Step out sideways ({key}).',
  'expedition.answer.rootPatch': 'Roots rise in the frost patches. Step off them ({key}).',
  'expedition.answer.lash': 'It lashes down the frost lane. Step out sideways ({key}).',
  'expedition.answer.wave': 'A wave rolls down the frost band. Sidestep through it ({key}).',
  'expedition.answer.wardenSlam': 'It slams the whole frost ring. Get outside it ({key}).',
  'expedition.answer.boulder': 'A boulder falls on the frost circle. Step out of it ({key}).',
  'expedition.answer.flameCone': 'She breathes down the frost fan. Go round to her side ({key}).',
  'expedition.answer.ember': 'Embers fall on the frost circles. Stand between them ({key}).',
  'expedition.answer.chain': 'The frost lines between her Flits will fire. Stand off them ({key}).',
  'expedition.answer.bolt': 'A bolt comes down the thin frost lane. Step aside ({key}).',
  // A Warden's Hollow is part of the duel: each use is said once, when it is first true.
  'expedition.lesson.lure': 'Its blows hit its own Hollow too. Stand so the frost covers it.',
  'expedition.lesson.caught': 'Its own blow threw its Hollow. The guard is wide open: strike.',
  'expedition.lesson.carrier':
    'Its Hollow carries the cold wick. Lead the wave over it, or still it.',
  'expedition.lesson.ring':
    'This ring is {name}’s. Cast it ({key}) while the guard is open: the ring cracks at once.',
  'expedition.companion.stands': '{name}',
  'expedition.companion.lured': '{name}: in the frost',
  'expedition.companion.thrown': '{name}: thrown down',
  'expedition.companion.carries': '{name}: carries the cold wick',
  // The lesson before the first Warden: one Hollow whose blow must be stepped out of.
  'expedition.lesson.charge':
    'This one charges down the long frost lane. Step out sideways ({key}) before it comes.',
  // A freed region walked again, its Warden's ground cleared (no ring to take, no one left to
  // befriend): the marker is home.
  'expedition.next.meadow': 'The glade is warm again. Walk through the gold marker to go home.',
  'expedition.next.on': 'The way is open. Walk on through the gold marker.',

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
  'expedition.lesson.ashmother': 'Her flame leaves the ground burning. Go round her, not away.',
  'expedition.lesson.ringwright': 'All six rings. Empty the frost bar to crack them one by one.',
  'expedition.low.eat': 'Your flame is low. Eat a berry ({key}).',
  'expedition.low.drink': 'Your flame is low. Drink a tonic ({key}).',
  'expedition.low.home':
    'Your flame is low and the pack is empty. Berries grow at your hearth. Pause ({key}) to walk home.',

  // Things to take.
  'expedition.prompt.gather': 'Hold {key} to gather {what}',
  'expedition.prompt.light': 'Hold {key} to light the lamp',
  'expedition.prompt.bank': 'Hold {key} to bank the kiln',
  'expedition.exit.lamps': 'The hedge opens when its lamps are lit',
  // The shape of the road, said once each, the first time it happens to you.
  'expedition.lesson.wind': 'The wind only pushes. Wait for the lull, or sidestep through it.',
  'expedition.lesson.murk': 'The dark is cold. A lit lamp keeps it off: light the next one.',
  'expedition.lesson.wave': 'The water only pushes and soaks. Cross between waves, or ride it.',
  'expedition.ring.taken': 'You take the cracked ring. It goes home with you.',

  // The fall.
  'expedition.fall.body':
    'You wake at your hearthstone at dawn. Stages you finished stay cleared. This one starts again.',

  // The Ringworks, once the last ring breaks.
  'expedition.choice.prompt': 'Hold {key} to take up the ember',

  // Walking home early.
  // The pause panel adds what it costs (days, the stage begun again) under these words.
  'expedition.retreat.body':
    'Walk home now? You keep what you carry. Stages you finished stay cleared.',

  // Making a friend (the rest of the meadow's words are in `befriend.ts`).
  'meadow.berries': 'Berries to offer',
  'meadow.retreat.body': 'Walk home now? {keeper} will wait here in the meadow.',

  // Stormfield and the Ringworks hall (slice C).
  'expedition.lesson.bolt':
    'The bolt jumps from rod to rod. Cross after the crack, or light a rod lamp to stop it.',
  'expedition.lesson.moth': 'A moth follows your lamps. Light the way and it comes with you.',
  'expedition.order.wrong': 'They went out. Light them in order: one pip, then two, then three.',
  'expedition.exit.door': 'The door opens when its lamps are lit',

  // Shalefall and the Cinder Steps (slice B).
  'expedition.lesson.stone': 'A stone falls where the frost ring fills. Step out before it closes.',
  'expedition.lesson.slide':
    'The slope is coming down behind you. Keep ahead of the frost line, or step through a gold doorway.',
  'expedition.lesson.vent': 'The vent burns on a beat. Cross while it rests.',
  'expedition.lesson.kiln':
    'The kiln breath turns one way. Walk round behind it and hold {key} at its plate to bank it.',
} as const;

export type ExpeditionSceneLineId = keyof typeof LINES;
