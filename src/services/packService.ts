import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import {
  DEFAULT_CATEGORIES,
  SoundButtonItem,
  SoundCategory,
  SoundSourceType,
} from '../types/sound';
import { getOwnedSoundsDirectory } from './storageService';

export const PACK_FORMAT_VERSION = 'buttonsong-pack-v1';

export interface PackButtonEntry {
  name: string;
  emoji: string;
  color: string;
  categoryId: string;
  startMs: number;
  endMs?: number;
  durationMs: number;
  isFavorite: boolean;
  sourceType: SoundSourceType;
  presetId?: string;
  audioExt?: string;
  audioBase64?: string;
}

export interface ButtonSongPackV1 {
  format: typeof PACK_FORMAT_VERSION;
  packName: string;
  exportedAt: number;
  categories: SoundCategory[];
  items: PackButtonEntry[];
}

const B64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function bytesToBase64(bytes: Uint8Array): string {
  let result = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < len ? bytes[i + 1] : 0;
    const b3 = i + 2 < len ? bytes[i + 2] : 0;
    const triplet = (b1 << 16) | (b2 << 8) | b3;

    result += B64_CHARS[(triplet >> 18) & 0x3f];
    result += B64_CHARS[(triplet >> 12) & 0x3f];
    result += i + 1 < len ? B64_CHARS[(triplet >> 6) & 0x3f] : '=';
    result += i + 2 < len ? B64_CHARS[triplet & 0x3f] : '=';
  }
  return result;
}

function base64ToBytes(base64: string): Uint8Array {
  const clean = base64.replace(/[^A-Za-z0-9+/=]/g, '');
  const len = clean.length;
  let padding = 0;
  if (clean.endsWith('==')) padding = 2;
  else if (clean.endsWith('=')) padding = 1;

  const byteLength = Math.floor((len * 3) / 4) - padding;
  const bytes = new Uint8Array(byteLength);

  let byteIdx = 0;
  for (let i = 0; i < len; i += 4) {
    const c1 = B64_CHARS.indexOf(clean[i]);
    const c2 = B64_CHARS.indexOf(clean[i + 1]);
    const c3 = clean[i + 2] === '=' ? 0 : B64_CHARS.indexOf(clean[i + 2]);
    const c4 = clean[i + 3] === '=' ? 0 : B64_CHARS.indexOf(clean[i + 3]);

    const triplet = (c1 << 18) | (c2 << 12) | (c3 << 6) | c4;
    if (byteIdx < byteLength) bytes[byteIdx++] = (triplet >> 16) & 0xff;
    if (byteIdx < byteLength) bytes[byteIdx++] = (triplet >> 8) & 0xff;
    if (byteIdx < byteLength) bytes[byteIdx++] = triplet & 0xff;
  }
  return bytes;
}

function getAudioExtFromUri(uri: string): string {
  const clean = uri.split('?')[0].split('#')[0];
  const match = clean.match(/\.(mp3|wav|m4a|ogg|aac|flac|opus)$/i);
  return match ? match[0].toLowerCase() : '.mp3';
}

function sanitizeFileSlug(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug || 'mi_pack_buttonsong';
}

async function readUriAsBase64(uri: string): Promise<string> {
  if (uri.startsWith('data:')) {
    const commaIdx = uri.indexOf(',');
    if (commaIdx !== -1) {
      return uri.slice(commaIdx + 1);
    }
  }

  if (Platform.OS !== 'web') {
    try {
      const file = new File(uri);
      if (file.exists) {
        return await file.base64();
      }
    } catch {}
  }

  const res = await fetch(uri);
  const buffer = await res.arrayBuffer();
  return bytesToBase64(new Uint8Array(buffer));
}

export async function exportButtonsPack(
  packName: string,
  selectedButtons: SoundButtonItem[],
  customCategories: SoundCategory[]
): Promise<{ exportedCount: number }> {
  if (selectedButtons.length === 0) {
    throw new Error('Selecciona al menos un botón para exportar.');
  }

  const customCatMap = new Map(customCategories.map((c) => [c.id, c]));
  const includedCategoriesMap = new Map<string, SoundCategory>();
  const items: PackButtonEntry[] = [];

  for (const btn of selectedButtons) {
    const customCat = customCatMap.get(btn.category);
    if (customCat) {
      includedCategoriesMap.set(customCat.id, customCat);
    }

    const isBuiltInPreset =
      btn.sourceType === 'preset' && btn.id.startsWith('preset_');

    if (isBuiltInPreset) {
      items.push({
        name: btn.name,
        emoji: btn.emoji,
        color: btn.color,
        categoryId: btn.category,
        startMs: btn.startMs || 0,
        endMs: btn.endMs,
        durationMs: btn.durationMs,
        isFavorite: btn.isFavorite,
        sourceType: 'preset',
        presetId: btn.id,
      });
      continue;
    }

    const audioBase64 = await readUriAsBase64(btn.uri);
    const audioExt = btn.uri.startsWith('data:audio/wav')
      ? '.wav'
      : getAudioExtFromUri(btn.uri);

    items.push({
      name: btn.name,
      emoji: btn.emoji,
      color: btn.color,
      categoryId: btn.category,
      startMs: btn.startMs || 0,
      endMs: btn.endMs,
      durationMs: btn.durationMs,
      isFavorite: btn.isFavorite,
      sourceType: btn.sourceType,
      audioExt,
      audioBase64,
    });
  }

  const payload: ButtonSongPackV1 = {
    format: PACK_FORMAT_VERSION,
    packName: packName.trim() || 'Pack ButtonSong',
    exportedAt: Date.now(),
    categories: Array.from(includedCategoriesMap.values()),
    items,
  };

  const jsonContent = JSON.stringify(payload);
  const fileName = `${sanitizeFileSlug(packName)}.bsong.json`;

  if (Platform.OS === 'web') {
    const blob = new Blob([jsonContent], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return { exportedCount: items.length };
  }

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('La función de compartir no está disponible en este dispositivo.');
  }

  const exportFile = new File(Paths.cache, fileName);
  exportFile.create({ intermediates: true, overwrite: true });
  exportFile.write(jsonContent);

  await Sharing.shareAsync(exportFile.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: `Compartir ${payload.packName}`,
  });

  return { exportedCount: items.length };
}

export async function pickAndImportButtonsPack(
  existingCategories: SoundCategory[],
  availablePresets: SoundButtonItem[]
): Promise<{
  canceled: boolean;
  packName: string;
  importedButtons: SoundButtonItem[];
  newCategories: SoundCategory[];
}> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return {
      canceled: true,
      packName: '',
      importedButtons: [],
      newCategories: [],
    };
  }

  const asset = result.assets[0];
  let rawText = '';
  try {
    const file = new File(asset.uri);
    rawText = await file.text();
  } catch {
    const res = await fetch(asset.uri);
    rawText = await res.text();
  }

  let parsed: ButtonSongPackV1;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('El archivo seleccionado no es un paquete válido de ButtonSong.');
  }

  if (
    !parsed ||
    parsed.format !== PACK_FORMAT_VERSION ||
    !Array.isArray(parsed.items)
  ) {
    throw new Error(
      'Formato incompatible. Asegúrate de elegir un archivo ".bsong.json" exportado desde ButtonSong.'
    );
  }

  // Resolver categorías (reutilizar existentes o crear nuevas)
  const defaultIds = new Set(DEFAULT_CATEGORIES.map((c) => c.id));
  const combinedExisting = [...DEFAULT_CATEGORIES, ...existingCategories];
  const categoryIdRemap = new Map<string, string>();
  const newCategories: SoundCategory[] = [];

  for (const incomingCat of parsed.categories || []) {
    if (!incomingCat?.label) continue;
    const matchByLabel = [...combinedExisting, ...newCategories].find(
      (c) => c.label.toLowerCase() === incomingCat.label.trim().toLowerCase()
    );
    if (matchByLabel) {
      categoryIdRemap.set(incomingCat.id, matchByLabel.id);
    } else {
      const freshCat: SoundCategory = {
        id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: incomingCat.label.trim().slice(0, 22),
        icon: incomingCat.icon || '🏷️',
      };
      newCategories.push(freshCat);
      categoryIdRemap.set(incomingCat.id, freshCat.id);
    }
  }

  const presetMap = new Map(availablePresets.map((p) => [p.id, p]));
  const soundsDir = getOwnedSoundsDirectory();
  const importedButtons: SoundButtonItem[] = [];
  const now = Date.now();

  for (let idx = 0; idx < parsed.items.length; idx++) {
    const entry = parsed.items[idx];
    if (!entry || !entry.name) continue;

    let resolvedUri = '';
    let resolvedSourceType: SoundSourceType = entry.sourceType || 'file';

    if (entry.presetId && presetMap.has(entry.presetId)) {
      resolvedUri = presetMap.get(entry.presetId)!.uri;
      resolvedSourceType = 'preset';
    } else if (entry.audioBase64) {
      const safeExt =
        entry.audioExt && /^\.[a-z0-9]+$/i.test(entry.audioExt)
          ? entry.audioExt.toLowerCase()
          : '.mp3';

      if (Platform.OS === 'web') {
        const mimeSub = safeExt === '.wav' ? 'wav' : 'mpeg';
        resolvedUri = `data:audio/${mimeSub};base64,${entry.audioBase64}`;
      } else if (soundsDir) {
        const bytes = base64ToBytes(entry.audioBase64);
        const destFile = new File(
          soundsDir,
          `pack_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}${safeExt}`
        );
        destFile.create({ intermediates: true, overwrite: true });
        destFile.write(bytes);
        resolvedUri = destFile.uri;
      }
    }

    if (!resolvedUri) continue;

    let finalCategoryId = 'custom';
    if (categoryIdRemap.has(entry.categoryId)) {
      finalCategoryId = categoryIdRemap.get(entry.categoryId)!;
    } else if (
      defaultIds.has(entry.categoryId) &&
      entry.categoryId !== 'all' &&
      entry.categoryId !== 'favorites'
    ) {
      finalCategoryId = entry.categoryId;
    }

    importedButtons.push({
      id: `btn_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      name: String(entry.name).slice(0, 32),
      emoji: entry.emoji || '🔊',
      color: entry.color || '#3B82F6',
      category: finalCategoryId,
      uri: resolvedUri,
      startMs: Math.max(0, Number(entry.startMs) || 0),
      endMs: entry.endMs ? Number(entry.endMs) : undefined,
      durationMs: Math.max(300, Number(entry.durationMs) || 1000),
      isFavorite: Boolean(entry.isFavorite),
      sourceType: resolvedSourceType,
      createdAt: now + idx,
    });
  }

  if (importedButtons.length === 0) {
    throw new Error('El paquete no contenía botones válidos para importar.');
  }

  return {
    canceled: false,
    packName: parsed.packName || 'Pack importado',
    importedButtons,
    newCategories,
  };
}
