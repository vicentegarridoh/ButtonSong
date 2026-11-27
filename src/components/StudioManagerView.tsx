import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  DEFAULT_CATEGORIES,
  SoundButtonItem,
  SoundCategory,
} from '../types/sound';
import { extractFirstEmoji } from '../utils/emoji';
import { formatTimeMs } from './AudioTrimmer';

interface StudioManagerViewProps {
  buttons: SoundButtonItem[];
  customCategories: SoundCategory[];
  presetsCount: number;
  activeSoundIds: Set<string>;
  hapticsEnabled: boolean;
  onToggleHaptics: () => void;
  onCreateNew: (initialMode: 'file' | 'web' | 'preset') => void;
  onEditItem: (item: SoundButtonItem) => void;
  onPlayItem: (item: SoundButtonItem) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteItem: (id: string) => Promise<void>;
  onRestorePresets: () => Promise<void>;
  onCreateCategory: (
    label: string,
    icon: string
  ) => Promise<SoundCategory | null>;
  onDeleteCategory: (id: string) => Promise<void>;
  onOpenExport: () => void;
  onImportPack: () => Promise<void>;
  importingPack: boolean;
}

const CATEGORY_QUICK_ICONS = ['🏷️', '🎙️', '🔥', '🎶', '👾', '🎬', '📢', '🤣'];

const SOURCE_BADGES: Record<string, { label: string; bg: string; fg: string }> = {
  file: { label: 'LOCAL', bg: '#0EA5E926', fg: '#38BDF8' },
  url: { label: 'WEB', bg: '#22C55E26', fg: '#4ADE80' },
  youtube: { label: 'YT/WEB', bg: '#EF444426', fg: '#F87171' },
  preset: { label: 'PRESET', bg: '#8B5CF626', fg: '#C084FC' },
};

export const StudioManagerView: React.FC<StudioManagerViewProps> = ({
  buttons,
  customCategories,
  presetsCount,
  activeSoundIds,
  hapticsEnabled,
  onToggleHaptics,
  onCreateNew,
  onEditItem,
  onPlayItem,
  onToggleFavorite,
  onDeleteItem,
  onRestorePresets,
  onCreateCategory,
  onDeleteCategory,
  onOpenExport,
  onImportPack,
  importingPack,
}) => {
  const [query, setQuery] = useState('');
  const [showCatForm, setShowCatForm] = useState(false);
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🏷️');
  const [customCatEmoji, setCustomCatEmoji] = useState('');

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of [...DEFAULT_CATEGORIES, ...customCategories]) {
      map.set(c.id, `${c.icon} ${c.label}`);
    }
    return map;
  }, [customCategories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return buttons;
    return buttons.filter(
      (b) => b.name.toLowerCase().includes(q) || b.emoji.includes(q)
    );
  }, [buttons, query]);

  const missingPresets = useMemo(() => {
    const existingPresetIds = new Set(
      buttons.filter((b) => b.id.startsWith('preset_')).map((b) => b.id)
    );
    return existingPresetIds.size < presetsCount;
  }, [buttons, presetsCount]);

  const handleCreateCategoryPress = async () => {
    const clean = newCatLabel.trim();
    if (!clean) {
      if (Platform.OS === 'web') {
        window.alert('Escribe un nombre para la categoría.');
      } else {
        Alert.alert('Nombre vacío', 'Escribe un nombre para la nueva categoría.');
      }
      return;
    }

    const created = await onCreateCategory(clean, newCatIcon || '🏷️');
    if (created) {
      setNewCatLabel('');
      setNewCatIcon('🏷️');
      setCustomCatEmoji('');
      setShowCatForm(false);
    }
  };

  const confirmDeleteCategory = (cat: SoundCategory) => {
    if (Platform.OS === 'web') {
      if (
        window.confirm(
          `¿Eliminar la categoría "${cat.label}"? Los botones en ella pasarán a "Mis Sonidos".`
        )
      ) {
        onDeleteCategory(cat.id);
      }
      return;
    }
    Alert.alert(
      'Eliminar categoría',
      `¿Eliminar "${cat.icon} ${cat.label}"? Los botones en ella pasarán a "Mis Sonidos".`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => onDeleteCategory(cat.id),
        },
      ]
    );
  };

  const confirmDelete = (item: SoundButtonItem) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`¿Eliminar "${item.name}"?`)) {
        onDeleteItem(item.id);
      }
      return;
    }
    Alert.alert(
      'Eliminar botón',
      `¿Seguro que quieres eliminar "${item.name}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => onDeleteItem(item.id),
        },
      ]
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {/* Hero de creación */}
      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>➕ Crear nuevo botón</Text>
        <Text style={styles.heroSubtitle}>
          Importa un audio del teléfono, descárgalo desde la web o personaliza un sonido incluido.
        </Text>

        <View style={styles.quickCreateRow}>
          <Pressable
            onPress={() => onCreateNew('file')}
            style={[styles.quickCreateBtn, styles.quickLocal]}
          >
            <Text style={styles.quickCreateEmoji}>📁</Text>
            <Text style={styles.quickCreateLabel}>Local</Text>
          </Pressable>

          <Pressable
            onPress={() => onCreateNew('web')}
            style={[styles.quickCreateBtn, styles.quickWeb]}
          >
            <Text style={styles.quickCreateEmoji}>🌐</Text>
            <Text style={styles.quickCreateLabel}>Web / YT</Text>
          </Pressable>

          <Pressable
            onPress={() => onCreateNew('preset')}
            style={[styles.quickCreateBtn, styles.quickPreset]}
          >
            <Text style={styles.quickCreateEmoji}>🎹</Text>
            <Text style={styles.quickCreateLabel}>Preset</Text>
          </Pressable>
        </View>
      </View>

      {/* Preferencias rápidas */}
      <View style={styles.prefsRow}>
        <Pressable
          onPress={onToggleHaptics}
          style={[
            styles.prefPill,
            hapticsEnabled && styles.prefPillActive,
          ]}
        >
          <Text style={styles.prefText}>
            {hapticsEnabled ? '📳 Vibración: ON' : '📴 Vibración: OFF'}
          </Text>
        </Pressable>

        {missingPresets && (
          <Pressable onPress={onRestorePresets} style={styles.restorePill}>
            <Text style={styles.restoreText}>🔄 Restaurar presets</Text>
          </Pressable>
        )}
      </View>

      {/* Compartir e importar paquetes */}
      <View style={styles.shareCard}>
        <Text style={styles.catTitle}>📦 Compartir paquetes</Text>
        <Text style={styles.catSubtitle}>
          Exporta botones con su audio en un archivo .bsong.json o importa paquetes de amigos
        </Text>
        <View style={styles.shareBtnRow}>
          <Pressable onPress={onOpenExport} style={styles.exportCardBtn}>
            <Text style={styles.shareBtnText}>📤 Exportar</Text>
          </Pressable>
          <Pressable
            onPress={onImportPack}
            disabled={importingPack}
            style={[styles.importCardBtn, importingPack && styles.disabledBtn]}
          >
            {importingPack ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.shareBtnText}>📥 Importar</Text>
            )}
          </Pressable>
        </View>
      </View>

      {/* Sección de categorías personalizadas */}
      <View style={styles.catCard}>
        <View style={styles.catHeader}>
          <View>
            <Text style={styles.catTitle}>🏷️ Categorías</Text>
            <Text style={styles.catSubtitle}>
              Crea tus propias pestañas para organizar el tablero
            </Text>
          </View>
          <Pressable
            onPress={() => setShowCatForm((prev) => !prev)}
            style={styles.newCatBtn}
          >
            <Text style={styles.newCatBtnText}>
              {showCatForm ? 'Cerrar' : '+ Nueva'}
            </Text>
          </Pressable>
        </View>

        {showCatForm && (
          <View style={styles.catForm}>
            <View style={styles.catIconRow}>
              {CATEGORY_QUICK_ICONS.map((ic) => {
                const isSelected = !customCatEmoji.trim() && newCatIcon === ic;
                return (
                  <Pressable
                    key={ic}
                    onPress={() => {
                      setNewCatIcon(ic);
                      setCustomCatEmoji('');
                    }}
                    style={[
                      styles.catIconBtn,
                      isSelected && styles.catIconBtnActive,
                    ]}
                  >
                    <Text style={styles.catIconText}>{ic}</Text>
                  </Pressable>
                );
              })}
              <TextInput
                value={customCatEmoji}
                onChangeText={(txt) => {
                  setCustomCatEmoji(txt);
                  const first = extractFirstEmoji(txt);
                  if (first) {
                    setNewCatIcon(first);
                  }
                }}
                maxLength={10}
                style={[
                  styles.catEmojiCustomInput,
                  customCatEmoji.trim().length > 0 && styles.catIconBtnActive,
                ]}
                placeholder="Otro..."
                placeholderTextColor="#64748B"
              />
            </View>

            <View style={styles.catInputRow}>
              <TextInput
                value={newCatLabel}
                onChangeText={setNewCatLabel}
                placeholder="Nombre de categoría (ej. Stream, Anime)..."
                placeholderTextColor="#64748B"
                maxLength={22}
                style={styles.catNameInput}
              />
              <Pressable
                onPress={handleCreateCategoryPress}
                style={styles.catSaveBtn}
              >
                <Text style={styles.catSaveBtnText}>Crear</Text>
              </Pressable>
            </View>
          </View>
        )}

        {customCategories.length > 0 && (
          <View style={styles.customCatChips}>
            {customCategories.map((cat) => (
              <View key={cat.id} style={styles.customCatChip}>
                <Text style={styles.customCatChipText}>
                  {cat.icon} {cat.label}
                </Text>
                <Pressable
                  hitSlop={6}
                  onPress={() => confirmDeleteCategory(cat)}
                  style={styles.customCatRemoveBtn}
                >
                  <Text style={styles.customCatRemoveText}>✕</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Encabezado lista */}
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>
          Tus botones ({buttons.length})
        </Text>
      </View>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Filtrar botones para editar..."
        placeholderTextColor="#64748B"
        style={styles.searchInput}
      />

      {/* Lista de botones para editar / recortar / borrar */}
      {filtered.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyEmoji}>🎛️</Text>
          <Text style={styles.emptyText}>
            {buttons.length === 0
              ? 'Aún no tienes botones. Crea el primero arriba.'
              : 'Ningún botón coincide con tu búsqueda.'}
          </Text>
        </View>
      ) : (
        <View style={styles.listContainer}>
          {filtered.map((item) => {
            const isPlaying = activeSoundIds.has(item.id);
            const startMs = item.startMs || 0;
            const endMs =
              item.endMs && item.endMs > startMs
                ? item.endMs
                : item.durationMs || 1000;
            const clipMs = Math.max(100, endMs - startMs);
            const badge = SOURCE_BADGES[item.sourceType] || SOURCE_BADGES.file;

            return (
              <View key={item.id} style={styles.rowCard}>
                <View
                  style={[styles.colorStripe, { backgroundColor: item.color }]}
                />

                <View
                  style={[
                    styles.emojiBox,
                    { backgroundColor: `${item.color}24` },
                  ]}
                >
                  <Text style={styles.rowEmoji}>{item.emoji}</Text>
                </View>

                <View style={styles.rowInfo}>
                  <View style={styles.rowTitleLine}>
                    <Text style={styles.rowName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View
                      style={[styles.sourceTag, { backgroundColor: badge.bg }]}
                    >
                      <Text style={[styles.sourceTagText, { color: badge.fg }]}>
                        {badge.label}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {categoryMap.get(item.category) || '🎵 Mis Sonidos'} •{' '}
                    {formatTimeMs(clipMs)}
                    {startMs > 50 ? ` (desde ${formatTimeMs(startMs)})` : ''}
                  </Text>
                </View>

                <View style={styles.rowActions}>
                  <Pressable
                    onPress={() => onPlayItem(item)}
                    style={[
                      styles.iconAction,
                      isPlaying && {
                        borderColor: '#4ADE80',
                        backgroundColor: '#22C55E26',
                      },
                    ]}
                  >
                    <Text style={styles.iconActionText}>
                      {isPlaying ? '🔊' : '▶'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => onToggleFavorite(item.id)}
                    style={styles.iconAction}
                  >
                    <Text style={styles.iconActionText}>
                      {item.isFavorite ? '⭐' : '☆'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => onEditItem(item)}
                    style={[styles.iconAction, styles.editAction]}
                  >
                    <Text style={styles.editActionText}>Editar</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => confirmDelete(item)}
                    style={[styles.iconAction, styles.deleteAction]}
                  >
                    <Text style={styles.iconActionText}>🗑️</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 14,
  },
  heroCard: {
    backgroundColor: '#111827',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
    gap: 8,
  },
  heroTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '800',
  },
  heroSubtitle: {
    color: '#94A3B8',
    fontSize: 12.5,
    lineHeight: 18,
  },
  quickCreateRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  quickCreateBtn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    gap: 4,
  },
  quickLocal: {
    backgroundColor: '#0EA5E91A',
    borderColor: '#0EA5E966',
  },
  quickWeb: {
    backgroundColor: '#22C55E1A',
    borderColor: '#22C55E66',
  },
  quickPreset: {
    backgroundColor: '#8B5CF61A',
    borderColor: '#8B5CF666',
  },
  quickCreateEmoji: {
    fontSize: 22,
  },
  quickCreateLabel: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  prefsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  prefPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  prefPillActive: {
    borderColor: '#3B82F688',
    backgroundColor: '#3B82F61C',
  },
  prefText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '700',
  },
  restorePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#8B5CF688',
  },
  restoreText: {
    color: '#DDD6FE',
    fontSize: 12,
    fontWeight: '700',
  },
  catCard: {
    backgroundColor: '#111827',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F2937',
    gap: 10,
  },
  catHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  catTitle: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '800',
  },
  catSubtitle: {
    color: '#94A3B8',
    fontSize: 11.5,
    marginTop: 2,
  },
  newCatBtn: {
    backgroundColor: '#3B82F626',
    borderWidth: 1,
    borderColor: '#3B82F688',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  newCatBtnText: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '700',
  },
  catForm: {
    backgroundColor: '#0B101B',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1E293B',
    gap: 10,
  },
  catIconRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  catIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catIconBtnActive: {
    borderColor: '#3B82F6',
    backgroundColor: '#3B82F62A',
  },
  catIconText: {
    fontSize: 17,
  },
  catEmojiCustomInput: {
    width: 66,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#334155',
    color: '#F8FAFC',
    textAlign: 'center',
    fontSize: 13,
    paddingHorizontal: 6,
  },
  catInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  catNameInput: {
    flex: 1,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#F8FAFC',
    fontSize: 13.5,
  },
  catSaveBtn: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  catSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  customCatChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  customCatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 999,
    paddingLeft: 11,
    paddingRight: 6,
    paddingVertical: 5,
  },
  customCatChipText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  customCatRemoveBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customCatRemoveText: {
    color: '#F8FAFC',
    fontSize: 10,
    fontWeight: '800',
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  listTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
  searchInput: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#F8FAFC',
    fontSize: 14,
  },
  emptyCard: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1F2937',
    gap: 8,
  },
  emptyEmoji: {
    fontSize: 32,
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
  },
  listContainer: {
    gap: 10,
  },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
    paddingVertical: 10,
    paddingRight: 10,
    paddingLeft: 0,
    overflow: 'hidden',
    gap: 10,
  },
  colorStripe: {
    width: 5,
    alignSelf: 'stretch',
  },
  emojiBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowEmoji: {
    fontSize: 22,
  },
  rowInfo: {
    flex: 1,
    gap: 3,
  },
  rowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowName: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  sourceTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sourceTagText: {
    fontSize: 9,
    fontWeight: '800',
  },
  rowMeta: {
    color: '#94A3B8',
    fontSize: 11.5,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconAction: {
    height: 32,
    minWidth: 32,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconActionText: {
    color: '#F8FAFC',
    fontSize: 13,
  },
  editAction: {
    backgroundColor: '#3B82F626',
    borderColor: '#3B82F688',
    paddingHorizontal: 10,
  },
  editActionText: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '700',
  },
  deleteAction: {
    backgroundColor: '#EF44441A',
    borderColor: '#EF444455',
  },
  shareCard: {
    backgroundColor: '#111827',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F2937',
    gap: 8,
  },
  shareBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  exportCardBtn: {
    flex: 1,
    backgroundColor: '#3B82F626',
    borderWidth: 1.5,
    borderColor: '#3B82F688',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  importCardBtn: {
    flex: 1,
    backgroundColor: '#22C55E22',
    borderWidth: 1.5,
    borderColor: '#22C55E77',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareBtnText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '800',
  },
  disabledBtn: {
    opacity: 0.6,
  },
});
