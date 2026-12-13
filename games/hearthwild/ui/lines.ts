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
  'shell.settings.story': 'Story',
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
    'Your lantern is your life. Blight dims it; the hearth and a good supper fill it again. If it goes out you wake at home, and what you had cleared stays cleared.',
  'shell.how.controls': 'Controls',
  'shell.how.colAction': 'To do this',
  'shell.how.colKeys': 'Keyboard and mouse',
  'shell.how.colPad': 'Gamepad',
  'shell.how.move': 'Move',
  'shell.how.move.keys': 'W A S D or arrows',
  'shell.how.move.pad': 'Left stick or d-pad',
  'shell.how.strike': 'Lantern strike',
  'shell.how.strike.keys': 'J or left mouse',
  'shell.how.sidestep': 'Sidestep',
  'shell.how.blessings': 'Blessings',
  'shell.how.blessings.keys': '1 2 3 4',
  'shell.how.blessings.pad': 'LB RB LT RT',
  'shell.how.interact': 'Interact (hold to work)',
  'shell.how.eat': 'Eat',
  'shell.how.ledger': 'Ledger',
  'shell.how.build': 'Build',
  'shell.how.build.pad': 'Shown on screen',
  'shell.how.pause': 'Pause or back',

  'shell.story.turn': 'Turn the page',
  'shell.story.last': 'Close the chapter',
  'shell.story.skip': 'Skip',
  'shell.story.page': 'Page {n} of {total}',

  'shell.toast.noStorage':
    'This browser is not letting the game save. Your story will last until you close the tab.',
  'shell.toast.recovered': 'The save could not be read, so the story starts fresh.',

  'shell.stub.note': 'A blank page for now: this part of the story is still being written.',
  'shell.stub.hearth': 'The hearth',
  'shell.stub.hearth.tutorial': 'First night at the hearth',
  'shell.stub.hearth.woke': 'You wake by the fire. What you cleared stays cleared.',
  'shell.stub.hearth.finishTutorial': 'Finish the first night',
  'shell.stub.hearth.openMap': 'Open the map',
  'shell.stub.hearth.turnBack': 'Turn back the page',
  'shell.stub.map': 'The map',
  'shell.stub.map.locked': 'Not yet',
  'shell.stub.map.freed': 'Freed',
  'shell.stub.map.back': 'Back to the hearth',
  'shell.stub.expedition': '{place}, stage {stage} of 3',
  'shell.stub.expedition.clear': 'Clear this stage',
  'shell.stub.expedition.fall': 'Fall',
  'shell.stub.befriend': 'A keeper watches from the dark: {keeper}',
  'shell.stub.befriend.finish': 'Earn its trust',
  'shell.stub.homecoming': '{keeper} came home',
  'shell.stub.homecoming.body': '{place} is free. There is one more pair of hands at the hearth.',
  'shell.stub.homecoming.close': 'Good',
  'shell.stub.ending': 'The Ringworks is quiet',
  'shell.stub.ending.mend': 'Mend the ring',
  'shell.stub.ending.keep': 'Keep the light',

  'shell.place.highDraught': 'The High Draught',
  'shell.place.greenwake': 'Greenwake',
  'shell.place.lowFens': 'The Low Fens',
  'shell.place.shalefall': 'Shalefall',
  'shell.place.cinderSteps': 'The Cinder Steps',
  'shell.place.stormfield': 'Stormfield',
  'shell.place.ringworks': 'The Ringworks',

  'shell.keeper.twigjack': 'Twigjack',
  'shell.keeper.tumblemoss': 'Tumblemoss',
  'shell.keeper.pailican': 'Pailican',
  'shell.keeper.grubble': 'Grubble',
  'shell.keeper.kilnback': 'Kilnback',
  'shell.keeper.glimmoth': 'Glimmoth',

  'shell.placeholder.prologue.1.title': 'The lamps go out',
  'shell.placeholder.prologue.1.a':
    'Once the whole valley was lit from one ring of lamps, and nobody was ever lost.',
  'shell.placeholder.prologue.1.b':
    'Then the ring cracked, and the blight came down with the dark.',
  'shell.placeholder.prologue.2.title': 'One lantern left',
  'shell.placeholder.prologue.2.a':
    'You carry the last lit lantern to an old hearth at the edge of the wild.',
  'shell.placeholder.prologue.2.b': 'Light the fire. Someone will see it.',
  'shell.placeholder.mend.1.title': 'Mended',
  'shell.placeholder.mend.1.a': 'The ring holds. Lamp by lamp, the valley remembers its own roads.',
  'shell.placeholder.keep.1.title': 'Kept',
  'shell.placeholder.keep.1.a':
    'The light stays at your hearth, small and certain, and the dark keeps its distance.',
  'shell.placeholder.chapter.1.title': 'An unwritten chapter',
  'shell.placeholder.chapter.1.a': 'These pages are still blank.',
} as const;

export type ShellLineId = keyof typeof SHELL_LINES;
