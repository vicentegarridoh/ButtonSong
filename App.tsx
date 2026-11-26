import React, { useEffect, useMemo, useState } from 'react';
import {
  NativeModules,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ButtonEditorModal } from './src/components/ButtonEditorModal';
import { SoundPadButton } from './src/components/SoundPadButton';
import { audioEngine } from './src/services/audioEngine';
import {
  deleteLocalAudioIfOwned,
  loadSoundButtons,
  saveSoundButtons,
} from './src/services/storageService';
import { DEFAULT_CATEGORIES, SoundButtonItem } from './src/types/sound';
import { loadPresetSoundButtons } from './src/utils/synthWav';

export default function App() {
  const { width: windowWidth } = useWindowDimensions();
  const [buttons, setButtons] = useState<SoundButtonItem[]>([]);
  const [presets, setPresets] = useState<SoundButtonItem[]>([]);
  const [activeSoundIds, setActiveSoundIds] = useState<Set<string>>(new Set());
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editorVisible, setEditorVisible] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<SoundButtonItem | null>(null);

  const detectedHostIp = useMemo(() => {
    try {
      const scriptURL: string | undefined =
        NativeModules?.SourceCode?.scriptURL;
      if (scriptURL) {
        const match = scriptURL.match(/https?:\/\/([^/:]+)/);
        if (match && match[1]) return match[1];
      }
      if (
        typeof window !== 'undefined' &&
        window.location &&
        window.location.hostname
      ) {
        return window.location.hostname;
      }
    } catch {}
    return 'localhost';
  }, []);

  useEffect(() => {
    audioEngine.init();
    const unsubscribe = audioEngine.subscribe((ids) => {
      setActiveSoundIds(ids);
    });

    let mounted = true;
    (async () => {
      const loadedButtons = await loadSoundButtons();
      const loadedPresets = await loadPresetSoundButtons();
      if (!mounted) return;
      setButtons(loadedButtons);
      setPresets(loadedPresets);
      audioEngine.preloadButtons(loadedButtons);
    })();

    return () => {
      mounted = false;
      unsubscribe();
      audioEngine.stopAll();
    };
  }, []);

  const filteredButtons = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return buttons.filter((item) => {
      if (selectedCategory === 'favorites' && !item.isFavorite) {
        return false;
      }
      if (
        selectedCategory !== 'all' &&
        selectedCategory !== 'favorites' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (query) {
        const matchName = item.name.toLowerCase().includes(query);
        const matchEmoji = item.emoji.includes(query);
        return matchName || matchEmoji;
      }
      return true;
    });
  }, [buttons, selectedCategory, searchQuery]);

  const handlePlay = (item: SoundButtonItem) => {
    audioEngine.playButton(item);
  };

  const handleStopAll = () => {
    audioEngine.stopAll();
  };

  const handleToggleFavorite = async (id: string) => {
    const updated = buttons.map((b) =>
      b.id === id ? { ...b, isFavorite: !b.isFavorite } : b
    );
    setButtons(updated);
    await saveSoundButtons(updated);
  };

  const handleOpenCreate = () => {
    setEditingItem(null);
    setEditorVisible(true);
  };

  const handleOpenEdit = (item: SoundButtonItem) => {
    setEditingItem(item);
    setEditorVisible(true);
  };

  const handleSaveButton = async (savedItem: SoundButtonItem) => {
    const previous = buttons.find((b) => b.id === savedItem.id);
    await audioEngine.removeFromCache(savedItem.id);

    const exists = Boolean(previous);
    const updated = exists
      ? buttons.map((b) => (b.id === savedItem.id ? savedItem : b))
      : [savedItem, ...buttons];

    if (
      previous &&
      previous.uri !== savedItem.uri &&
      !updated.some((b) => b.uri === previous.uri)
    ) {
      await deleteLocalAudioIfOwned(previous.uri);
    }

    setButtons(updated);
    await saveSoundButtons(updated);
    audioEngine.preloadButtons([savedItem]);

    setEditorVisible(false);
    setEditingItem(null);
  };

  const handleDeleteButton = async (id: string) => {
    const target = buttons.find((b) => b.id === id);
    await audioEngine.removeFromCache(id);

    const updated = buttons.filter((b) => b.id !== id);
    if (target && !updated.some((b) => b.uri === target.uri)) {
      await deleteLocalAudioIfOwned(target.uri);
    }

    setButtons(updated);
    await saveSoundButtons(updated);

    setEditorVisible(false);
    setEditingItem(null);
  };

  const handleRestorePresets = async () => {
    const existingIds = new Set(buttons.map((b) => b.id));
    const missing = presets.filter((p) => !existingIds.has(p.id));
    if (missing.length === 0) return;

    const updated = [...buttons, ...missing];
    setButtons(updated);
    await saveSoundButtons(updated);
    audioEngine.preloadButtons(missing);
  };

  const horizontalPadding = 16;
  const gap = 12;
  const columns = windowWidth >= 820 ? 4 : windowWidth >= 560 ? 3 : 2;
  const cardWidth = Math.floor(
    (windowWidth - horizontalPadding * 2 - gap * (columns - 1)) / columns
  );
  const activeCount = activeSoundIds.size;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />

      {/* Cabecera */}
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>🎛️ ButtonSong</Text>
          <Text style={styles.subtitle}>
            Mantén pulsado o toca ✏️ para personalizar
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable onPress={handleOpenCreate} style={styles.addBtn}>
            <Text style={styles.addBtnText}>+ Nuevo</Text>
          </Pressable>

          <Pressable
            onPress={handleStopAll}
            style={[
              styles.stopAllBtn,
              activeCount > 0 && styles.stopAllBtnActive,
            ]}
          >
            <Text
              style={[
                styles.stopAllText,
                activeCount > 0 && styles.stopAllTextActive,
              ]}
            >
              ⏹{activeCount > 0 ? ` (${activeCount})` : ''}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Buscador */}
      <View style={styles.searchContainer}>
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="🔍 Buscar sonido por nombre o emoji..."
          placeholderTextColor="#64748B"
          style={styles.searchInput}
        />
        {searchQuery.length > 0 && (
          <Pressable
            onPress={() => setSearchQuery('')}
            style={styles.clearSearchBtn}
          >
            <Text style={styles.clearSearchText}>✕</Text>
          </Pressable>
        )}
      </View>

      {/* Categorías */}
      <View style={styles.categoriesWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesScroll}
        >
          {DEFAULT_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                style={[
                  styles.categoryPill,
                  active && styles.categoryPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.categoryText,
                    active && styles.categoryTextActive,
                  ]}
                >
                  {cat.icon} {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Grilla de botones */}
      <ScrollView
        contentContainerStyle={[
          styles.gridContainer,
          { paddingHorizontal: horizontalPadding, gap },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {filteredButtons.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyEmoji}>🔇</Text>
            <Text style={styles.emptyTitle}>No hay botones aquí</Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery || selectedCategory !== 'all'
                ? 'Prueba limpiar los filtros o buscar otro término.'
                : 'Crea un botón nuevo o restaura los sonidos iniciales.'}
            </Text>
            <View style={styles.emptyActions}>
              {(searchQuery || selectedCategory !== 'all') && (
                <Pressable
                  onPress={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                  }}
                  style={styles.secondaryActionBtn}
                >
                  <Text style={styles.secondaryActionText}>Ver todos</Text>
                </Pressable>
              )}
              {buttons.length === 0 && (
                <Pressable
                  onPress={handleRestorePresets}
                  style={styles.primaryActionBtn}
                >
                  <Text style={styles.primaryActionText}>
                    Restaurar presets
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        ) : (
          <View style={[styles.grid, { gap }]}>
            {filteredButtons.map((item) => (
              <SoundPadButton
                key={item.id}
                item={item}
                width={cardWidth}
                isPlaying={activeSoundIds.has(item.id)}
                onPlay={handlePlay}
                onToggleFavorite={handleToggleFavorite}
                onEdit={handleOpenEdit}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ButtonEditorModal
        visible={editorVisible}
        editingItem={editingItem}
        availablePresets={presets}
        defaultServerIp={detectedHostIp}
        onSave={handleSaveButton}
        onDelete={handleDeleteButton}
        onClose={() => {
          setEditorVisible(false);
          setEditingItem(null);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingTop: Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 0 : 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
  },
  subtitle: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addBtn: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  stopAllBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  stopAllBtnActive: {
    backgroundColor: '#EF4444',
    borderColor: '#FCA5A5',
  },
  stopAllText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
  },
  stopAllTextActive: {
    color: '#FFFFFF',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    position: 'relative',
  },
  searchInput: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    paddingRight: 40,
    color: '#F8FAFC',
    fontSize: 14,
  },
  clearSearchBtn: {
    position: 'absolute',
    right: 26,
    top: 20,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearSearchText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  categoriesWrapper: {
    paddingVertical: 10,
  },
  categoriesScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  categoryPillActive: {
    backgroundColor: '#3B82F62E',
    borderColor: '#3B82F6',
  },
  categoryText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  categoryTextActive: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  gridContainer: {
    paddingTop: 6,
    paddingBottom: 32,
    flexGrow: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyEmoji: {
    fontSize: 44,
    marginBottom: 10,
  },
  emptyTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySubtitle: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  secondaryActionBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  secondaryActionText: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  primaryActionBtn: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
