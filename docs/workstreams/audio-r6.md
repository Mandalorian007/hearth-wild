# audio-r6

Lane: `games/hearthwild/audio/**`. Branch `ws/audio-r6`.

Nobody has heard any of this on speakers. Everything below is measured from the sounds as the
game builds them, offline. Numbers say how loud and how bright a sound is; they do not say
whether it is pleasant. That still needs ears.

## What changed

### 1. Every sound and mood rendered and measured

- New `audio/analyse.ts`: loudness as an ear judges it (ITU-R BS.1770 K-weighting, loudest
  eighth of a second for a one-shot, 0.4 s for music), the A curve (IEC 61672) as a stand-in for
  a small speaker, spectral centroid and the share of energy at 2-6 kHz ("presence", where
  harshness lives) and over 6 kHz ("air"), and a meter for what a loop does at its wrap.
  Tests and the report import it; the game does not.
- New `audio/levels.ts`: every sound effect is put in a weight class with a loudness target.
  New `audio/levels-print.ts` prints the table: `pnpm exec tsx games/hearthwild/audio/levels-print.ts`.
- Finding: the bank was levelled by peak, and peak is not loudness. Sounds of one weight were
  up to 3.6 dB apart, and some small things were louder than big ones. Fixed:

| sound | was (loud) | now | why |
| --- | --- | --- | --- |
| `fall` | -11.5 | -13.5 | was the loudest sound in the game; now level with the other events |
| `supper` | -13.8 | -16.2 | a daily cue was as loud as the fanfares; now with `lampsOn` |
| `lampsOn` | -15.1 | -15.7 | kept beside `supper` |
| `wardenFreed` | -15.2 | -14.8 | the biggest moment was under `supper` |
| `rankUp` | -15.3 | -14.4 | same |
| `eat` | -22.6 | -19.3 | a heal in a fight was as quiet as a button |
| `flameLow` | -17.2 | -18.0 | a worry, under `startle` and every blow |
| `curious` | -20.2 | -22.7 | was 0.9 dB louder than `trustUp` though it peaked lower |
| `pageTurn` | -20.5 | -21.4 | brightest sound in the bank and the loudest button |
| `chainSpark` | -18.1 | -16.7 | the six blessings spread 3.6 dB; now 1.5 dB |
| `rootSnare` | -18.8 | -16.2 | same; the snap is rounded off (soft saturation) so it carries at the same peak |
| `hurt` | A -27.3 | A -23.2 | nearly all under 200 Hz: a small speaker gave almost none of it. More of the falling third and a mid knock; centroid 160 to 396 Hz |
| `stoneSkin` | A -29.4 | A -25.9 | same: two upper partials and a lower, longer grit |

- Nothing clips. The highest single peak is -6.7 dBFS (`stoneSkin`). Music
  peaks under -10 dBFS before the mixer. A fight going off at once (loudest mood at its peak,
  three highest sounds, a button, wind and hum starting on the same instant, through the
  mixer's starting gains) stays under the engine limiter's -1 dB; that is a test.
  If every one of them peaked on the same sample the bare sum of peaks would pass full scale;
  the limiter is there for that.
- Warm and cold: each cold thing is brighter and has more presence than the warm thing it
  stands against (`bedCold`/`bedWarm`, `blightWind`/`hearthCrackle`, `telegraph`/`flameLow`,
  `broken`/`lightReturned`, `trustDown`/`supper`); every road mood is minor, glass-led, over
  the cold bed and out of tune; every home mood is major and has none of those. Tested.

### 2. `curious`, `deny` (the "no"), `supper` (also the late supper)

- `curious`: centroid 1347 Hz, presence -21.5 dB, air -61 dB: a round mid chirp with nothing
  where harshness lives. Level was the fault (above). As played it is now 0.7 dB under a
  full `trustUp` and 8.7 dB over the meadow's music.
- `deny`: centroid 230 Hz, presence -44.8 dB: low and round, not a buzzer. Left as it is. It
  reads 2.3 dB over `confirm` on a K meter and 4.6 dB under it on the A curve, so on a
  laptop it is the quietest button.
- `supper`: centroid 532 Hz, presence -20.2 dB: warm, not sharp. Level lowered (above).
- "Sit under the music", taken literally, is not how this mix works and I did not make it so:
  music is mixed 10-20 dB under the effects on purpose (existing tests hold it there), so
  every cue is over the music. What I held instead: these three are in the two quietest
  classes that carry meaning, are not bright, and are a bounded amount over the music as played
  (`curious` 3-10 dB over the meadow, `supper` 6-16 dB over the hearth). See "Proposed decisions".

### 3. Music

- Six new moods, one for each region, named by region id: `highDraught` (E, 58 bpm, tune an
  octave up, almost nothing under it), `greenwake` (C, 64, plucked roots and a wood knock),
  `lowFens` (E flat, 46, each note answered by a bell drip), `shalefall` (G, lowest, 50, a
  heavy step and a bell on every bar), `cinderSteps` (F, 76, restless plucks, knocks off the
  beat), `stormfield` (A, 88, high tune, glass under it, most out of tune). All are the
  blight's family (minor, glass lead, cold bed) so they still read as harm.
- `MoodDef.key` (semitones from D) moves the tune, the bass, the arpeggio and the bed together;
  the bed is played at the rate for the key (`music.ts`, mirrored in `mixdown.ts`).
- `regionMood(destination)` and `REGION_MOODS` are exported from `audio/index.ts`. The
  Ringworks plays the plain `blight`.
- The octave lift of a wander phrase is now skipped where the tune would not fit the lead's
  range (only `cinderSteps` is affected; the nine old moods play exactly as before).
- Tests: every pair of regions, and every region against the hearth by day and by night,
  differs in the notes it sounds, in tempo by more than 5 %, and in who plays what; every pair
  of regions also differs in the mixed sound (brightness or note rate); every region is within
  1.5 dB of the others and of `blight`, and under `warden`.
- Seams: all six loops wrap with no click (wrap no sharper than the loop's own sound, level
  step under 3 dB; largest is `hearthCrackle` +1.9 dB), and the beds wrap clean at every
  key's playback rate. The meter itself is tested on a clean loop, a cut loop and a fading loop.
- Level bounds: every mood between -30 and -23.5 LUFS whole, no moment more than 6.5 dB over
  its own average, and as played at least 6 dB under a `hit`.

## Level table (after)

peak: dBFS as built. loud: loudest 1/8 s, K-weighted, LUFS scale. loudA: same, A curve.
centr: spectral centroid, Hz. pres/air: share of energy at 2-6 kHz / over 6 kHz, dB.
Mixer after this: sfx -1.8 dB, ui -3.9 dB, music -6.2 dB, then master -3.9 dB.

```
sound           class   bus       sec   peak    rms   loud  loudA   centr   pres    air
strike1         action  sfx      0.23   -9.4  -24.3  -19.0  -21.9    774  -12.7  -24.9
strike2         action  sfx      0.23   -8.9  -24.6  -19.1  -21.8    869  -10.7  -23.3
strike3         impact  sfx      0.33   -7.5  -20.9  -15.0  -22.2    360  -15.1  -27.8
sidestep        action  sfx      0.18  -11.7  -25.1  -18.9  -20.5   2129   -4.1  -15.8
hurt            impact  sfx      0.51   -7.1  -23.5  -15.7  -23.2    396  -14.3  -36.3
fall            event   sfx      3.85   -9.9  -23.1  -13.5  -23.4    167  -29.8  -54.1
eat             action  sfx      0.37   -7.1  -24.7  -19.3  -24.4    729  -10.0  -23.7
tonic           cue     sfx      1.77   -9.4  -23.9  -15.4  -16.9    722  -17.4  -33.8
flameLow        action  sfx      2.06  -14.0  -24.2  -18.0  -29.5    154  -43.0  -93.0
berryTimed      cue     sfx      1.17  -10.5  -25.9  -16.1  -16.7   1128  -15.9  -26.7
hit             impact  sfx      0.30   -8.0  -23.0  -16.9  -23.4    486  -16.7  -31.0
broken          event   sfx      1.37   -7.5  -24.9  -13.4  -15.4   1438  -10.1  -17.6
lightReturned   cue     sfx      1.83   -9.4  -24.7  -15.8  -17.1    854  -16.6  -30.1
telegraph       impact  sfx      0.90   -9.9  -23.2  -15.5  -17.3    914   -9.3  -37.5
telegraphLand   impact  sfx      0.45   -7.1  -21.8  -15.0  -22.4    220  -19.6  -65.2
stageClear      event   sfx      2.97   -8.9  -23.8  -13.2  -15.5    679  -14.7  -36.7
wardenFreed     event   sfx      4.82   -7.1  -20.8  -14.8  -19.6    261  -23.8  -36.9
buildKnock      action  sfx      0.51  -10.5  -27.2  -18.9  -24.9    313  -52.0  -59.0
buildDone       event   sfx      2.28   -8.9  -23.2  -14.3  -16.7    620  -18.1  -34.9
gather          soft    sfx      0.38  -11.7  -29.9  -21.2  -23.0   1630   -5.8  -17.2
gatherDone      action  sfx      0.40  -10.5  -26.1  -18.8  -23.0    562  -20.1  -32.8
haulDrop        action  sfx      0.26  -10.5  -23.4  -18.5  -29.6    170  -43.1  -52.1
supper          cue     sfx      2.58  -11.7  -24.6  -16.2  -19.0    532  -20.2  -44.9
lampsOn         cue     sfx      2.32  -10.5  -25.0  -15.7  -16.9    806  -16.3  -28.2
rankUp          event   sfx      3.53   -7.1  -21.7  -14.4  -18.4    362  -21.7  -48.6
curious         soft    sfx      0.59  -16.5  -31.4  -22.7  -23.2   1347  -21.5  -61.3
trustUp         soft    sfx      0.81  -11.7  -32.0  -21.1  -22.5   1339   -7.5  -28.3
trustDown       soft    sfx      0.68  -11.7  -30.4  -20.4  -21.7   1473   -7.1  -37.3
startle         action  sfx      0.41   -8.4  -25.1  -17.7  -21.8    542  -13.8  -27.0
befriended      event   sfx      5.12   -8.0  -24.9  -14.2  -17.8    461  -19.5  -32.8
galeStep        impact  sfx      0.55   -8.0  -24.0  -15.4  -17.5   2549   -3.7  -11.8
rootSnare       impact  sfx      0.57   -7.5  -25.3  -16.2  -18.3    910  -16.8  -18.3
tideWall        impact  sfx      1.00   -8.0  -21.6  -16.7  -23.7    224  -23.5  -47.0
stoneSkin       impact  sfx      0.42   -6.7  -21.3  -16.5  -25.9    162  -32.2  -39.1
kilnBreath      impact  sfx      1.00   -7.1  -20.3  -15.2  -21.0    386  -17.6  -21.7
chainSpark      impact  sfx      0.42   -8.0  -24.1  -16.7  -19.1   3986   -1.9   -8.7
pageTurn        soft    ui       0.30  -14.9  -30.0  -21.4  -24.6   5488   -2.5   -4.7
chip            tick    ui       0.10  -14.9  -29.1  -27.2  -27.7    921  -21.6  -42.7
confirm         soft    ui       0.52  -12.4  -32.2  -22.3  -23.6   1631   -5.1  -22.0
deny            soft    ui       0.28  -12.4  -25.0  -20.0  -28.2    230  -44.8  -50.9
move            tick    ui       0.07  -18.4  -33.1  -33.0  -34.1    698  -33.1  -41.7
hearthCrackle   loop    sfx      9.00  -13.2  -27.3  -25.1  -34.7    196  -24.2  -24.9  wrap: click -61.7 dB, step 1.9 dB
blightWind      loop    sfx     12.00  -14.0  -28.8  -23.7  -26.9    696  -12.4  -24.1  wrap: click -6.7 dB, step 0.8 dB
trustHum        loop    sfx      4.00  -14.0  -21.6  -18.9  -33.6    127  -56.2  -69.0  wrap: click -1.2 dB, step -0.2 dB
bedWarm         loop    music   16.00  -13.2  -22.8  -20.7  -36.7     98  -45.7  -63.0  wrap: click -3.9 dB, step 0.2 dB
bedCold         loop    music   16.00  -13.2  -25.7  -21.9  -36.4    122  -23.5  -41.2  wrap: click -4.6 dB, step -0.1 dB
bedAir          loop    music   16.00  -15.1  -26.7  -23.2  -31.6    270  -19.4  -38.3  wrap: click -4.2 dB, step 0.1 dB

mood            key  bpm    sec   peak    rms   loud  whole  loudA   centr   pres    air
title             0   60   96.0  -13.7  -27.0  -21.6  -25.4  -26.0    239  -25.3  -54.0
hearthDay         0   72   80.0  -12.6  -29.1  -23.7  -27.6  -27.2    303  -17.8  -39.5
hearthNight       0   54  106.7  -14.7  -29.1  -23.2  -27.8  -32.6    148  -33.5  -58.4
blight            0   50  115.2  -14.4  -28.9  -23.8  -27.8  -27.9    194  -22.5  -42.1
warden            0   92   62.6  -11.2  -26.0  -21.1  -24.6  -26.5    234  -22.3  -40.9
meadow            0   58   99.3  -16.7  -31.0  -27.0  -28.9  -33.2    298  -17.8  -37.3
finale            0   84   68.6  -10.4  -26.6  -21.1  -25.1  -26.9    228  -21.3  -43.2
endingWarm        0   66   87.3  -10.9  -26.5  -21.5  -25.1  -27.0    250  -20.8  -39.6
endingCold        0   44  130.9  -14.3  -29.5  -24.7  -28.4  -29.0    176  -22.4  -41.9
highDraught       2   58   99.3  -14.3  -29.3  -23.9  -27.6  -26.3    379  -16.0  -33.7
greenwake        -2   64   90.0  -12.6  -28.7  -23.7  -27.6  -28.5    191  -23.3  -45.6
lowFens           1   46  125.2  -12.4  -28.5  -22.6  -27.1  -27.4    235  -21.2  -39.6
shalefall        -7   50  115.2  -11.6  -27.9  -22.9  -27.7  -31.0    119  -30.3  -54.2
cinderSteps       3   76   75.8  -12.4  -28.2  -22.8  -26.4  -26.9    308  -18.8  -40.0
stormfield       -5   88   65.5  -13.0  -27.9  -22.7  -27.0  -27.0    274  -17.8  -47.0
```

Class targets (loud): event -14, cue -15.5, impact -16, action -18.5 (each within 1.25 dB),
soft -21.25 (within 1.5), tick -30 (within 4).

Music notes (`note.*`, 31 of them) all peak at -13.2 dBFS; `levels-print.ts` lists them.

## Verified and assumed

Verified by measurement and held by tests:
- no sound over 0.5 peak, no mood over -9 dBFS, a real pile-up under the limiter;
- loudness of every effect inside its class; the classes in order;
- brightness numbers for `curious`, `deny`, `supper`; cold against warm pairs;
- loops and transposed beds wrap without a click;
- region moods differ from each other and from the hearth in key, tempo and voices;
- the A curve matches the IEC table within 1 dB from 50 Hz to 8 kHz; a full-scale 997 Hz tone
  reads -0.69 LUFS.

Assumed, not verified:
- That any of it sounds good. No one has listened. The loudness model is a meter, not an ear;
  short sounds are judged by their loudest eighth of a second, which is common practice and
  not a standard.
- The mixer's starting gains (master 0.8, music 0.7, sfx 0.9, ui 0.8, squared) and the -1 dB
  limiter are copied into `levels.ts` from the engine as read; nothing checks them against the
  engine at run time, and a player's sliders change them.
- The A curve as "a small speaker" is a rough stand-in. Real laptop speakers fall away below
  200-300 Hz faster than that: `flameLow` (154 Hz), `haulDrop` (170), `deny` (230), `stoneSkin`
  (162) and `fall` (167) are the ones most at risk of going missing there.
- The region moods have only been measured through `mixdown.ts`, which mirrors the director;
  they have not been played through the engine in a browser in this lane. The bed at a rate
  other than 1 relies on the engine's loop `rate` option (typechecked, not heard).
- The chosen keys, tempos and voices are a design guess at what each region should feel like.
- No screenshots: this lane changed nothing visible. No e2e spec: the brief names none, and
  `pnpm test:e2e` was not run.

## Not done

- The region moods are not wired into the game: the expedition scene is outside this lane
  (see Requests). Until then the road still plays `blight` everywhere.
- `hurt` and `fall` are voiced warm on purpose (they are the lantern's own voice) and stay so.
- `galeStep`, `chainSpark`, `sidestep`, `gather`, `pageTurn`, `confirm`, `trustUp` and
  `trustDown` have most of their energy at 2-6 kHz. None is in the top class and all are at
  least 1.5 dB under the fanfares on the A curve (tested), but they are the first to check by ear.

## Proposed decisions

1. Contract C8: the mood list grows from nine to fifteen (the six region ids). `Mood` is a
   wider union; anything keyed by every mood must cover the new ones.
2. Sounds are levelled by measured loudness in weight classes (`audio/levels.ts`), not by peak.
   A new sound must be given a class, or the typecheck and the test fail.
3. "Under the music" for a cue means: in a quiet class, not bright, and a bounded amount over
   the music as played. Music stays 10-20 dB under effects.

## Requests

- **road-r6 / PM** (`scenes/expedition/index.ts`, the `ctx.music(...)` calls that play
  `'blight'`): play `regionMood(destination)` from `@game/audio` for a glade. Warden grounds
  keep `warden`, the last ground `finale`.
- **befriend lane** (`scenes/befriend/index.ts`, `ctx.sfx('deny', { gain: 0.15 })`): at that
  gain `deny` comes out about 7 dB *under* the meadow music on a K meter, further under on a
  small speaker, and in the same low band as the meadow bed. It is very likely not heard.
  Gain 0.4 or more, or `trustDown` at a low gain, which sits in the middle of the ear's
  range. The `deny` calls at gain 0.3 there and in the expedition are marginal for the same reason.
- **whoever owns `scenes/_dev/audio-scene.ts`**: it lists every mood, now fifteen; the layout
  has not been looked at with the six new buttons.
- **PM**: someone should listen on laptop speakers and on headphones. What to check first is
  named under "Assumed" and "Not done".
