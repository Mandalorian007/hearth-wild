/**
 * The shell's own copy: title, menus, panels, prompts, stub scenes. Registered into the line
 * registry (`content/lines/index.ts`) under the `shell.` prefix. `{name}` marks a parameter.
 */

export const SHELL_LINES = {
  'shell.title': 'Hearthwild',
  'shell.tagline': 'Bring the light home.',
  'shell.newStory': 'New story',
  'shell.continue': 'Continue',
  'shell.howToPlay': 'How to play',
  'shell.settings': 'Settings',
  'shell.close': 'Close',
  // How to play, where no key or button does a thing in the place the player is in.
  'shell.notHere': 'Not in this place',
  // How to play, the touch column: the Use button shows what it will do, not the word "Use".
  'shell.touchUse': 'The gold button. It names what it does here: Gather, Light, Open.',
  'shell.back': 'Back',
  'shell.panel.more': 'More below',

  'shell.newStory.confirmTitle': 'Begin a new story?',
  'shell.newStory.confirmBody':
    'The story so far will be gone: the hearth, the keepers, everything. Settings stay.',
  'shell.newStory.confirmYes': 'Begin again',
  'shell.newStory.confirmNo': 'Keep my story',

  'shell.pause.title': 'Paused',
  'shell.pause.resume': 'Resume',
  'shell.pause.retreat': 'Walk home to the hearth',
  'shell.pause.toTitle': 'Close the book',
  // The walk-home question, asked by the pause panel itself (`Panels.walkHome`).
  'shell.pause.retreat.body': 'Walk home now? You keep what you carry.',
  'shell.pause.retreat.bodyMeadow': 'Walk home now? The keeper will wait here in the meadow.',
  // What walking home costs, said under the question whoever asks it.
  'shell.pause.retreat.cost': '{days} days pass at the hearth, and this stage starts again.',
  'shell.pause.retreat.costMeadow': '{days} days pass at the hearth. The Warden stays broken.',
  'shell.pause.retreat.supper':
    'The store may run short of supper. A hungry keeper lends a dimmer blessing.',
  'shell.pause.retreat.yes': 'Walk home',
  'shell.pause.retreat.no': 'Stay',

  'shell.settings.title': 'Settings',
  'shell.settings.sound': 'Sound',
  'shell.settings.volume.master': 'Everything',
  'shell.settings.volume.music': 'Music',
  'shell.settings.volume.sfx': 'Sounds',
  'shell.settings.volume.ui': 'Page and menu sounds',
  'shell.settings.comfort': 'Comfort',
  'shell.settings.textScale': 'Text size',
  'shell.settings.reducedMotion': 'Reduce motion',
  'shell.settings.screenShake': 'Screen shake',
  'shell.settings.effects': 'Effects',
  'shell.settings.effects.full': 'Full',
  'shell.settings.effects.light': 'Light (faster)',
  'shell.settings.reset': 'Reset story',
  'shell.settings.resetTitle': 'Reset the story?',
  'shell.settings.resetBody':
    'This erases the whole story: the hearth, the keepers and every freed region. Settings stay. It cannot be undone.',
  'shell.settings.resetYes': 'Erase the story',
  'shell.settings.resetNo': 'Keep my story',
  'shell.settings.resetDone': 'The story is a blank page again.',

  'shell.how.title': 'How to play',
  'shell.how.rule': 'The one rule',
  'shell.how.ruleBody':
    'Your lantern is your life. Blight dims it. A berry from your pack fills some of it again. If it goes out you wake at home, and the stages you finished stay cleared.',
  'shell.how.hearth': 'At the hearth',
  'shell.how.hearthBody':
    'Hold {use} to gather. Set down plans and give each keeper its work. The note at the top of the screen says what to do next. Every fighting button works here too: try them on the straw Hollow by the hearthstone. Nothing you try at home is spent.',
  'shell.how.road': 'On the road',
  'shell.how.roadBody':
    'Strike with {strike}: the lantern finds the nearest Hollow by itself. Slip out of reach with {sidestep}. Eat a berry with {eat} to heal. Hold {use} to gather.',
  'shell.how.meadow': 'In a meadow',
  'shell.how.meadowBody':
    'Watch the creature. Stand still while it looks away. When it is curious and you are in its ring, tap {use} to offer a berry. You cannot fail.',
  'shell.how.controls': 'Controls',
  'shell.how.colAction': 'To do this',
  'shell.how.colKeys': 'Keys and mouse',
  'shell.how.colPad': 'Gamepad',
  'shell.how.move': 'Move',
  'shell.how.move.keys': 'W A S D or arrows',
  'shell.how.move.pad': 'Left stick or d-pad',
  'shell.how.interact': 'Use what is at hand (hold to work)',
  'shell.how.strike': 'Lantern strike',
  'shell.how.strike.keys': 'or left mouse',
  'shell.how.sidestep': 'Sidestep',
  'shell.how.blessings': 'Blessings',
  'shell.how.eat': 'Eat a berry',
  'shell.how.build': 'Plans, at the hearth',
  'shell.how.build.pad': '(press the right stick)',
  'shell.how.ledger': 'Keeper ledger',
  'shell.how.pause': 'Open this book',
  'shell.how.menus': 'In menus',
  'shell.how.menus.keys': 'Arrows, then Enter. Esc goes back.',
  // `{confirm}` and `{cancel}` are the pad's own names for those buttons (A and B, Cross and Circle).
  'shell.how.menus.pad': 'D-pad or stick to move. {confirm} chooses, {cancel} goes back.',

  'shell.story.turn': 'Turn the page',
  'shell.story.last': 'Begin',
  'shell.story.skip': 'Skip',
  'shell.story.page': 'Page {n} of {total}',

  'shell.toast.noStorage':
    'This browser is not letting the game save. Your story will last until you close the tab.',
  'shell.toast.recovered': 'The save could not be read, so the story starts fresh.',
} as const;

export type ShellLineId = keyof typeof SHELL_LINES;
