/**
 * Player-facing copy for making a friend (the meadow). `{key}` is where the button glyph goes;
 * the words after it start "to <verb>", which is also what the touch Use button reads.
 * Plain words, sentence case, short: every line fits one chip.
 */
export const LINES = {
  // ---- the one prompt: what it is doing, and what to do about it ----
  'befriend.prompt.walk': 'It is watching you. Walk up, into the gold ring.',
  'befriend.prompt.walkClose': 'It is watching you. Walk right up beside it.',
  'befriend.prompt.wait': 'It is looking away. Stand still until it looks back.',
  'befriend.prompt.offer': 'It is curious. {key} to offer a berry',
  'befriend.prompt.offerHand': 'It is curious. {key} to offer an open hand',
  'befriend.prompt.setDown': 'It is curious. {key} to set a berry down',
  'befriend.prompt.setDownHand': 'It is curious. {key} to show an open hand',
  'befriend.prompt.stepBack': 'It will not eat from the hand. Step back out of the ring.',
  'befriend.prompt.stepBackHand': 'It is shy of a hand so close. Step back out of the ring.',
  'befriend.prompt.wary': 'It is looking away. Stand still and wait.',
  'befriend.prompt.turning': 'It is turning back to you. Not yet.',
  'befriend.prompt.startled': 'It startled. Stand still and let it settle.',
  'befriend.prompt.glad': 'It loved the berry. Let it eat.',
  'befriend.prompt.gladHand': 'It sniffed your hand. Wait for its next look.',
  'befriend.prompt.arriving': 'It has not seen you yet. Stand still and watch it.',
  'befriend.prompt.mending': 'The fight is over. The glade is mending.',
  'befriend.prompt.ring': 'The glade is safe now. Watch the ring of light.',
  'befriend.prompt.drawn': 'Stand still, lantern up. It will drift over to you.',
  'befriend.walkHome': 'Walk home together',

  // ---- the mood, in a word ----
  'befriend.mood.curious': 'Curious',
  'befriend.mood.wary': 'Looking away',
  'befriend.mood.startled': 'Startled',
  'befriend.mood.glad': 'Glad',
  'befriend.mood.friends': 'Friends',

  // ---- the pack, and the row of berries ----
  'befriend.pack.berries': 'Berries to offer',
  'befriend.pack.none': 'No berries',
  'befriend.streak.label': 'In a row',
  'befriend.streak.aria': 'Berries it took in a row: {n}. Each one in a row is worth more.',

  // ---- why trust just moved: every number here is what the bar just did ----
  'befriend.why.glad': 'A berry, well timed. Trust +{n}',
  'befriend.why.streak': '{streak} berries in a row: each is worth more. Trust +{n}',
  'befriend.why.hand': 'An open hand. Trust +{n}. A berry is worth three.',
  'befriend.why.early': 'It has not looked at you yet. Nothing was given.',
  'befriend.why.notYet': 'Not yet. Nothing was given. Wait for it to look.',
  // A mistimed offer: nothing is taken, nothing is earned, and the line never shows a number.
  'befriend.why.kept': 'It was not looking. You kept the berry. Once more and it startles.',
  'befriend.why.keptHand': 'It was not looking. Once more and it startles.',
  'befriend.why.snatched': 'It snatched the berry and turned away. Step back sooner. Trust +{n}',
  'befriend.why.snatchedFlat': 'It snatched the berry and turned away. Step back sooner.',
  'befriend.why.snatchedHand': 'It turned away from your hand. Step back sooner.',
  'befriend.why.rushed': 'You walked while it looked away. Trust −{n}',
  'befriend.why.pushed': 'You offered twice while it looked away. Trust −{n}',
  'befriend.why.shied': 'It is still startled. Trust −{n}',
  'befriend.why.noLoss': 'It startled. No trust was lost.',
  // With nothing just said: what standing here is doing. No number, and never beside a press.
  'befriend.why.patience': 'Standing still. Trust is growing.',
  'befriend.why.hushed': 'You reached too soon. Trust waits until it looks back.',
  'befriend.why.usedTo': 'It is getting used to you.',
  'befriend.why.noBerries': 'No berries in your pack. An open hand works too. It takes longer.',
  'befriend.why.taught': 'It was not looking, so you kept the berry. Offer when it looks at you.',
  'befriend.why.taughtHand': 'It was not looking. Offer when it looks at you.',
  'befriend.why.taughtStartled': 'It is startled, so you kept the berry. Let it settle first.',
  'befriend.why.taughtStartledHand': 'It is startled. Let it settle first.',
  'befriend.why.tooFar': 'Too far away. Step into the gold ring.',
  'befriend.why.busy': 'Its mouth is full.',
  'befriend.why.busyLaid': 'The berry is down. Step back.',
  'befriend.why.laid': 'Set down. Now step back out of the ring.',
  'befriend.why.steps': 'It hears your steps. Stand still.',

  // ---- each creature's way, said once under the picture ----
  'befriend.hint.twigjack': 'Offer when Twigjack looks at you. When it looks away, stand still.',
  'befriend.hint.tumblemoss':
    'Tumblemoss is half asleep. It only eats when you are right beside it.',
  'befriend.hint.pailican': 'Pailican tilts its head on the same beat, every time. Count it.',
  'befriend.hint.grubble': 'Grubble will not eat from the hand. Set the berry down and step back.',
  'befriend.hint.kilnback': 'Kilnback is in no hurry. Stand still through its long looks away.',
  'befriend.hint.glimmoth': 'Glimmoth drifts to a lantern held still. A footstep sends it back.',

  // ---- friends ----
  'befriend.done': 'It trusts you.',
  // The plate says what happened: startles, then berries, then mistimed offers, then the time.
  'befriend.tally.clean': 'You read it well. Not one startle.',
  'befriend.tally.noStartle': 'Not one startle.',
  'befriend.tally.startle': 'One startle on the way. It forgave you.',
  'befriend.tally.startles': '{n} startles on the way. It forgave you.',
  'befriend.tally.berries': '{n} berries given.',
  'befriend.tally.berry': 'One berry given.',
  'befriend.tally.none': 'No berries given.',
  'befriend.tally.berryWasted': 'One berry given, and snatched: you stood too close.',
  'befriend.tally.oneWasted': '{n} berries given, one snatched from under your feet.',
  'befriend.tally.someWasted': '{n} berries given, {w} snatched from under your feet.',
  'befriend.tally.allWasted': '{n} berries given, all snatched from under your feet.',
  'befriend.tally.mistimed': 'One offer came at the wrong moment.',
  'befriend.tally.mistimeds': '{n} offers came at the wrong moment.',
  'befriend.tally.waited': 'You only waited, and that was enough.',
  'befriend.tally.time': 'Friends in {n} seconds.',
  'befriend.plate.twigjack': 'Twigjack — will haul for the hearth. Lends Gale Step.',
  'befriend.plate.tumblemoss': 'Tumblemoss — will plant for the hearth. Lends Root Snare.',
  'befriend.plate.pailican': 'Pailican — will water for the hearth. Lends Tide Wall.',
  'befriend.plate.grubble': 'Grubble — will quarry for the hearth. Lends Stone Skin.',
  'befriend.plate.kilnback': 'Kilnback — will smelt for the hearth. Lends Kiln Breath.',
  'befriend.plate.glimmoth': 'Glimmoth — will light the hearth. Lends Chain Spark.',
} as const;

export type BefriendLineId = keyof typeof LINES;
