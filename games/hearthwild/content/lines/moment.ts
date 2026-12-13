/**
 * Player-facing copy for the "you got something" moment (ui/moment.ts). The caller passes the
 * thing's name and what changed; these are the few words the moment adds itself.
 * Plain words, sentence case, short.
 */
export const LINES = {
  // ---- what kind of thing it is, said small above the name ----
  'moment.kind.gear': 'New gear',
  'moment.kind.blessing': 'New blessing',
  'moment.kind.keeper': 'A keeper came home',
  'moment.kind.building': 'Built',
  'moment.kind.hearth': 'The hearth grew',
  'moment.kind.warden': 'Warden freed',
  // ---- the one button ----
  'moment.take.gear': 'Take it',
  'moment.take.blessing': 'Take it',
  'moment.take.keeper': 'Welcome home',
  'moment.take.building': 'Carry on',
  'moment.take.hearth': 'Carry on',
  'moment.take.warden': 'Carry on',
  // ---- a number that changed: "Strike hits for 14, was 10" ----
  'moment.was': ', was {from}',
} as const;
