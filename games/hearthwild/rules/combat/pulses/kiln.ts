/** The `kiln` pulse. Slice B (stone and fire) builds it here; until then it does nothing. */
import { NOT_BUILT, type PulseHooks } from './kinds';

export const kilnPulse: PulseHooks = NOT_BUILT;
