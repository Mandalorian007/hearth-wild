/**
 * Gathering by hand is one gesture everywhere, in a glade and at the hearth: stand in reach,
 * hold Use, a gold ring fills on the thing, and when it is full the goods pop. Both scenes read
 * these numbers (through `rules/gather-hold.ts`), so the feel cannot drift apart. Data only.
 */
export const GATHER = {
  /** Seconds of holding for one pick. Keep holding and the next pick starts at once. */
  hold: 0.5,
  /**
   * Seconds a full ring takes to drain once the key is let go. Letting go never snaps the ring
   * to empty: a slip of the thumb loses a little, and a tap shows the ring start and fall back.
   */
  drain: 0.3,
  /** How near the thing the traveller must stand, in world px from its middle. */
  reach: 150,
} as const;
