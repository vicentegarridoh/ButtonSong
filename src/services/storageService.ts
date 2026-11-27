import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { AppThemeId, THEMES } from '../theme/themes';
import { SoundButtonItem, SoundCategory } from '../types/sound';
import { loadPresetSoundButtons } from '../utils/synthWav';

const BUTTONS_WEB_KEY = '@buttonsong_buttons_v1';
const CATEGORIES_WEB_KEY = '@buttonsong_categories_v1';
const SERVER_URL_WEB_KEY = '@buttonsong_server_url_v1';
const HAPTICS_WEB_KEY = '@buttonsong_haptics_v1';
const THEME_WEB_KEY = '@buttonsong_theme_v1';
const BUTTONS_FILENAME = 'buttonsong_buttons_v1.json';
const CATEGORIES_FILENAME = 'buttonsong_categories_v1.json';
const CONFIG_FILENAME = 'buttonsong_config_v1.json';
const HAPTICS_FILENAME = 'buttonsong_haptics_v1.txt';
const THEME_FILENAME = 'buttonsong_theme_v1.txt';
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
    try {
      const srcFile = new File(sourceUri);
      await srcFile.copy(destFile);
      return destFile.uri;
    } catch {
      // Fallback en Expo Go cuando la URI del selector queda fuera del scope de FileSystemFile.copy
      const response = await fetch(sourceUri);
      const buffer = await response.arrayBuffer();
      destFile.create({ intermediates: true, overwrite: true });
      destFile.write(new Uint8Array(buffer));
      return destFile.uri;
    }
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

export async function downloadRemoteAudioToPermanentStorage(
  remoteUrl: string,
  prefix = 'web'
): Promise<string> {
  const cleanUrl = remoteUrl.trim();
  if (!/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('La URL debe comenzar con http:// o https://');
  }

  if (Platform.OS === 'web') {
    return cleanUrl;
  }

  const soundsDir = getOwnedSoundsDirectory();
  if (!soundsDir) return cleanUrl;

  const urlWithoutQuery = cleanUrl.split('?')[0].split('#')[0];
  const extMatch = urlWithoutQuery.match(/\.(mp3|wav|m4a|ogg|aac|flac|opus)$/i);
  const ext = extMatch ? extMatch[0].toLowerCase() : '.mp3';

  const fileName = `${prefix}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 7)}${ext}`;
  const destFile = new File(soundsDir, fileName);

  const downloaded = await File.downloadFileAsync(cleanUrl, destFile, {
    idempotent: true,
  });

  if (!downloaded.exists || (downloaded.size !== null && downloaded.size < 128)) {
    try {
      if (downloaded.exists) downloaded.delete();
    } catch {}
    throw new Error('El archivo descargado está vacío o no es un audio válido.');
  }

  return downloaded.uri;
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

export async function getSavedServerUrl(defaultIp = 'localhost'): Promise<string> {
  try {
    if (Platform.OS === 'web') {
      const saved =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem(SERVER_URL_WEB_KEY)
          : null;
      if (saved) return saved;
    } else {
      const file = new File(Paths.document, CONFIG_FILENAME);
      if (file.exists) {
        const saved = (await file.text()).trim();
        if (saved) return saved;
      }
    }
  } catch {}
  return `http://${defaultIp}:3001`;
}

export async function saveServerUrl(url: string): Promise<void> {
  const clean = url.trim().replace(/\/+$/, '');
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SERVER_URL_WEB_KEY, clean);
      }
      return;
    }
    const file = new File(Paths.document, CONFIG_FILENAME);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.write(clean);
  } catch {}
}

export async function getHapticsEnabled(): Promise<boolean> {
  try {
    if (Platform.OS === 'web') {
      const saved =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem(HAPTICS_WEB_KEY)
          : null;
      return saved === null ? true : saved === 'true';
    }
    const file = new File(Paths.document, HAPTICS_FILENAME);
    if (!file.exists) return true;
    const saved = (await file.text()).trim();
    return saved !== 'false';
  } catch {
    return true;
  }
}

export async function saveHapticsEnabled(enabled: boolean): Promise<void> {
  const value = enabled ? 'true' : 'false';
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(HAPTICS_WEB_KEY, value);
      }
      return;
    }
    const file = new File(Paths.document, HAPTICS_FILENAME);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.write(value);
  } catch {}
}

export async function loadCustomCategories(): Promise<SoundCategory[]> {
  try {
    let raw: string | null = null;
    if (Platform.OS === 'web') {
      raw =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem(CATEGORIES_WEB_KEY)
          : null;
    } else {
      const file = new File(Paths.document, CATEGORIES_FILENAME);
      if (file.exists) {
        raw = await file.text();
      }
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveCustomCategories(
  categories: SoundCategory[]
): Promise<void> {
  const content = JSON.stringify(categories);
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(CATEGORIES_WEB_KEY, content);
      }
      return;
    }
    const file = new File(Paths.document, CATEGORIES_FILENAME);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.write(content);
  } catch {}
}

export async function getSavedTheme(): Promise<AppThemeId> {
  try {
    let saved: string | null = null;
    if (Platform.OS === 'web') {
      saved =
        typeof localStorage !== 'undefined'
          ? localStorage.getItem(THEME_WEB_KEY)
          : null;
    } else {
      const file = new File(Paths.document, THEME_FILENAME);
      if (file.exists) {
        saved = (await file.text()).trim();
      }
    }
    if (saved && saved in THEMES) {
      return saved as AppThemeId;
    }
  } catch {}
  return 'pastel';
}

export async function saveTheme(themeId: AppThemeId): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(THEME_WEB_KEY, themeId);
      }
      return;
    }
    const file = new File(Paths.document, THEME_FILENAME);
    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }
    file.write(themeId);
  } catch {}
}
