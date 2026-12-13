/**
 * The finale's own music cue (ending-r8): the home tune's answer, played once, broad and
 * whole, as the light rolls out over the valley. One bar of rising steps (the light going
 * out), then the four bars in which the tune "rises a little further, comes home", doubled an
 * octave up on the bell, ending on a rolled chord of home.
 *
 * Pure: `endingCue()` is the list of notes, the same every time. `playEndingCue` hands them to
 * the mixer on the music bus; the scene fades the mood out first and starts `endingWarm`
 * (same tempo, same key) when the cue has sung its last bar.
 */
import { INSTRUMENTS, type InstrumentId, type NoteName, noteName } from './bank';
import {
  BEATS_PER_BAR,
  barSeconds,
  beatSeconds,
  degreeToMidi,
  HOME_ROOT,
  nearestBase,
  rateFor,
  THEME,
  THEME_BASS,
} from './theory';

/** The warm ending's tempo, so the mood that follows keeps the cue's step. */
export const ENDING_CUE_BPM = 66;
/** Bars: one of rising steps, four of the tune's answer. */
export const ENDING_CUE_BARS = 5;
/** When the cue's last bar ends and the warm ending's music may begin, in seconds. */
export const ENDING_CUE_SECONDS = ENDING_CUE_BARS * barSeconds(ENDING_CUE_BPM);

export interface CueNote {
  sound: NoteName;
  /** Seconds from the start of the cue. */
  at: number;
  rate: number;
  gain: number;
  pan: number;
  /** MIDI pitch (for tests and tools). */
  midi: number;
  /** The tune itself, as opposed to what is laid under and over it. */
  lead: boolean;
}

/** Degrees of the five-note scale in one octave. */
const OCTAVE = 5;
/** The first bar of the tune's answer. */
const ANSWER = 4;

function note(
  inst: InstrumentId,
  degree: number,
  beat: number,
  gain: number,
  pan: number,
  lead = false,
): CueNote {
  const midi = degreeToMidi(HOME_ROOT, 'major', degree);
  const { base, semis } = nearestBase(midi, INSTRUMENTS[inst]);
  return {
    sound: noteName(inst, base),
    at: beat * beatSeconds(ENDING_CUE_BPM),
    rate: rateFor(semis),
    gain,
    pan,
    midi,
    lead,
  };
}

/** Every note of the cue, in time order. */
export function endingCue(): CueNote[] {
  const out: CueNote[] = [];
  // Bar 0: home, low, and six steps up from it: the light going out from the hearthstone.
  out.push(note('bell', -OCTAVE, 0, 0.44, 0));
  for (let i = 0; i <= OCTAVE; i++) {
    out.push(note('pluck', i, i * 0.5, 0.3 + i * 0.04, -0.4 + i * 0.16));
  }
  // Bars 1 to 4: the tune's answer, sung by the pluck with the bell an octave above it.
  for (const n of THEME) {
    if (n.bar < ANSWER) continue;
    const beat = (n.bar - ANSWER + 1) * BEATS_PER_BAR + n.beat;
    out.push(note('pluck', n.degree, beat, 0.62, -0.08, true));
    out.push(note('bell', n.degree + OCTAVE, beat, 0.24, 0.22));
  }
  for (let bar = ANSWER; bar < ANSWER + 4; bar++) {
    const beat = (bar - ANSWER + 1) * BEATS_PER_BAR;
    out.push(note('bell', THEME_BASS[bar]! - OCTAVE, beat, 0.4, 0));
  }
  // The last bar: home, rolled upward and left to ring.
  const last = (ENDING_CUE_BARS - 1) * BEATS_PER_BAR;
  const chord = [0, 2, 3, OCTAVE, OCTAVE + 2] as const;
  for (let i = 0; i < chord.length; i++) {
    out.push(note('bell', chord[i]!, last + 0.14 * (i + 1), 0.26, -0.3 + i * 0.15));
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The part of the mixer the cue needs. */
export interface CuePlayer {
  has(name: string): boolean;
  play(
    sound: string,
    opts: { bus: 'music'; delay: number; rate: number; gain: number; pan: number },
  ): { stop(fade?: number): void };
}

/**
 * Hand the cue to the mixer, `delay` seconds from now. Returns a function that stops whatever
 * of it is still sounding. Does nothing (and returns a no-op) while the notes are not defined.
 */
export function playEndingCue(player: CuePlayer, delay = 0): (fade?: number) => void {
  const voices: { stop(fade?: number): void }[] = [];
  for (const n of endingCue()) {
    if (!player.has(n.sound)) continue;
    voices.push(
      player.play(n.sound, {
        bus: 'music',
        delay: delay + n.at,
        rate: n.rate,
        gain: n.gain,
        pan: n.pan,
      }),
    );
  }
  return (fade = 0.4) => {
    for (const v of voices) v.stop(fade);
    voices.length = 0;
  };
}
