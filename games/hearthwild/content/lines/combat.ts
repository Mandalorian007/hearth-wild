/**
 * Player-facing copy for the blight and for making a friend (rules-combat).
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
  'warden.gale.name': 'Warden Gale',
  'warden.gale.before': 'You carried a flame all this way? The wind will have it.',
  'warden.gale.phase2': 'Twigjack used to run ahead of me. Now I am the fast one.',
  'warden.gale.after': 'It is so still. I had forgotten how heavy I was.',
  'companion.gale.name': "Gale's Hollow",

  'warden.briar.name': 'Warden Briar',
  'warden.briar.before': 'Nothing here leaves. Stand still and you will see why.',
  'warden.briar.phase2': 'My garden never wilts. It never flowers either.',
  'warden.briar.phase3': 'Hold still. Please. It is easier.',
  'warden.briar.after': 'It let go of me. I thought I was the one holding on.',
  'companion.briar.name': "Briar's Hollow",

  'warden.sluice.name': 'Warden Sluice',
  'warden.sluice.before':
    'She was my Pailican once. She still follows me. That is all I ask of her.',
  'warden.sluice.phase2': 'Every Hollow you broke was somebody’s companion. Did nobody tell you?',
  'warden.sluice.phase3': 'I kept the water. I only gave up the one who carried it.',
  'warden.sluice.after': 'She used to pour it over anything that looked thirsty. I miss that.',
  'companion.sluice.name': "Sluice's Hollow",

  'warden.cairn.name': 'Warden Cairn',
  'warden.cairn.before': 'Stone does not grieve. Strike it and see.',
  'warden.cairn.phase2': 'Why does it wait? I told it to strike!',
  'warden.cairn.after': 'It flinched. All this time, and it still did not want to hurt anyone.',
  'companion.cairn.name': "Cairn's Hollow",
  'beat.hesitate': 'The Hollow flinches before it strikes.',

  'warden.ashmother.name': 'Warden Ashmother',
  'warden.ashmother.before': 'I am warm enough for both of us. That was the bargain.',
  'warden.ashmother.phase2': 'A ring never goes out. A ring never goes hungry.',
  'warden.ashmother.phase3': 'Do not look at it like that. It does not know me.',
  'warden.ashmother.after': 'The ring is cracked. Give it back to it. I could not.',
  'warden.ashmother.returned': 'Oh. There you are, old stove.',
  'companion.ashmother.name': "Ashmother's Hollow",

  'warden.glass.name': 'Warden Glass',
  'warden.glass.before': 'I light a whole field by myself. What does your little lantern do?',
  'warden.glass.phase2': 'More of you. Stand in line. It carries better.',
  'warden.glass.phase3': 'It was drawn to me once. I did not have to hold it there.',
  'warden.glass.after':
    'There is a bench in my workshop that mends things. I only ever used it on rings.',
  'companion.glass.name': "Glass's Hollow",

  'warden.ringwright.name': 'The Ringwright',
  'warden.ringwright.before': 'Six keepers lent you their warmth. What will you do when they die?',
  'warden.ringwright.ring.wind': 'The wind ring cracks and turns warm.',
  'warden.ringwright.ring.leaf': 'The leaf ring cracks and turns warm.',
  'warden.ringwright.ring.water': 'The water ring cracks and turns warm.',
  'warden.ringwright.ring.stone': 'The stone ring cracks and turns warm.',
  'warden.ringwright.ring.fire': 'The fire ring cracks and turns warm.',
  'warden.ringwright.ring.spark': 'The spark ring cracks and turns warm.',
  'warden.ringwright.all': 'Then all of it. Everything I kept.',
  'warden.ringwright.after':
    'It was the first one I made. I could not bear to lose its warmth twice.',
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
  'hint.warden':
    'The Warden wears the gold name. Every hit chips its frost bar. Empty it to break the ring.',
  'hint.bramble': 'Brambles slow you to a crawl. Gale Step clears them ({key}).',
  'hint.spitter': 'Spitters aim at where you stand. Keep moving.',
  'hint.wick': 'Frost-lit Hollows cannot be hurt. Snuff the cold wick first.',
  'hint.brute': 'Step out of the slam, then land all three swings to make it reel.',
  'hint.shell': 'A stone shell. A full combo cracks a layer; a wave breaks it.',
  'hint.chain': 'Frost lines join her Hollows. Break one to break the chain.',
  'prompt.gather': 'Hold {key} to gather',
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

  // ---- making a friend ----
  'befriend.objective': 'Hold {key} to offer a berry',
  'befriend.tooFar': 'Step a little closer',
  'befriend.holding': 'Keep still…',
  'befriend.startled': 'It startled. Let go and give it a breath.',
  'befriend.settled': 'It has settled. Offer again.',
  'befriend.sprung': 'Too eager. The ring sprang open.',
  'befriend.restart': 'It backed right off. Offer another berry.',
  'befriend.done': 'It trusts you.',
  'befriend.rhythm.twigjack': 'Twigjack comes close, backs off, and comes close again.',
  'befriend.rhythm.tumblemoss': 'Tumblemoss is half asleep. Give it time to settle.',
  'befriend.rhythm.pailican': 'Pailican tilts its head on the same beat, every time.',
  'befriend.rhythm.grubble': 'Grubble checks its pebbles. Then checks them again.',
  'befriend.rhythm.kilnback': 'Kilnback is in no hurry at all.',
  'befriend.rhythm.glimmoth': 'Glimmoth drifts toward the lantern while you keep it still.',
  'befriend.plate.twigjack': 'Twigjack — will haul for the hearth. Lends Gale Step.',
  'befriend.plate.tumblemoss': 'Tumblemoss — will plant for the hearth. Lends Root Snare.',
  'befriend.plate.pailican': 'Pailican — will water for the hearth. Lends Tide Wall.',
  'befriend.plate.grubble': 'Grubble — will quarry for the hearth. Lends Stone Skin.',
  'befriend.plate.kilnback': 'Kilnback — will smelt for the hearth. Lends Kiln Breath.',
  'befriend.plate.glimmoth': 'Glimmoth — will light the hearth. Lends Chain Spark.',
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
