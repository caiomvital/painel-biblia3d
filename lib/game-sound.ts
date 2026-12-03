/**
 * Efeitos sonoros gerados com a Web Audio API (nenhum arquivo de áudio).
 * Ligado por padrão; a criança pode desligar (a escolha fica salva).
 */
export type SoundName = 'tap' | 'coin' | 'success' | 'levelUp' | 'sino' | 'fanfarra' | 'buzz' | 'bip' | 'trombeta' | 'retro' | 'trancado';

/** Notas de cada efeito: [frequência em Hz, duração em segundos, atraso em segundos]. */
const SOUNDS: Record<SoundName, Array<[number, number, number]>> = {
  tap: [[520, 0.06, 0]],
  coin: [[988, 0.07, 0], [1319, 0.18, 0.07]],
  success: [[523, 0.1, 0], [659, 0.1, 0.1], [784, 0.2, 0.2]],
  levelUp: [[523, 0.1, 0], [659, 0.1, 0.1], [784, 0.1, 0.2], [1047, 0.3, 0.3]],
  sino: [[1319, 0.3, 0], [1760, 0.3, 0.16], [2093, 0.5, 0.32]],
  // errou: "béééh" de buzina de programa de auditório. Tons duplos levemente desafinados (batem entre si, soam ásperos)
  // e numa faixa que alto-falante de celular e de notebook reproduz (abaixo de ~200 Hz some).
  buzz: [[310, 0.22, 0], [330, 0.22, 0], [208, 0.5, 0.22], [220, 0.5, 0.22]],
  bip: [[880, 0.05, 0], [1320, 0.07, 0.07]],
  // trombeta de Jericó: nota repetida e uma longa, em onda de serra (som de metal)
  trombeta: [[392, 0.16, 0], [392, 0.16, 0.2], [392, 0.16, 0.4], [523, 0.6, 0.6]],
  // modo retrô: arpejo de videogame de 8 bits (onda quadrada)
  retro: [[262, 0.08, 0], [330, 0.08, 0.08], [392, 0.08, 0.16], [523, 0.08, 0.24], [392, 0.08, 0.32], [523, 0.08, 0.4], [659, 0.3, 0.48]],
  // cadeado: três "clacs" curtos e secos, como alguém chacoalhando um baú trancado
  trancado: [[240, 0.035, 0], [200, 0.035, 0.075], [150, 0.06, 0.15]],
  fanfarra: [[523, 0.1, 0], [523, 0.1, 0.12], [523, 0.1, 0.24], [698, 0.32, 0.36], [587, 0.1, 0.72], [784, 0.5, 0.84]],
};

/** Tipo de onda de cada som: o padrão é suave (triângulo); erro e metal usam serra, 8 bits usa quadrada. */
const WAVE: Partial<Record<SoundName, OscillatorType>> = { buzz: 'sawtooth', trombeta: 'sawtooth', bip: 'square', retro: 'square', trancado: 'square' };
const LOUD: SoundName[] = ['buzz'];

export const SOUND_STORAGE_KEY = 'biblia3d:sound';

export function readSoundPreference(): boolean {
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function writeSoundPreference(on: boolean): void {
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    /* sem armazenamento: a preferência vale só nesta visita */
  }
}

type AudioContextCtor = typeof AudioContext;

export interface SoundEngine {
  play(name: SoundName): void;
  setEnabled(on: boolean): void;
  isEnabled(): boolean;
}

/** Cria o motor de som. O AudioContext só nasce no primeiro play (precisa de gesto do usuário). */
export function createSoundEngine(initialEnabled = false): SoundEngine {
  let enabled = initialEnabled;
  let ctx: AudioContext | null = null;

  function getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (ctx) return ctx;
    const Ctor: AudioContextCtor | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  return {
    isEnabled: () => enabled,
    setEnabled(on) {
      enabled = on;
    },
    play(name) {
      if (!enabled) return;
      const audio = getContext();
      if (!audio) return;
      if (audio.state === 'suspended') void audio.resume().catch(() => undefined);
      const start = audio.currentTime;
      for (const [freq, duration, delay] of SOUNDS[name]) {
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = WAVE[name] ?? 'triangle';
        osc.frequency.value = freq;
        const t0 = start + delay;
        // volume baixo e envelope curto para não assustar nem estalar
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(LOUD.includes(name) ? 0.2 : WAVE[name] ? 0.08 : 0.12, t0 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
        osc.connect(gain).connect(audio.destination);
        osc.start(t0);
        osc.stop(t0 + duration + 0.02);
      }
    },
  };
}
