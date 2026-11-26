import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { SoundButtonItem } from '../types/sound';
import { loadPresetSoundButtons } from '../utils/synthWav';

const BUTTONS_WEB_KEY = '@buttonsong_buttons_v1';
const BUTTONS_FILENAME = 'buttonsong_buttons_v1.json';
const SOUNDS_DIR_NAME = 'buttonsong_sounds';

async function readStoredButtonsJson(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined'
        ? localStorage.getItem(BUTTONS_WEB_KEY)
        : null;
    }
    const file = new File(Paths.document, BUTTONS_FILENAME);
    if (!file.exists) return null;
    return await file.text();
  } catch {
    return null;
  }
}

async function writeStoredButtonsJson(content: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(BUTTONS_WEB_KEY, content);
      }
      return;
    }
    const file = new File(Paths.document, BUTTONS_FILENAME);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.write(content);
  } catch (err) {
    console.warn('No se pudo guardar la configuración de botones:', err);
  }
}

export function getOwnedSoundsDirectory(): Directory | null {
  if (Platform.OS === 'web') return null;
  const dir = new Directory(Paths.document, SOUNDS_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function isOwnedSoundUri(uri: string): boolean {
  if (Platform.OS === 'web' || !uri) return false;
  try {
    const soundsDir = new Directory(Paths.document, SOUNDS_DIR_NAME);
    return uri.startsWith(soundsDir.uri);
  } catch {
    return false;
  }
}

export async function copyAudioFileToPermanentStorage(
  sourceUri: string,
  originalName?: string
): Promise<string> {
  if (
    Platform.OS === 'web' ||
    !sourceUri ||
    sourceUri.startsWith('data:') ||
    isOwnedSoundUri(sourceUri)
  ) {
    return sourceUri;
  }

  try {
    const soundsDir = getOwnedSoundsDirectory();
    if (!soundsDir) return sourceUri;

    const extMatch = (originalName || sourceUri).match(
      /\.(mp3|wav|m4a|ogg|aac|flac|opus)$/i
    );
    const ext = extMatch ? extMatch[0].toLowerCase() : '.mp3';
    const fileName = `snd_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 7)}${ext}`;

    const destFile = new File(soundsDir, fileName);
    const srcFile = new File(sourceUri);
    await srcFile.copy(destFile);
    return destFile.uri;
  } catch (err) {
    console.warn('No se pudo copiar el audio al almacenamiento interno:', err);
    return sourceUri;
  }
}

export async function loadSoundButtons(): Promise<SoundButtonItem[]> {
  const presets = await loadPresetSoundButtons();
  const presetMap = new Map(presets.map((p) => [p.id, p]));

  try {
    const raw = await readStoredButtonsJson();
    if (!raw) {
      await saveSoundButtons(presets);
      return presets;
    }

    const parsed: SoundButtonItem[] = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return presets;
    }

    return parsed.map((item) => {
      if (item.sourceType === 'preset') {
        const matched = presetMap.get(item.id);
        if (matched) {
          return { ...item, uri: matched.uri };
        }
        const matchedByUri = presets.find(
          (p) => p.uri === item.uri || item.uri.endsWith(`/${p.id}.wav`)
        );
        if (matchedByUri) {
          return { ...item, uri: matchedByUri.uri };
        }
      }
      return item;
    });
  } catch {
    return presets;
  }
}

export async function saveSoundButtons(buttons: SoundButtonItem[]): Promise<void> {
  const compact = buttons.map((b) =>
    b.sourceType === 'preset' && b.id.startsWith('preset_')
      ? { ...b, uri: 'preset_uri' }
      : b
  );
  await writeStoredButtonsJson(JSON.stringify(compact));
}

export async function deleteLocalAudioIfOwned(uri: string): Promise<void> {
  if (!isOwnedSoundUri(uri)) return;
  try {
    const target = new File(uri);
    if (target.exists) {
      target.delete();
    }
  } catch {}
}
