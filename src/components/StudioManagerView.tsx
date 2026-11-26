import React, { useMemo, useState } from 'react';
import {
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
} from '../types/sound';
import { formatTimeMs } from './AudioTrimmer';

interface StudioManagerViewProps {
  buttons: SoundButtonItem[];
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
}

const SOURCE_BADGES: Record<string, { label: string; bg: string; fg: string }> = {
  file: { label: 'LOCAL', bg: '#0EA5E926', fg: '#38BDF8' },
  url: { label: 'WEB', bg: '#22C55E26', fg: '#4ADE80' },
  youtube: { label: 'YT/WEB', bg: '#EF444426', fg: '#F87171' },
  preset: { label: 'PRESET', bg: '#8B5CF626', fg: '#C084FC' },
};

export const StudioManagerView: React.FC<StudioManagerViewProps> = ({
  buttons,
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
}) => {
  const [query, setQuery] = useState('');

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of DEFAULT_CATEGORIES) {
      map.set(c.id, `${c.icon} ${c.label}`);
    }
    return map;
  }, []);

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
});
