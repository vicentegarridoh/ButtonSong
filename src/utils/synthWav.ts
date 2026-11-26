import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { SoundButtonItem } from '../types/sound';

const SAMPLE_RATE = 22050;

function encodeBase64(bytes: Uint8Array): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < len ? bytes[i + 1] : 0;
    const b3 = i + 2 < len ? bytes[i + 2] : 0;

    const triplet = (b1 << 16) | (b2 << 8) | b3;

    result += chars[(triplet >> 18) & 0x3f];
    result += chars[(triplet >> 12) & 0x3f];
    result += i + 1 < len ? chars[(triplet >> 6) & 0x3f] : '=';
    result += i + 2 < len ? chars[triplet & 0x3f] : '=';
  }
  return result;
}

function createWavBytes(samples: Float32Array): Uint8Array {
  const numSamples = samples.length;
  const dataSize = numSamples * 2; // 16-bit PCM mono
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const intSample = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
    view.setInt16(offset, intSample, true);
    offset += 2;
  }

  return new Uint8Array(buffer);
}

interface SynthResult {
  bytes: Uint8Array;
  dataUri: string;
  durationMs: number;
}

function finalizeSynth(samples: Float32Array, durationSec: number): SynthResult {
  const bytes = createWavBytes(samples);
  return {
    bytes,
    dataUri: `data:audio/wav;base64,${encodeBase64(bytes)}`,
    durationMs: Math.round(durationSec * 1000),
  };
}

function synthAirhorn(): SynthResult {
  const duration = 1.1;
  const length = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(length);
  const freqs = [392, 493.88, 587.33, 784];
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const env = t < 0.04 ? t / 0.04 : t > duration - 0.15 ? (duration - t) / 0.15 : 1;
    let val = 0;
    for (const f of freqs) {
      const phase = (t * f) % 1;
      val += (phase * 2 - 1) * 0.22;
    }
    samples[i] = Math.tanh(val * 1.8) * env;
  }
  return finalizeSynth(samples, duration);
}

function synthBaDumTss(): SynthResult {
  const duration = 1.25;
  const length = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    let s = 0;
    if (t < 0.22) {
      const f = 140 - t * 250;
      s += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 16) * 0.9;
    }
    if (t >= 0.24 && t < 0.52) {
      const dt = t - 0.24;
      const f = 105 - dt * 180;
      s += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 14) * 0.95;
    }
    if (t >= 0.52) {
      const dt = t - 0.52;
      const noise = Math.random() * 2 - 1;
      const metallic =
        Math.sin(2 * Math.PI * 3100 * dt) * 0.3 +
        Math.sin(2 * Math.PI * 4700 * dt) * 0.3 +
        noise * 0.7;
      s += metallic * Math.exp(-dt * 5.5) * 0.65;
    }
    samples[i] = s;
  }
  return finalizeSynth(samples, duration);
}

function synthCoin(): SynthResult {
  const duration = 0.65;
  const length = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const freq = t < 0.09 ? 987.77 : 1318.51;
    const env = t < 0.09 ? 0.8 : Math.exp(-(t - 0.09) * 5.5) * 0.8;
    const sq = Math.sin(2 * Math.PI * freq * t) >= 0 ? 0.6 : -0.6;
    samples[i] = sq * env;
  }
  return finalizeSynth(samples, duration);
}

function synthLaser(): SynthResult {
  const duration = 0.45;
  const length = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(length);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const freq = 1600 * Math.exp(-t * 7.5) + 90;
    phase += freq / SAMPLE_RATE;
    const env = Math.exp(-t * 3.5);
    samples[i] = Math.sin(2 * Math.PI * phase) * env * 0.8;
  }
  return finalizeSynth(samples, duration);
}

function synthSadTrombone(): SynthResult {
  const duration = 1.9;
  const length = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(length);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    let freq = 0;
    let env = 0;
    if (t < 0.35) {
      freq = 293.66 - (t / 0.35) * 8;
      env = Math.sin((t / 0.35) * Math.PI);
    } else if (t < 0.7) {
      const dt = t - 0.35;
      freq = 277.18 - (dt / 0.35) * 8;
      env = Math.sin((dt / 0.35) * Math.PI);
    } else if (t < 1.05) {
      const dt = t - 0.7;
      freq = 261.63 - (dt / 0.35) * 8;
      env = Math.sin((dt / 0.35) * Math.PI);
    } else {
      const dt = t - 1.05;
      const vibrato = Math.sin(2 * Math.PI * 6 * dt) * 4;
      freq = 246.94 - (dt / 0.85) * 30 + vibrato;
      env = Math.exp(-dt * 2.2);
    }
    phase += freq / SAMPLE_RATE;
    const brass =
      Math.sin(2 * Math.PI * phase) * 0.5 +
      Math.sin(4 * Math.PI * phase) * 0.3 +
      Math.sin(6 * Math.PI * phase) * 0.2;
    samples[i] = brass * env * 0.85;
  }
  return finalizeSynth(samples, duration);
}

function synthDramatic(): SynthResult {
  const duration = 1.6;
  const length = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    let noteFreq = 0;
    let dt = 0;
    let decay = 6;
    if (t < 0.28) {
      noteFreq = 196.0;
      dt = t;
    } else if (t < 0.56) {
      noteFreq = 164.81;
      dt = t - 0.28;
    } else {
      noteFreq = 130.81;
      dt = t - 0.56;
      decay = 2.2;
    }
    const env = Math.exp(-dt * decay);
    const wave =
      Math.sin(2 * Math.PI * noteFreq * t) * 0.5 +
      Math.sin(2 * Math.PI * (noteFreq * 1.5) * t) * 0.25 +
      Math.sin(2 * Math.PI * (noteFreq * 2) * t) * 0.25;
    samples[i] = Math.tanh(wave * 2.0) * env * 0.85;
  }
  return finalizeSynth(samples, duration);
}

function synthVictory(): SynthResult {
  const duration = 1.2;
  const length = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(length);
  const notes = [
    { start: 0.0, end: 0.14, freq: 523.25 },
    { start: 0.14, end: 0.28, freq: 659.25 },
    { start: 0.28, end: 0.42, freq: 783.99 },
    { start: 0.42, end: 1.2, freq: 1046.5 },
  ];
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const note = notes.find((n) => t >= n.start && t < n.end);
    if (note) {
      const dt = t - note.start;
      const env = Math.exp(-dt * (note.end - note.start > 0.3 ? 3 : 6));
      const sq = Math.sin(2 * Math.PI * note.freq * t) >= 0 ? 0.5 : -0.5;
      const harm = Math.sin(2 * Math.PI * (note.freq * 0.5) * t) * 0.3;
      samples[i] = (sq + harm) * env;
    }
  }
  return finalizeSynth(samples, duration);
}

function synthExplosion(): SynthResult {
  const duration = 0.95;
  const length = Math.floor(SAMPLE_RATE * duration);
  const samples = new Float32Array(length);
  let lastNoise = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    if (i % 4 === 0) {
      lastNoise = Math.random() * 2 - 1;
    }
    const subBoom = Math.sin(2 * Math.PI * (85 * Math.exp(-t * 4)) * t) * 0.7;
    const env = Math.exp(-t * 3.8);
    samples[i] = Math.tanh((lastNoise * 0.65 + subBoom) * 1.5) * env * 0.85;
  }
  return finalizeSynth(samples, duration);
}

interface PresetBlueprint {
  item: SoundButtonItem;
  bytes: Uint8Array;
}

let cachedBlueprints: PresetBlueprint[] | null = null;

function buildPresetBlueprints(): PresetBlueprint[] {
  if (cachedBlueprints) return cachedBlueprints;

  const specs: Array<{
    id: string;
    name: string;
    emoji: string;
    color: string;
    category: string;
    isFavorite: boolean;
    synth: SynthResult;
  }> = [
    {
      id: 'preset_airhorn',
      name: 'Airhorn MLG',
      emoji: '🚨',
      color: '#EF4444',
      category: 'memes',
      isFavorite: true,
      synth: synthAirhorn(),
    },
    {
      id: 'preset_badumtss',
      name: 'Ba Dum Tss',
      emoji: '🥁',
      color: '#F97316',
      category: 'memes',
      isFavorite: true,
      synth: synthBaDumTss(),
    },
    {
      id: 'preset_sadtrombone',
      name: 'Fail Trombone',
      emoji: '🎺',
      color: '#EAB308',
      category: 'memes',
      isFavorite: false,
      synth: synthSadTrombone(),
    },
    {
      id: 'preset_dramatic',
      name: 'Dun Dun DUUN',
      emoji: '😱',
      color: '#8B5CF6',
      category: 'efectos',
      isFavorite: true,
      synth: synthDramatic(),
    },
    {
      id: 'preset_coin',
      name: 'Moneda 8-Bit',
      emoji: '🪙',
      color: '#22C55E',
      category: 'juegos',
      isFavorite: false,
      synth: synthCoin(),
    },
    {
      id: 'preset_victory',
      name: 'Victoria',
      emoji: '🏆',
      color: '#3B82F6',
      category: 'juegos',
      isFavorite: false,
      synth: synthVictory(),
    },
    {
      id: 'preset_laser',
      name: 'Láser',
      emoji: '⚡',
      color: '#06B6D4',
      category: 'efectos',
      isFavorite: false,
      synth: synthLaser(),
    },
    {
      id: 'preset_explosion',
      name: 'Boom Retro',
      emoji: '💥',
      color: '#EC4899',
      category: 'efectos',
      isFavorite: false,
      synth: synthExplosion(),
    },
  ];

  const baseTime = Date.now();
  cachedBlueprints = specs.map((spec, idx) => ({
    bytes: spec.synth.bytes,
    item: {
      id: spec.id,
      name: spec.name,
      emoji: spec.emoji,
      color: spec.color,
      category: spec.category,
      uri: spec.synth.dataUri,
      startMs: 0,
      endMs: spec.synth.durationMs,
      durationMs: spec.synth.durationMs,
      isFavorite: spec.isFavorite,
      sourceType: 'preset',
      createdAt: baseTime - (specs.length - idx) * 1000,
    },
  }));

  return cachedBlueprints;
}

/**
 * Devuelve los sonidos preset listos para usar.
 * En iOS/Android escribe archivos .wav en el almacenamiento interno para minimizar latencia.
 */
export async function loadPresetSoundButtons(): Promise<SoundButtonItem[]> {
  const blueprints = buildPresetBlueprints();

  if (Platform.OS === 'web') {
    return blueprints.map((b) => b.item);
  }

  try {
    const presetsDir = new Directory(Paths.document, 'buttonsong_presets');
    presetsDir.create({ intermediates: true, idempotent: true });

    const resolved: SoundButtonItem[] = [];
    for (const bp of blueprints) {
      try {
        const wavFile = new File(presetsDir, `${bp.item.id}.wav`);
        if (!wavFile.exists) {
          wavFile.create({ intermediates: true, overwrite: true });
          wavFile.write(bp.bytes);
        }
        resolved.push({ ...bp.item, uri: wavFile.uri });
      } catch {
        resolved.push(bp.item);
      }
    }
    return resolved;
  } catch {
    return blueprints.map((b) => b.item);
  }
}
