// @vitest-environment happy-dom
import { AudioEngine } from '@thunderclap-engine/engine/audio';
import { createFakeAudioContext } from '@thunderclap-engine/engine/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { type GameAudio, MOODS, SFX_NAMES, type SfxName } from '../../audio';
import { type AudioSceneHandle, createAudioScene } from './audio-scene';

/** A stand-in for the game audio that only records what the room asks of it. */
function recorder() {
  const calls: string[] = [];
  const voice = { playing: false, stop() {}, setGain() {}, setRate() {} };
  const audio = {
    mood: null as string | null,
    ready: true,
    sfx(name: SfxName, opts?: { seconds?: number; delay?: number }) {
      calls.push(
        `sfx:${name}${opts?.seconds ? `:${opts.seconds}` : ''}${opts?.delay ? `+${opts.delay}` : ''}`,
      );
      return voice;
    },
    music(mood: string | null) {
      audio.mood = mood;
      calls.push(`music:${mood}`);
    },
    setMood(mood: string | null) {
      audio.music(mood);
    },
    ambience(name: string | null) {
      calls.push(`ambience:${name}`);
    },
    trustHum() {
      calls.push('hum:on');
      return {
        set: (t: number) => calls.push(`hum:set:${t}`),
        startle: () => calls.push('hum:startle'),
        stop: () => calls.push('hum:stop'),
      };
    },
    prepare: () => Promise.resolve(),
    dispose() {
      calls.push('dispose');
    },
  };
  return { calls, audio: audio as unknown as GameAudio };
}

function open(withAudio = true) {
  const fake = createFakeAudioContext();
  const engine = new AudioEngine({ createContext: () => fake.asAudioContext() });
  const ctx = { audio: engine };
  const rec = recorder();
  const scene = createAudioScene(ctx, withAudio ? { audio: rec.audio } : {});
  scene.enter?.(ctx);
  const root = document.querySelector<HTMLElement>('[data-scene="audio"]');
  const click = (label: string) => {
    const b = root?.querySelector<HTMLButtonElement>(`button[data-sound="${label}"]`);
    if (!b) throw new Error(`no button "${label}"`);
    b.click();
  };
  return { scene, ctx, engine, rec, root, click };
}

const handle = () => (window as unknown as { __hwAudio?: AudioSceneHandle }).__hwAudio;

let opened: ReturnType<typeof open>[] = [];
const room = (withAudio = true) => {
  const r = open(withAudio);
  opened.push(r);
  return r;
};
afterEach(() => {
  for (const r of opened) r.scene.exit?.();
  opened = [];
});

describe('the audio room (dev scene)', () => {
  it('has a button for every sfx name and every mood, and each plays its own sound', () => {
    const { rec, click, root } = room();
    expect(root).not.toBeNull();
    for (const name of SFX_NAMES) click(name);
    expect(rec.calls).toEqual(SFX_NAMES.map((n) => `sfx:${n}`));
    rec.calls.length = 0;
    for (const mood of MOODS) click(mood);
    click('silence');
    expect(rec.calls).toEqual([...MOODS.map((m) => `music:${m}`), 'music:null']);
  });

  it('labels every button differently', () => {
    const { root } = room();
    const labels = [...(root?.querySelectorAll<HTMLElement>('button[data-sound]') ?? [])].map(
      (b) => b.dataset.sound,
    );
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('plays the telegraph for the wind-up and lands the blow at its end', () => {
    const { rec, click } = room();
    click('telegraph, then land');
    expect(rec.calls).toEqual(['sfx:telegraph:0.9', 'sfx:telegraphLand+0.9']);
  });

  it('drives ambience and the trust hum', () => {
    const { rec, click } = room();
    click('hearthCrackle');
    click('blightWind');
    click('ambience off');
    click('hum startle'); // no hum yet: nothing happens
    click('hum on');
    click('hum startle');
    click('hum off');
    expect(rec.calls).toEqual([
      'ambience:hearthCrackle',
      'ambience:blightWind',
      'ambience:null',
      'hum:on',
      'hum:set:0',
      'hum:startle',
      'hum:stop',
    ]);
  });

  it('moves the engine mixer', () => {
    const { engine, root } = room();
    const sliders = [...(root?.querySelectorAll<HTMLInputElement>('input[type="range"]') ?? [])];
    const music = sliders.find((s) => s.parentElement?.textContent?.startsWith('music'));
    expect(music).toBeDefined();
    music!.value = '0.25';
    music!.dispatchEvent(new Event('input'));
    expect(engine.settings.music.volume).toBeCloseTo(0.25, 6);
  });

  it('exposes a handle in dev only, and leaves nothing behind when it closes', () => {
    const { scene, rec } = room();
    if (import.meta.env.DEV) {
      expect(handle()?.audio).toBe(rec.audio);
      expect(handle()?.peak()).toBe(0);
    } else {
      expect(handle()).toBeUndefined();
    }
    scene.update?.(1 / 60);
    scene.exit?.();
    expect(document.querySelector('[data-scene="audio"]')).toBeNull();
    expect(handle()).toBeUndefined();
    // Audio it was lent is quietened, not disposed.
    expect(rec.calls).toEqual(['music:null', 'ambience:null']);
  });

  it('makes its own game audio when it is not lent one', () => {
    const { engine, root } = room(false);
    expect(root).not.toBeNull();
    expect(engine.has('confirm')).toBe(true);
    if (import.meta.env.DEV) expect(handle()?.engine).toBe(engine);
  });
});
