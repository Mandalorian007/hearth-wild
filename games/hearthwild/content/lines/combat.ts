/**
 * Player-facing copy for the blight (rules-combat). Making a friend is in `befriend.ts`.
 * Plain typed maps; `{name}` marks a parameter. The shell's `line(id, params)` registry
 * (content/lines/index.ts) can take `COMBAT_LINES` as it is.
 */

export const COMBAT_LINES = {
  // ---- Hollows ----
  'hollow.stalker.name': 'Stalker',
  'hollow.stalker.about': 'Circles you, then lunges along the frost line.',
  'hollow.flit.name': 'Flit',
  'hollow.flit.about': 'Quick and brittle. They come in threes and peck.',
  'hollow.spitter.name': 'Spitter',
  'hollow.spitter.about': 'Keeps away and lobs a frost shard at the ring on the ground.',
  'hollow.brute.name': 'Brute',
  'hollow.brute.about': 'Slow, with a wide slam. Three swings in a row make it reel.',
  'hollow.wick.name': 'Wick',
  'hollow.wick.about': 'A cold lamp. Hollows near it cannot be hurt until you snuff it.',

  // ---- the region's stolen element, showing in its Hollows ----
  'twist.gusts': 'Cold gusts cross the field and shove whatever stands in them.',
  'twist.thorns': 'A broken Hollow leaves thorns that hold you if you step in.',
  'twist.puddles': 'Where they strike, cold water stays and slows you.',
  'twist.plated': 'Shale plating dulls your strikes until a heavy blow cracks it.',
  'twist.cinders': 'Where they strike, the ground burns for a while.',
  'twist.discharge': 'A broken Hollow crackles, then bursts. Step away.',

  // ---- Wardens: keepers who took a ring ----
  // Six kinds of line each (docs/design/wardens.md §3): before, phase, hit, opened, low,
  // after. Every one is short enough to read in a glance in the middle of a fight.
  'warden.gale.name': 'Warden Gale',
  'warden.gale.before': 'The wind never drops here. I made sure.',
  'warden.gale.phase2': 'Twigjack used to run ahead of me.',
  'warden.gale.hit': 'Too slow, little lantern.',
  'warden.gale.opened': 'My feet. They will not hold.',
  'warden.gale.caught': 'Out of my way! No. I did not mean that.',
  'warden.gale.low': 'If I stop, the kites come down.',
  'warden.gale.after': 'So still. I forgot how heavy I was.',
  'companion.gale.name': "Gale's Hollow",

  'warden.briar.name': 'Warden Briar',
  'warden.briar.before': 'Nothing here wilts. Nothing here leaves.',
  'warden.briar.phase2': 'My garden never flowers either.',
  'warden.briar.phase3': 'Hold still. Please. It is easier.',
  'warden.briar.hit': 'There. Rooted. Now you can stay.',
  'warden.briar.opened': 'My own roots. Let go of me!',
  'warden.briar.caught': 'Not you. The roots were not for you.',
  'warden.briar.call': 'Up. The garden is not done.',
  'warden.briar.low': 'One autumn. I could not bear one.',
  'warden.briar.after': 'It let go. I thought I held it.',
  'companion.briar.name': "Briar's Hollow",

  'warden.sluice.name': 'Warden Sluice',
  'warden.sluice.before': 'I hold the water back. All of it.',
  'warden.sluice.phase2': 'Every Hollow was somebody’s companion. Nobody told you?',
  'warden.sluice.phase3': 'I kept the water. Not who carried it.',
  'warden.sluice.hit': 'Float. It is easier than standing.',
  'warden.sluice.opened': 'My wick! It is dark in here.',
  'warden.sluice.caught': 'I have put out my own. Again.',
  'warden.sluice.call': 'Up. Carry my light for me.',
  'warden.sluice.opened.dry': 'Empty. Give me a moment to fill.',
  'warden.sluice.low': 'The banks are going. I can feel it.',
  'warden.sluice.after': 'She watered anything thirsty. I miss that.',
  'companion.sluice.name': "Sluice's Hollow",

  'warden.cairn.name': 'Warden Cairn',
  'warden.cairn.before': 'Stone does not grieve. Strike it and see.',
  'warden.cairn.phase2': 'Under the stone, more stone. Keep knocking.',
  'warden.cairn.phase3': 'Why does it wait? I said strike!',
  'warden.cairn.hit': 'That is what a mountain weighs.',
  'warden.cairn.opened': 'A crack. There was never a crack.',
  'warden.cairn.caught': 'You stood too close. You always did.',
  'warden.cairn.call': 'Stand up. Stone does not lie down.',
  'warden.cairn.low': 'I am so tired of being heavy.',
  'warden.cairn.after': 'It flinched. It never wanted to hurt anyone.',
  'companion.cairn.name': "Cairn's Hollow",
  'beat.hesitate': 'The Hollow flinches before it strikes.',

  'warden.ashmother.name': 'Warden Ashmother',
  'warden.ashmother.before': 'I am warm enough for both of us.',
  'warden.ashmother.phase2': 'A ring never goes out. Never goes hungry.',
  'warden.ashmother.phase3': 'Do not look at it. It forgot me.',
  'warden.ashmother.hit': 'Too close to the oven, little one.',
  'warden.ashmother.opened': 'My back is cold. Who opened the door?',
  'warden.ashmother.caught': 'I burned my own. Get up. Please.',
  'warden.ashmother.call': 'Up, little coal. Keep me warm.',
  'warden.ashmother.low': 'I baked for everyone. Who bakes for me?',
  'warden.ashmother.after': 'Give it the ring. I never could.',
  'warden.ashmother.returned': 'Oh. There you are, old stove.',
  'companion.ashmother.name': "Ashmother's Hollow",

  'warden.glass.name': 'Warden Glass',
  'warden.glass.before': 'I light a whole field alone. And you?',
  'warden.glass.phase2': 'Stand in a line. It carries better.',
  'warden.glass.phase3': 'It came to me once. Unasked.',
  'warden.glass.hit': 'Bright, was it not?',
  'warden.glass.opened': 'Dark. Why is it dark?',
  'warden.glass.caught': 'It struck my own. It was meant to carry.',
  'warden.glass.call': 'Up. Stand where I can see you.',
  'warden.glass.low': 'One lamp is failing. It is mine.',
  'warden.glass.after': 'It never needed holding. It liked my light.',
  'companion.glass.name': "Glass's Hollow",

  'warden.ringwright.name': 'The Ringwright',
  'warden.ringwright.before': 'Six lent you warmth. What when they die?',
  'warden.ringwright.phase2': 'I outlived nine companions. Count them with me.',
  'warden.ringwright.ring.wind': 'The wind ring cracks and turns warm.',
  'warden.ringwright.ring.leaf': 'The leaf ring cracks and turns warm.',
  'warden.ringwright.ring.water': 'The water ring cracks and turns warm.',
  'warden.ringwright.ring.stone': 'The stone ring cracks and turns warm.',
  'warden.ringwright.ring.fire': 'The fire ring cracks and turns warm.',
  'warden.ringwright.ring.spark': 'The spark ring cracks and turns warm.',
  'warden.ringwright.all': 'Then all of it. Everything I kept.',
  'warden.ringwright.hit': 'That is how losing one feels.',
  'warden.ringwright.opened': 'A warm ring. I had forgotten warm.',
  'warden.ringwright.caught': 'Old friend. I never once missed you before.',
  'warden.ringwright.call': 'Up, old friend. One more.',
  'warden.ringwright.low': 'I only wanted none of them to end.',
  'warden.ringwright.after': 'They were never mine to keep. Were they?',
  'companion.ringwright.name': 'His oldest companion',

  // ---- objective chip ----
  'objective.followPath': 'Follow the gold marker',
  'objective.breakHollows': 'Break the Hollows',
  'objective.snuffWick': 'Snuff the cold wick',
  'objective.breakWarden': 'Break {warden}’s ring',
  'objective.breakRingwright': 'Six blessings against six stolen rings',
  'objective.returnRing': 'Give the cracked ring back to the Hollow (hold {key})',
  'objective.wayOpen': 'The way is open',
  'objective.choice': 'The ember is in your hands',
  'objective.fell': 'The lantern gutters…',

  // ---- one prompt, at the moment it is needed ----
  'hint.sidestep': 'Frost on the ground shows where it will strike. Sidestep out ({key}).',
  'hint.flits': 'Flits are brittle. One swing each.',
  'hint.eat': 'Low flame? Eat a berry ({key}). You can walk while you eat.',
  'hint.warden': 'Its guard is closed. Step out of its move, then strike while it kneels.',
  'hint.bramble': 'Brambles slow you to a crawl. Gale Step clears them ({key}).',
  'hint.spitter': 'Spitters aim at where you stand. Keep moving.',
  'hint.wick': 'Frost-lit Hollows cannot be hurt. Snuff the cold wick first.',
  'hint.brute': 'Step out of the slam, then land all three swings to make it reel.',
  'hint.shell': 'A stone shell. A full combo cracks a layer; Tide Wall breaks it.',
  'hint.chain': 'Frost lines join her Hollows. Break one to break the chain.',
  'prompt.returnRing': 'Hold {key} to give the ring back',

  // ---- blessings ----
  'blessing.galeStep.name': 'Gale Step',
  'blessing.galeStep.about': 'A fast dash that cuts every Hollow you pass through.',
  'blessing.rootSnare.name': 'Root Snare',
  'blessing.rootSnare.about': 'Holds nearby Hollows in place. Held Hollows take harder strikes.',
  'blessing.tideWall.name': 'Tide Wall',
  'blessing.tideWall.about': 'A wave that knocks Hollows back and soaks them.',
  'blessing.stoneSkin.name': 'Stone Skin',
  'blessing.stoneSkin.about': 'A shell that takes the next hit for you.',
  'blessing.kilnBreath.name': 'Kiln Breath',
  'blessing.kilnBreath.about': 'A sweep of flame that leaves Hollows burning.',
  'blessing.chainSpark.name': 'Chain Spark',
  'blessing.chainSpark.about': 'A bolt that jumps between Hollows. Twice as strong on soaked ones.',
} as const;

export type CombatLineId = keyof typeof COMBAT_LINES;

export function isCombatLine(id: string): id is CombatLineId {
  return Object.hasOwn(COMBAT_LINES, id);
}

/** Fill `{name}` parameters. A stand-in until the shell's `line()` registry lands. */
export function combatLine(id: CombatLineId, params?: Record<string, string | number>): string {
  const text: string = COMBAT_LINES[id];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in params ? String(params[key]) : whole,
  );
}

/** Registry pickup (content/lines/index.ts globs for `LINES`). */
export const LINES: Record<string, string> = COMBAT_LINES;
