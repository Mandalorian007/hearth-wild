/**
 * Copy for the finale (ending-r8): the last picture, the story in numbers, the thank-you and
 * what can be done next. The two endings' own pages keep their words in `story.ts`.
 *
 * Params: `{n}` a count, `{of}` the most there is, `{h}` hours, `{m}` minutes (two digits),
 * `{host}` where a link leads.
 */
export const LINES: Record<string, string> = {
  // ── the last picture: your own hearth ────────────────────────────────────────────────
  'ending.home.title': 'And home again',
  'ending.home.a': 'You walk the road back the way you came. Every ring you pass is warm.',
  'ending.home.b.all':
    'Six keepers are waiting by the fire you built. That is the whole book, read in a circle.',
  'ending.home.b.some':
    'Your keepers are waiting by the fire you built. That is the whole book, read in a circle.',
  'ending.home.alt':
    'Your hearth at first light: your keepers, the buildings you raised, and the freed Wardens with their lanterns.',
  'ending.turn': 'Turn the page',

  // ── this player's story in numbers ───────────────────────────────────────────────────
  'ending.numbers.title': 'Your story',
  'ending.numbers.sub.mend': 'This is how you read it.',
  'ending.numbers.sub.keep': 'This is how you read it, so far.',
  'ending.numbers.days': 'Days at the hearth',
  'ending.numbers.keepers': 'Keepers brought home',
  'ending.numbers.buildings': 'Buildings raised',
  'ending.numbers.level': 'Hearth level',
  'ending.numbers.gear': 'Gear made better',
  'ending.numbers.light': 'Light brought home',
  'ending.numbers.goods': 'Goods your hearth made',
  'ending.numbers.falls': 'Times you fell and got up',
  'ending.numbers.time': 'Time in the book',
  'ending.numbers.value': '{n}',
  'ending.numbers.valueOf': '{n} of {of}',
  'ending.numbers.hours': '{h} h {m} min',
  'ending.numbers.minutes': '{m} min',
  'ending.numbers.next': 'Close the book',

  // ── the book closes: thank you, and what now ─────────────────────────────────────────
  'ending.end.mend': 'The end',
  'ending.end.keep': 'The end, for now',
  'ending.thanks': 'Thank you for playing.',
  'ending.thanks.makers':
    'We made this book hoping someone would keep its fire going. You did. From all of us who made it: thank you.',
  'ending.keep.note': 'The last page can be turned back from the road map, whenever you like.',
  'ending.next.title': 'What you can do now',
  'ending.next.tend': 'Keep tending the hearth',
  'ending.next.tend.sub': 'Your hearth goes on, and the freed roads are open to walk again.',
  'ending.next.new': 'Begin a new story',
  'ending.next.new.sub': 'Start the book again from its first page.',
  'ending.discord': 'Join the ThunderClap Discord',
  'ending.discord.sub': 'Opens {host} in a new tab. Come and say hello to the makers.',
  'ending.discord.copy': 'Copy link',
  'ending.discord.copied': 'Copied',
  'ending.discord.copiedAnnounce': 'Link copied.',
  'ending.discord.copyBlocked': 'Your browser blocked copying. Copy the link here:',
  'ending.discord.popupBlocked': 'Your browser blocked the new tab. Copy the link here:',
  'ending.discord.close': 'Close',
};
