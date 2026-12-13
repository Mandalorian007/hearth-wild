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
  'shell.back': 'Back',

  'shell.newStory.confirmTitle': 'Begin a new story?',
  'shell.newStory.confirmBody':
    'The story so far will be gone: the hearth, the keepers, everything. Settings stay.',
  'shell.newStory.confirmYes': 'Begin again',
  'shell.newStory.confirmNo': 'Keep my story',

  'shell.pause.title': 'Paused',
  'shell.pause.resume': 'Resume',
  'shell.pause.retreat': 'Walk home to the hearth',
  'shell.pause.toTitle': 'Close the book',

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
    'Your lantern is your life. Blight dims it; the hearth and a good supper fill it again. If it goes out you wake at home, and the stages you cleared stay cleared.',
  'shell.how.hearth': 'At the hearth',
  'shell.how.hearthBody':
    'Set down plans, gather by hand and give each keeper its work. The note at the top of the screen says what to do next.',
  'shell.how.road': 'On the road',
  'shell.how.roadBody':
    'Strike Hollows with the lantern and sidestep out of their reach. The mouse aims a strike. Every keeper you bring home lends a blessing.',
  'shell.how.meadow': 'In a meadow',
  'shell.how.meadowBody':
    'Hold the use button to offer a berry. If the creature startles, let go and give it a breath.',
  'shell.how.controls': 'Controls',
  'shell.how.colAction': 'To do this',
  'shell.how.colKeys': 'Keys and mouse',
  'shell.how.colPad': 'Gamepad',
  'shell.how.move': 'Move',
  'shell.how.move.keys': 'W A S D or arrows',
  'shell.how.move.pad': 'Left stick or d-pad',
  'shell.how.interact': 'Use (hold to work)',
  'shell.how.strike': 'Lantern strike',
  'shell.how.strike.keys': 'or left mouse',
  'shell.how.sidestep': 'Sidestep',
  'shell.how.blessings': 'Blessings',
  'shell.how.eat': 'Eat on the road',
  'shell.how.build': 'Plans, at the hearth',
  'shell.how.build.pad': 'Keyboard only',
  'shell.how.ledger': 'Keeper ledger',
  'shell.how.pause': 'Pause',
  'shell.how.menus': 'In menus',
  'shell.how.menus.keys': 'Arrows, then Enter. Esc goes back.',
  'shell.how.menus.pad': 'D-pad, then A. B goes back.',

  'shell.story.turn': 'Turn the page',
  'shell.story.last': 'Close the chapter',
  'shell.story.skip': 'Skip',
  'shell.story.page': 'Page {n} of {total}',

  'shell.toast.noStorage':
    'This browser is not letting the game save. Your story will last until you close the tab.',
  'shell.toast.recovered': 'The save could not be read, so the story starts fresh.',
} as const;

export type ShellLineId = keyof typeof SHELL_LINES;
