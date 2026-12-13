/**
 * Copy only the hearth scene needs (hearth-scene). Everything else it says comes from
 * `ui.ts`, `tutorial.ts` and `hearth.ts`. A `{key}` is replaced by the glyph of the action
 * named in `HEARTH_SCENE_KEYS`. Chips and prompts do not end in a full stop; notes do.
 */
export const HEARTH_SCENE = {
  // ── Things around the hearth ───────────────────────────────────────────────────────────
  'hearthScene.thing.reeds': 'Reeds',

  // ── Prompts beside the thing they are about ────────────────────────────────────────
  'hearthScene.prompt.gather': 'Hold {key} to gather {what}',
  // One verb at every place at home (menus.md §5): Look spends nothing.
  'hearthScene.prompt.look': 'Press {key} to look at {place}',
  'hearthScene.look.hearthstone': 'the hearthstone',
  'hearthScene.look.sign': 'the road sign',
  'hearthScene.card.title.keeper': "{keeper}'s {building}",
  'hearthScene.card.title.the': 'The {building}',
  'hearthScene.card.title.site': 'The {building}, going up',
  'hearthScene.card.name.the': 'the {building}',
  'hearthScene.card.name.site': 'the site',
  'hearthScene.card.work': 'Its work:',
  'hearthScene.card.makes': 'Makes {goods}. About {n} a day. It goes straight to the store',
  'hearthScene.card.cold':
    'Cold: a Hollow reached it outside the warm light. The next {goods} it makes are lost',
  'hearthScene.card.plenty': 'Resting: the store has plenty of {goods}',
  'hearthScene.card.noNest': '{keeper} has no nest. Open Plans to set one down',
  'hearthScene.card.level': 'Level {n} of {of}',
  'hearthScene.card.top': 'Level {n}. As good as it gets',
  'hearthScene.card.site.keeper': '{keeper} is building it. Done {when}',
  'hearthScene.card.site.nobody':
    'Nobody is building it yet. A keeper will come, or help raise it yourself',
  'hearthScene.card.site.soon': 'in about {n} minutes',
  'hearthScene.card.site.took': 'It took {goods}',
  'hearthScene.card.move': 'Move it',
  'hearthScene.card.help': 'Help raise it',
  'hearthScene.card.takeUp': 'Take it back up',
  'hearthScene.card.plans': 'Open Plans',
  'hearthScene.card.takeUp.title': 'Take the {building} back up?',
  'hearthScene.card.takeUp.body': 'The work so far is lost. You get back {goods}.',
  'hearthScene.card.takeUp.bodyFree': 'The work so far is lost.',
  'hearthScene.card.takeUp.yes': 'Take it up',
  'hearthScene.card.takeUp.no': 'Leave it',
  'hearthScene.card.tookUp': 'The {building} plan is back in your plans.',
  'hearthScene.prompt.putAway': 'Press {key} to put the plan away',
  'hearthScene.prompt.grows': 'Nothing left here. It grows back',
  'hearthScene.prompt.signNotYet': 'The road waits. First: {objective}',
  'hearthScene.prompt.signTurnBack': 'Press {key} to turn back the last page and choose again',
  'hearthScene.prompt.signDone': 'Every road is walked. The hearth is yours',

  // ── A second line above the prompt ─────────────────────────────────────────────────
  'hearthScene.hint.away': 'Work at the hearth carries on while you are away',
  'hearthScene.hint.few': 'Only {goods} for the road. Berries heal you out there',
  'hearthScene.hint.none': 'Nothing to pack. Berries heal you out there',
  'hearthScene.hint.leftHelping': 'Raising it: about {n} s left. Walk away to stop',
  'hearthScene.hint.leftKeeper': '{keeper} is on it: about {n} s left. It finishes without you',
  'hearthScene.hint.leftAlone': 'No keeper is on it now. About {n} s if you help raise it',
  'hearthScene.hint.store': 'The store is the shelf by the hearthstone. All you gather lands here',
  'hearthScene.hint.thenGear': 'With the goods carried, press again to ask for gear',
  'hearthScene.hint.miss': 'Too far. Step closer to the Hollow',
  'hearthScene.hint.supper': 'Supper stays in the store: {n} berries for the keepers',
  'hearthScene.hint.supperOne': 'Supper stays in the store: 1 berry for the keepers',
  'hearthScene.hint.handsFull': 'Your hands are full. Set the plan down or put it away first',
  'hearthScene.hint.practice':
    'It never hits back. Strike, sidestep, cast. Eating here uses a real berry',
  'hearthScene.prompt.practice': 'A straw Hollow, for practice. Strike with {key}',
  'hearthScene.pack.ate': 'Eaten from the store',

  // ── Leaving with a light pack ──────────────────────────────────────────────────────
  'hearthScene.few.title': 'Little for the road',
  'hearthScene.few.body': 'Only {goods} for the road. Berries heal you out there.',
  'hearthScene.few.bodyNone': 'Nothing to pack. Berries heal you out there.',
  'hearthScene.few.go': 'Set out anyway',
  'hearthScene.few.stay': 'Pick more',

  // ── Objectives the tutorial copy does not cover ────────────────────────────────────
  'hearthScene.objective.gatherFor': 'Gather {goods} for the {building}',
  'hearthScene.objective.pickForRoad': 'Pick berries for the road. They heal you out there',
  'hearthScene.objective.buildWork':
    '{keeper} could work a {building}. Open your book to the plans page',
  'hearthScene.objective.makeGear': 'Have your {gear} made at the {building}',
  'hearthScene.objective.helpRaise': 'Lend a hand: the {building} goes up faster',
  'hearthScene.objective.gatherForGear': 'Gather {goods} for your {gear}',
  'hearthScene.objective.helpGear': 'Lend a hand: your {gear} is made faster',
  'hearthScene.objective.roadWork': 'Set out: work carries on while you are away',
  'hearthScene.objective.rest': 'Rest at the hearthstone until morning',
  // A plan waits on goods the meadow has none of: the good, and the road that has it (H-5).
  'hearthScene.objective.roadFor': 'Fetch {goods} for the {building} on the road to {region}',
  'hearthScene.objective.roadAgain':
    'Fetch {goods} for the {building}: walk the road to {region} again',
  // Nothing is left to build (H-7): said once, warmly, and the chip asks for nothing more.
  'hearthScene.objective.whole': 'Every plan stands. The hearth is whole, and yours',
  'hearthScene.objective.stay': 'The hearth is yours. Stay as long as you like',
  'hearthScene.objective.told': 'The story is told. The hearth is yours',
  'hearthScene.objective.feed':
    '{keeper} went hungry. Pick berries: it eats as soon as the store has them',
  'hearthScene.objective.nightHollow': 'Strike the Hollow for {light} light',
  'hearthScene.objective.nightHollowAt': 'Strike the Hollow at the {building} for {light} light',

  // ── Setting a plan down, and moving a building (D-049) ─────────────────────────────
  'hearthScene.place.walk': 'Walk to carry the plan. It sits a step in front of you',
  'hearthScene.place.lit': 'In the light. Set it down',
  'hearthScene.place.raise':
    'Not enough light here. Raise the hearth to level {n}, or put it there',
  'hearthScene.place.raiseOnly': 'Not enough light here. Raise the hearth to level {n}',
  'hearthScene.place.never': 'The light never reaches this far. Put it there',
  'hearthScene.place.neverOnly': 'The light never reaches this far',
  'hearthScene.place.cold': 'Outside the light. A Hollow can leave it cold at night',
  'hearthScene.place.coldConfirm': 'Press {key} to set it down in the dark anyway',
  'hearthScene.place.coldAsk': 'Press {key} to choose this dark spot',
  'hearthScene.place.road': 'The road runs here. Walk on',
  'hearthScene.place.hearthstone': 'The hearthstone needs this ground. Walk on',
  'hearthScene.place.stands': 'The {building} stands here. Look at it to move it',
  'hearthScene.place.ends': 'The meadow ends here. Walk back',
  'hearthScene.place.wild.berries': 'Berries grow here. Walk on',
  'hearthScene.place.wild.wood': 'A tree grows here. Walk on',
  'hearthScene.place.wild.stone': 'A rock sits here. Walk on',
  'hearthScene.place.wild.fibre': 'Reeds grow here. Walk on',
  'hearthScene.place.wild.ore': 'An ore rock sits here. Walk on',
  'hearthScene.place.set': 'The {building} plan is set down.',
  'hearthScene.place.setFree': 'The {building} plan is set down. The first nest is free.',
  'hearthScene.move.button': 'Move a building',
  'hearthScene.move.why': 'No room? Any building can be moved. It costs nothing and loses nothing.',
  'hearthScene.move.choose': 'Walk up to the building you want to move',
  'hearthScene.move.lift': 'Press {key} to lift the {building}',
  'hearthScene.move.stop': 'Press {key} to leave them where they are',
  'hearthScene.move.carry': 'Walk to carry the {building}. Set it down anywhere free',
  'hearthScene.move.set': 'Press {key} to set it down',
  'hearthScene.move.back': 'Press {key} to put it back',
  'hearthScene.move.done': 'The {building} stands here now.',
  'hearthScene.move.handsFull': 'Your hands are full. Set the building down or put it back first',
  'hearthScene.move.dark':
    'The {building} stands in the dark. Move it into the light, or raise the hearth.',

  // ── The hearth gains a level (D-049, D-050) ────────────────────────────────────────
  'hearthScene.level.room': 'The light reaches further: room for {n} more buildings',
  'hearthScene.level.further': 'The light reaches further',
  'hearthScene.level.slot': 'Another blessing slot is open',
  'hearthScene.level.plan': 'You can build a {building}',
  'hearthScene.level.lights': 'Level {next} lights {n} more cells',
  'hearthScene.level.lightsOne': 'Level {next} lights 1 more cell',
  'hearthScene.level.gives': 'Level {next} gives room for {n} more buildings.',
  'hearthScene.level.givesLittle': 'Level {next} pushes the light a little further.',
  'hearthScene.level.needs': '{n} more warmth lights level {next}.',
  'hearthScene.level.raises':
    "What warms it: light you bring home ({light} each), a keeper at home ({keeper}), a building or a level of one ({building}), a step of a keeper's mastery ({mastery}), a step of gear ({gear}).",

  // ── Small notices ──────────────────────────────────────────────────────────────────
  'hearthScene.toast.stored': '{goods} to the store',
  'hearthScene.toast.level': 'The hearth grew warmer. It is hearth level {rank} now.',
  'hearthScene.toast.toppedUp': 'Packed for the road: {goods}',
  'hearthScene.toast.light': 'The hearth took back {light} light. Light makes the hearth warmer.',
  'hearthScene.toast.dusk': 'Dusk. The keepers come in for supper.',
  'hearthScene.toast.hungry':
    '{keeper} went hungry: the store was short. Its blessing is dim until it eats.',
  'hearthScene.toast.lateSupper': '{keeper} ate its supper. Its blessing is whole again.',
  'hearthScene.toast.duskAlone': 'Dusk. Night comes next.',
  'hearthScene.toast.night': 'Night. The keepers sleep.',
  'hearthScene.toast.hollowNear':
    'A Hollow came for the light and stopped at its edge. Strike it and the hearth takes light back.',
  'hearthScene.toast.hollowSnuffed':
    'A Hollow left the {building} cold, outside the warm light. The next {goods} it makes are lost.',
  'hearthScene.toast.hollowProwled':
    'A Hollow is at the {building}, outside the warm light. Strike it and the hearth takes light back.',
  'hearthScene.toast.takenUp': 'The {building} plan is back in your plans.',
  'hearthScene.toast.asked': '{keeper} will make it at the {building}.',

  // ── Buttons and labels ─────────────────────────────────────────────────────────────
  'hearthScene.hud.level': 'Hearth level {rank}',
  'hearthScene.hud.warmth': 'Warmth {have} of {need} for level {next}',
  'hearthScene.hud.warmthWhy':
    'Light you bring home and what you build warm the hearth. Light brought home: {light}.',
  'hearthScene.hud.store': 'In the store',
  'hearthScene.hud.eat': 'Eat',
  'hearthScene.hud.packAria': 'Eat. {count} to eat. Berries heal you in the blight',
  'hearthScene.hud.warmthTop': 'As warm as a hearth gets',
  'hearthScene.hud.keepers': 'Keepers',
  'hearthScene.hud.stock': '{name}: {n} of {cap} in the store',

  // ── Panels ─────────────────────────────────────────────────────────────────────────
  // The invitation to the straw Hollow: once in a story, then short after a change of kit.
  'hearthScene.note.tryFirst':
    'Try your kit on the straw Hollow by the south road. It never hits back.',
  'hearthScene.note.tryKit': 'Try it on the straw Hollow by the south road.',
  'hearthScene.note.keeper':
    '{keeper} is a keeper now. It lives and works here, and lends you a blessing.',
  'hearthScene.plans.where':
    'Gather it around the hearth by hand, or bring it home from the glades.',
  'hearthScene.keeper.jobNeeds':
    '{job} needs a {building}. Until one stands, there is none of that work.',
  'hearthScene.hearthstone.bench': 'Waiting here, not carried',
  'hearthScene.hearthstone.light': 'Light brought home so far: {light}',
  'hearthScene.hearthstone.needsLevel': 'Needs hearth level {rank}',
  'hearthScene.plans.early': 'More plans come with each keeper that moves in.',
  'hearthScene.ledger.early':
    'When a keeper moves in, this page shows what it is doing and what would help it.',
  'hearthScene.plans.takeUp': 'Take it back up',
  'hearthScene.plans.none': 'Nothing is going up.',
  'hearthScene.plans.level': 'Level {level}',
  'hearthScene.plans.size': '{w} by {h}',
  'hearthScene.plans.free': 'Free',
  'hearthScene.plans.workers': 'Worked by {keepers}',
  'hearthScene.plans.progress': '{percent} percent raised',
  'hearthScene.keeper.toBed': 'Going to bed',
  'hearthScene.keeper.plenty': 'Resting. Plenty of {goods} in the store',
  'hearthScene.keeper.toSupper': 'Coming in for supper',
  'hearthScene.keeper.nest': 'Has a nest of its own',
  'hearthScene.keeper.pinned': '{keeper} is set to {job}.',
  'hearthScene.keeper.auto': '{keeper} chooses its own work again.',
  'hearthScene.keeper.lends': 'Lends you {blessing}',
  'hearthScene.keeper.mended': 'Kept whole by the mending bench',
  'hearthScene.keeper.mastery': 'Mastery',
  'hearthScene.keeper.work': 'Choose its work',
  'hearthScene.keeper.workHint': 'Auto lets it pick whatever the hearth needs most.',
  'hearthScene.keeper.noNest': 'No nest yet',
  'hearthScene.hearthstone.warmth':
    'Light you bring home, keepers, buildings and gear all warm the hearth.',
  'hearthScene.hearthstone.slotFull': 'Set one down first',
  'hearthScene.hearthstone.none': 'No keeper lends you a blessing yet.',
  'hearthScene.hearthstone.slotEmpty': 'Empty. Choose a blessing from those waiting below.',
  'hearthScene.hearthstone.restHint':
    'If you rest until morning: the keepers eat, sleep and wake, and your flame is full again.',
  'hearthScene.store.berries': 'A berry mends a little flame on the road.',
  'hearthScene.store.tonics': 'A tonic mends more, and your strikes land harder.',
  'hearthScene.store.of': 'of {cap}',
  'hearthScene.store.empty': 'The store is empty. Pick berries around the hearth.',
  'hearthScene.store.supper': 'Supper at dusk: {n} berries. They stay in the store.',
  'hearthScene.store.supperOne': 'Supper at dusk: 1 berry. It stays in the store.',
  'hearthScene.gear.title': 'Gear from the hearth',
  'hearthScene.gear.maker': '{keeper} makes it at the {building}',
  'hearthScene.gear.wait': '{keeper} is not home yet',
  'hearthScene.gear.fibre':
    'Fibre is cut from reeds. Two reed patches grow at the edge of the meadow. Keepers cut it too.',
  'hearthScene.morning.title': 'Morning',
  'hearthScene.morning.day': 'Day {day} begins.',
} as const;

export type HearthSceneLineId = keyof typeof HEARTH_SCENE;

/** The action whose glyph stands for `{key}` in each prompt. */
export const HEARTH_SCENE_KEYS = {
  'hearthScene.prompt.gather': 'interact',
  'hearthScene.prompt.look': 'interact',
  'hearthScene.prompt.putAway': 'pause',
  'hearthScene.prompt.practice': 'strike',
  'hearthScene.prompt.signTurnBack': 'interact',
  'hearthScene.place.coldConfirm': 'confirm',
  'hearthScene.place.coldAsk': 'confirm',
  'hearthScene.move.lift': 'confirm',
  'hearthScene.move.stop': 'pause',
  'hearthScene.move.back': 'pause',
  'hearthScene.move.set': 'confirm',
} as const satisfies Partial<
  Record<HearthSceneLineId, 'interact' | 'pause' | 'confirm' | 'strike'>
>;

/** Registry pickup (content/lines/index.ts globs for `LINES`). */
export const LINES: Record<string, string> = HEARTH_SCENE;
