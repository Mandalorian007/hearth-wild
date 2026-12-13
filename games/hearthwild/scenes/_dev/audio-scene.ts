/**
 * The audio room (`?scene=audio`, DEV only): a button for every sound and every mood, the
 * ambience loops, the trust hum, a telegraph of any length, the mixer's volumes, and a
 * master peak meter. The shell routes it; this file only exports the scene factory.
 *
 * It is a plain DOM page laid over the canvas, so it needs nothing from art or the UI kit.
 * In DEV it also sets `window.__hwAudio` (the game audio, the engine mixer, the peak seen)
 * for scripted checks.
 */
import type { AudioEngine } from '@thunderclap-engine/engine/audio';
import type { Scene } from '@thunderclap-engine/engine/core';
import type { Frame } from '@thunderclap-engine/engine/render';
import {
  type AmbienceName,
  type AudioHost,
  createGameAudio,
  GAME_SFX,
  type GameAudio,
  MOODS,
  type SfxName,
  type TrustHum,
  UI_SFX,
} from '../../audio';
import { BLESSINGS } from '../../rules/types';

export interface AudioSceneOptions {
  /** Use the game's own audio instead of making one for the room. */
  audio?: GameAudio;
}

/** What `window.__hwAudio` holds while the room is open (DEV only). */
export interface AudioSceneHandle {
  audio: GameAudio;
  engine: AudioEngine;
  /** Highest master sample seen since the last reset, linear. */
  peak(): number;
  resetPeak(): void;
}

const PAGE = [
  'position:fixed',
  'inset:0',
  'z-index:1000',
  'overflow:auto',
  'box-sizing:border-box',
  'padding:24px 28px 48px',
  'background:#f3e7cf',
  'color:#3a2e24',
  'font:16px/1.4 Georgia,serif',
  'user-select:none',
].join(';');
const BUTTON = [
  'font:15px Georgia,serif',
  'padding:8px 12px',
  'min-height:40px',
  'border:1px solid #8a6f4d',
  'border-radius:6px',
  'background:#fbf3e0',
  'color:#3a2e24',
  'cursor:pointer',
].join(';');

const db = (g: number): string => (g > 0 ? (20 * Math.log10(g)).toFixed(1) : '-inf');

export function createAudioScene<C extends AudioHost>(
  ctx: C,
  opts: AudioSceneOptions = {},
): Scene<C, Frame> {
  const engine = ctx.audio;
  let audio: GameAudio | null = null;
  let page: HTMLElement | null = null;
  let hum: TrustHum | null = null;
  let analyser: AnalyserNode | null = null;
  let peakSeen = 0;
  let stopState: (() => void) | null = null;
  let statusText: HTMLElement | null = null;
  let meterText: HTMLElement | null = null;
  const scope = new Float32Array(2048);
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    style: string,
    text = '',
  ): HTMLElementTagNameMap[K] => {
    const node = document.createElement(tag);
    node.style.cssText = style;
    if (text) node.textContent = text;
    return node;
  };
  const button = (label: string, fn: () => void): HTMLButtonElement => {
    const b = el('button', BUTTON, label);
    b.type = 'button';
    b.dataset.sound = label;
    b.addEventListener('click', fn);
    return b;
  };
  const section = (title: string, note: string, ...children: Node[]): HTMLElement => {
    const s = el('section', 'margin:0 0 22px');
    s.append(el('h2', 'font:600 20px Georgia,serif;margin:0 0 2px', title));
    if (note) s.append(el('p', 'margin:0 0 8px;opacity:.75;font-size:14px', note));
    const row = el('div', 'display:flex;flex-wrap:wrap;gap:8px;align-items:center');
    row.append(...children);
    s.append(row);
    return s;
  };
  const range = (
    label: string,
    value: number,
    fn: (v: number) => void,
    min = 0,
    max = 1,
  ): HTMLElement => {
    const wrap = el('label', 'display:flex;gap:8px;align-items:center;min-height:40px');
    const input = el('input', 'width:160px');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = '0.01';
    input.value = String(value);
    const read = el('span', 'min-width:3em', value.toFixed(2));
    input.addEventListener('input', () => {
      const v = Number(input.value);
      read.textContent = v.toFixed(2);
      fn(v);
    });
    wrap.append(el('span', '', label), input, read);
    return wrap;
  };
  const later = (ms: number, fn: () => void): void => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };

  const refreshStatus = (): void => {
    if (!statusText || !audio) return;
    const locked = engine.state === 'locked' ? ' (click anywhere to unlock)' : '';
    statusText.textContent = `audio: ${engine.state}${locked} · sounds ${audio.ready ? 'ready' : 'building'} · mood: ${audio.mood ?? 'none'}`;
  };

  const build = (a: GameAudio): HTMLElement => {
    const root = el('div', PAGE);
    root.dataset.scene = 'audio';
    root.append(el('h1', 'font:600 28px Georgia,serif;margin:0 0 4px', 'The audio room'));
    statusText = el('p', 'margin:0 0 2px');
    meterText = el('p', 'margin:0 0 18px;font-variant-numeric:tabular-nums', 'peak: waiting');
    root.append(statusText, meterText);

    const play = (name: SfxName) => button(name, () => a.sfx(name));
    root.append(
      section(
        'Game sounds',
        'Warm is home: plucks, knocks, low bells. Cold is harm: glass, breath, out of tune.',
        ...GAME_SFX.map(play),
      ),
      section('Blessings', 'One element voice each.', ...BLESSINGS.map(play)),
      section('Interface', 'On the ui bus.', ...UI_SFX.map(play)),
    );

    let windUp = 0.9;
    root.append(
      section(
        'Telegraph',
        'The cold tone rises for the wind-up, then the blow lands.',
        range('wind-up seconds', windUp, (v) => (windUp = v), 0.45, 1.8),
        button('telegraph, then land', () => {
          a.sfx('telegraph', { seconds: windUp });
          a.sfx('telegraphLand', { delay: windUp });
        }),
      ),
    );

    root.append(
      section(
        'Music',
        'One tune, nine ways. Moods cross-fade; each starts by stating the tune.',
        ...MOODS.map((mood) =>
          button(mood, () => {
            a.music(mood);
            refreshStatus();
          }),
        ),
        button('silence', () => {
          a.music(null);
          refreshStatus();
        }),
      ),
    );

    const ambience = (name: AmbienceName | null) =>
      button(name ?? 'ambience off', () => a.ambience(name));
    root.append(
      section(
        'Ambience',
        'One loop at a time.',
        ambience('hearthCrackle'),
        ambience('blightWind'),
        ambience(null),
      ),
    );

    let trust = 0;
    root.append(
      section(
        'Trust hum',
        'Rises with trust, drops on a startle.',
        button('hum on', () => {
          hum = a.trustHum();
          hum.set(trust);
        }),
        range('trust', trust, (v) => {
          trust = v;
          hum?.set(v);
        }),
        button('hum startle', () => {
          hum?.startle();
          later(700, () => hum?.set(trust));
        }),
        button('trust up', () => a.sfx('trustUp')),
        button('trust down', () => a.sfx('trustDown')),
        button('hum off', () => {
          hum?.stop();
          hum = null;
        }),
      ),
    );

    root.append(
      section(
        'Mixer',
        'The engine buses the settings panel drives.',
        ...(['master', 'music', 'sfx', 'ui'] as const).map((bus) =>
          range(bus, engine.settings[bus].volume, (v) => engine.setVolume(bus, v)),
        ),
        button('reset peak', () => {
          peakSeen = 0;
        }),
        button('play every sound in turn', () => {
          const names: SfxName[] = [...GAME_SFX, ...BLESSINGS, ...UI_SFX];
          names.forEach((name, i) => {
            later(i * 900, () => a.sfx(name));
          });
        }),
      ),
    );
    return root;
  };

  const meter = (): void => {
    if (!analyser) {
      const master = engine.busNode('master');
      const context = engine.context;
      if (!master || !context) return;
      analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      master.connect(analyser);
    }
    analyser.getFloatTimeDomainData(scope);
    let p = 0;
    for (let i = 0; i < scope.length; i++) p = Math.max(p, Math.abs(scope[i]!));
    peakSeen = Math.max(peakSeen, p);
    if (meterText) {
      meterText.textContent = `peak now ${db(p)} dBFS · highest ${db(peakSeen)} dBFS`;
      meterText.style.color = peakSeen > 0.89 ? '#a02a1a' : '';
    }
  };

  return {
    name: 'audio',
    enter() {
      audio = opts.audio ?? createGameAudio(ctx);
      page = build(audio);
      document.body.append(page);
      stopState = engine.onStateChange(refreshStatus);
      refreshStatus();
      void audio.prepare().then(refreshStatus, refreshStatus);
      if (import.meta.env.DEV) {
        const handle: AudioSceneHandle = {
          audio,
          engine,
          peak: () => peakSeen,
          resetPeak: () => {
            peakSeen = 0;
          },
        };
        (window as unknown as { __hwAudio?: AudioSceneHandle }).__hwAudio = handle;
      }
    },
    exit() {
      for (const id of timers) clearTimeout(id);
      timers.clear();
      stopState?.();
      stopState = null;
      hum?.stop(0.1);
      hum = null;
      if (analyser) {
        try {
          engine.busNode('master')?.disconnect(analyser);
        } catch {
          // Already disconnected with the context.
        }
        analyser = null;
      }
      if (audio) {
        audio.music(null, { fade: 0.3 });
        audio.ambience(null, { fade: 0.3 });
        if (!opts.audio) audio.dispose();
      }
      audio = null;
      page?.remove();
      page = null;
      statusText = null;
      meterText = null;
      if (import.meta.env.DEV) delete (window as unknown as { __hwAudio?: unknown }).__hwAudio;
    },
    update() {
      meter();
    },
    render(frame) {
      frame.clear(0.027, 0.02, 0.04);
    },
  };
}
