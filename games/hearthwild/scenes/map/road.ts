/**
 * Where the stops sit on the map plate, in the plate's 640×360 units: the hearth, the six
 * regions in road order, the Ringworks. The art module paints its road through the same points
 * (`MAP_POINTS`); they are repeated here so the map does not pull the art module into the first
 * chunk (it is loaded on its own, and the map must work without it). `road.test.ts` keeps the
 * two in step.
 */
export const ROAD_POINTS: readonly (readonly [number, number])[] = [
  [64, 304],
  [150, 236],
  [246, 292],
  [336, 214],
  [430, 276],
  [508, 182],
  [566, 112],
  [606, 62],
];
