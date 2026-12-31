import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  NativeModules,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ButtonEditorModal } from './src/components/ButtonEditorModal';
import { PackShareModal } from './src/components/PackShareModal';
import { SoundPadButton } from './src/components/SoundPadButton';
import { StudioManagerView } from './src/components/StudioManagerView';
import { audioEngine } from './src/services/audioEngine';
import { pickAndImportButtonsPack } from './src/services/packService';
import {
  deleteLocalAudioIfOwned,
  getHapticsEnabled,
  getSavedTheme,
  loadCustomCategories,
  loadSoundButtons,
  saveCustomCategories,
  saveHapticsEnabled,
  saveSoundButtons,
  saveTheme,
} from './src/services/storageService';
import {
  AppTheme,
  AppThemeId,
  getPastelCategoryStyle,
  getThemeById,
} from './src/theme/themes';
import {
  DEFAULT_CATEGORIES,
  EDITABLE_CATEGORIES,
  SoundButtonItem,
  SoundCategory,
} from './src/types/sound';
import { triggerPadHaptic } from './src/utils/haptics';
import { loadPresetSoundButtons } from './src/utils/synthWav';

type ActiveTab = 'board' | 'studio';

const RETRO_FONT = Platform.select({
  ios: 'Courier-Bold',
  android: 'monospace',
  default: 'monospace',
});

function ButtonSongApp() {
  const { width: windowWidth } = useWindowDimensions();
  const [activeTab, setActiveTab] = useState<ActiveTab>('board');
  const [buttons, setButtons] = useState<SoundButtonItem[]>([]);
  const [presets, setPresets] = useState<SoundButtonItem[]>([]);
  const [customCategories, setCustomCategories] = useState<SoundCategory[]>([]);
  const [activeSoundIds, setActiveSoundIds] = useState<Set<string>>(new Set());
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(true);
  const [themeId, setThemeId] = useState<AppThemeId>('pastel');

  const [editorVisible, setEditorVisible] = useState<boolean>(false);
  const [exportModalVisible, setExportModalVisible] = useState<boolean>(false);
  const [importingPack, setImportingPack] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<SoundButtonItem | null>(null);
  const [initialSourceMode, setInitialSourceMode] = useState<
    'file' | 'web' | 'preset'
  >('file');

  const theme = useMemo(() => getThemeById(themeId), [themeId]);
  const styles = useMemo(() => createStyles(theme), [theme]);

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
      const [
        loadedButtons,
        loadedPresets,
        loadedCategories,
        haptics,
        savedTheme,
      ] = await Promise.all([
        loadSoundButtons(),
        loadPresetSoundButtons(),
        loadCustomCategories(),
        getHapticsEnabled(),
        getSavedTheme(),
      ]);
      if (!mounted) return;
      setButtons(loadedButtons);
      setPresets(loadedPresets);
      setCustomCategories(loadedCategories);
      setHapticsEnabled(haptics);
      setThemeId(savedTheme);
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
    triggerPadHaptic(hapticsEnabled);
    audioEngine.playButton(item);
  };

  const handleStopAll = () => {
    audioEngine.stopAll();
  };

  const handleSelectTheme = async (nextThemeId: AppThemeId) => {
    setThemeId(nextThemeId);
    await saveTheme(nextThemeId);
  };

  const handleToggleHaptics = async () => {
    const next = !hapticsEnabled;
    setHapticsEnabled(next);
    if (next) {
      triggerPadHaptic(true);
    }
    await saveHapticsEnabled(next);
  };

  const handleToggleFavorite = async (id: string) => {
    const updated = buttons.map((b) =>
      b.id === id ? { ...b, isFavorite: !b.isFavorite } : b
    );
    setButtons(updated);
    await saveSoundButtons(updated);
  };

  const handleOpenCreate = (mode: 'file' | 'web' | 'preset' = 'file') => {
    setEditingItem(null);
    setInitialSourceMode(mode);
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

  const allFilterCategories = useMemo(
    () => [...DEFAULT_CATEGORIES, ...customCategories],
    [customCategories]
  );

  const editableCategories = useMemo(
    () => [...EDITABLE_CATEGORIES, ...customCategories],
    [customCategories]
  );

  const handleCreateCategory = async (
    label: string,
    icon: string
  ): Promise<SoundCategory | null> => {
    const cleanLabel = label.trim();
    if (!cleanLabel) return null;

    const existing = [...DEFAULT_CATEGORIES, ...customCategories].find(
      (c) => c.label.toLowerCase() === cleanLabel.toLowerCase()
    );
    if (existing) {
      return existing;
    }

    const newCat: SoundCategory = {
      id: `cat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: cleanLabel,
      icon: icon || '🏷️',
    };

    const updated = [...customCategories, newCat];
    setCustomCategories(updated);
    await saveCustomCategories(updated);
    return newCat;
  };

  const handleDeleteCategory = async (id: string) => {
    const updatedCats = customCategories.filter((c) => c.id !== id);
    setCustomCategories(updatedCats);
    await saveCustomCategories(updatedCats);

    if (selectedCategory === id) {
      setSelectedCategory('all');
    }

    const hasAffected = buttons.some((b) => b.category === id);
    if (hasAffected) {
      const updatedButtons = buttons.map((b) =>
        b.category === id ? { ...b, category: 'custom' } : b
      );
      setButtons(updatedButtons);
      await saveSoundButtons(updatedButtons);
    }
  };

  const handleImportPack = async () => {
    setImportingPack(true);
    try {
      const result = await pickAndImportButtonsPack(customCategories, presets);
      if (result.canceled) return;

      if (result.newCategories.length > 0) {
        const updatedCats = [...customCategories, ...result.newCategories];
        setCustomCategories(updatedCats);
        await saveCustomCategories(updatedCats);
      }

      const updatedButtons = [...result.importedButtons, ...buttons];
      setButtons(updatedButtons);
      await saveSoundButtons(updatedButtons);
      audioEngine.preloadButtons(result.importedButtons);

      const catSummary =
        result.newCategories.length > 0
          ? ` y ${result.newCategories.length} categoría(s)`
          : '';
      const msg = `Se importaron ${result.importedButtons.length} botón(es)${catSummary} desde "${result.packName}".`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('¡Paquete importado!', msg);
      }
    } catch (err: any) {
      const msg = err?.message || 'No se pudo importar el paquete.';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Error al importar', msg);
      }
    } finally {
      setImportingPack(false);
    }
  };

  const horizontalPadding = 12;
  const gap = 10;
  const columns = 3;
  const cardWidth = Math.floor(
    (windowWidth - horizontalPadding * 2 - gap * (columns - 1)) / columns
  );
  const activeCount = activeSoundIds.size;

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={['top', 'left', 'right', 'bottom']}
    >
      <StatusBar style={theme.statusBarStyle} />

      {/* Cabecera */}
      <View style={styles.header}>
        <View style={styles.brandBlock}>
          <View style={styles.brandRow}>
            <Text style={styles.title}>
              {activeTab === 'board' ? '🎛️ ButtonSong' : '🛠️ Estudio'}
            </Text>
            {activeCount > 0 && (
              <View style={styles.liveBadge}>
                <View style={styles.liveBadgeDot} />
                <Text style={styles.liveBadgeText}>{activeCount} activo</Text>
              </View>
            )}
          </View>
          <Text style={styles.subtitle}>
            {activeTab === 'board'
              ? `${buttons.length} sonidos • Toca para disparar o reiniciar`
              : 'Crea, recorta y administra tus botones'}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {activeTab === 'board' && (
            <Pressable
              onPress={() => {
                if (searchOpen) {
                  setSearchQuery('');
                }
                setSearchOpen((prev) => !prev);
              }}
              style={[
                styles.iconHeaderBtn,
                searchOpen && styles.iconHeaderBtnActive,
              ]}
            >
              <Text style={styles.iconHeaderText}>🔍</Text>
            </Pressable>
          )}

          <Pressable
            onPress={handleStopAll}
            style={[
              styles.stopAllBtn,
              theme.id === 'pastel' && styles.stopAllBtnPastel,
              theme.id === 'retro' && styles.stopAllBtnRetro,
              activeCount > 0 && styles.stopAllBtnActive,
            ]}
          >
            <Text
              style={[
                styles.stopAllText,
                (activeCount > 0 ||
                  theme.id === 'pastel' ||
                  theme.id === 'retro') &&
                  styles.stopAllTextActive,
              ]}
            >
              ⏹ Detener
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Contenido según la pestaña activa */}
      {activeTab === 'board' ? (
        <View style={styles.flex}>
          {/* Buscador colapsable */}
          {searchOpen && (
            <View style={styles.searchContainer}>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Buscar sonido por nombre o emoji..."
                placeholderTextColor={theme.colors.textMuted}
                autoFocus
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
          )}

          {/* Categorías */}
          <View style={styles.categoriesWrapper}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoriesScroll}
            >
              {allFilterCategories.map((cat, idx) => {
                const active = selectedCategory === cat.id;
                const pastelCat =
                  theme.id === 'pastel'
                    ? getPastelCategoryStyle(cat.id, idx)
                    : null;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setSelectedCategory(cat.id)}
                    style={[
                      styles.categoryPill,
                      pastelCat
                        ? {
                            backgroundColor: pastelCat.bg,
                            borderColor: pastelCat.border,
                            borderWidth: active ? 2 : 1.2,
                            opacity: active ? 1 : 0.85,
                          }
                        : active && styles.categoryPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryText,
                        pastelCat && { color: theme.colors.text },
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

          {/* Grilla pura de reproducción (sin edición en pantalla inicial) */}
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
                <Text style={styles.emptyTitle}>No hay sonidos aquí</Text>
                <Text style={styles.emptySubtitle}>
                  {searchQuery || selectedCategory !== 'all'
                    ? 'Prueba limpiar los filtros o cambiar de categoría.'
                    : 'Ve al apartado Estudio abajo para crear o restaurar tus botones.'}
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
                      onPress={() => setActiveTab('studio')}
                      style={styles.primaryActionBtn}
                    >
                      <Text style={styles.primaryActionText}>Ir a Estudio</Text>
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
                    theme={theme}
                    isPlaying={activeSoundIds.has(item.id)}
                    onPlay={handlePlay}
                  />
                ))}
              </View>
            )}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.flex}>
          <StudioManagerView
            buttons={buttons}
            customCategories={customCategories}
            presetsCount={presets.length}
            activeSoundIds={activeSoundIds}
            hapticsEnabled={hapticsEnabled}
            theme={theme}
            onSelectTheme={handleSelectTheme}
            onToggleHaptics={handleToggleHaptics}
            onCreateNew={handleOpenCreate}
            onEditItem={handleOpenEdit}
            onPlayItem={handlePlay}
            onToggleFavorite={handleToggleFavorite}
            onDeleteItem={handleDeleteButton}
            onRestorePresets={handleRestorePresets}
            onCreateCategory={handleCreateCategory}
            onDeleteCategory={handleDeleteCategory}
            onOpenExport={() => setExportModalVisible(true)}
            onImportPack={handleImportPack}
            importingPack={importingPack}
          />
        </View>
      )}

      {/* Barra de navegación inferior */}
      <View style={styles.bottomBar}>
        <Pressable
          onPress={() => setActiveTab('board')}
          style={[
            styles.bottomTab,
            activeTab === 'board' && styles.bottomTabActive,
          ]}
        >
          <Text style={styles.bottomTabIcon}>🎛️</Text>
          <Text
            style={[
              styles.bottomTabLabel,
              activeTab === 'board' && styles.bottomTabLabelActive,
            ]}
          >
            Tablero
          </Text>
        </Pressable>

        <Pressable
          onPress={() => setActiveTab('studio')}
          style={[
            styles.bottomTab,
            activeTab === 'studio' && styles.bottomTabActive,
          ]}
        >
          <Text style={styles.bottomTabIcon}>🛠️</Text>
          <Text
            style={[
              styles.bottomTabLabel,
              activeTab === 'studio' && styles.bottomTabLabelActive,
            ]}
          >
            Estudio ({buttons.length})
          </Text>
        </Pressable>
      </View>

      <ButtonEditorModal
        visible={editorVisible}
        editingItem={editingItem}
        availablePresets={presets}
        categories={editableCategories}
        defaultServerIp={detectedHostIp}
        theme={theme}
        initialSourceMode={initialSourceMode}
        onSave={handleSaveButton}
        onDelete={handleDeleteButton}
        onCreateCategory={handleCreateCategory}
        onClose={() => {
          setEditorVisible(false);
          setEditingItem(null);
        }}
      />

      <PackShareModal
        visible={exportModalVisible}
        buttons={buttons}
        customCategories={customCategories}
        theme={theme}
        onClose={() => setExportModalVisible(false)}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ButtonSongApp />
    </SafeAreaProvider>
  );
}

function createStyles(theme: AppTheme) {
  const { colors } = theme;
  const isRetro = theme.id === 'retro';
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    flex: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 10,
    },
    brandBlock: {
      flex: 1,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    title: {
      color: colors.text,
      fontSize: 22,
      fontWeight: '900',
      letterSpacing: -0.3,
      fontFamily: isRetro ? RETRO_FONT : undefined,
    },
    liveBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: '#22C55E22',
      borderWidth: 1,
      borderColor: '#4ADE8066',
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: isRetro ? 2 : 999,
    },
    liveBadgeDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#22C55E',
    },
    liveBadgeText: {
      color: '#16A34A',
      fontSize: 10,
      fontWeight: '800',
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 11.5,
      marginTop: 2,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    iconHeaderBtn: {
      width: 38,
      height: 38,
      borderRadius: isRetro ? 2 : 12,
      backgroundColor: colors.surface,
      borderWidth: isRetro ? 2 : 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconHeaderBtnActive: {
      borderColor: isRetro ? '#FACC15' : colors.accent,
      backgroundColor: colors.accentSoft,
    },
    iconHeaderText: {
      fontSize: 16,
    },
    stopAllBtn: {
      paddingHorizontal: 13,
      paddingVertical: 9,
      borderRadius: isRetro ? 2 : 12,
      backgroundColor: colors.surface,
      borderWidth: isRetro ? 2 : 1,
      borderColor: colors.border,
    },
    stopAllBtnPastel: {
      backgroundColor: '#FA7059',
      borderColor: '#E55A44',
      borderRadius: 14,
    },
    stopAllBtnRetro: {
      backgroundColor: '#E11D48',
      borderColor: '#05030A',
      borderWidth: 2,
      borderRadius: 2,
    },
    stopAllBtnActive: {
      backgroundColor: '#EF4444',
      borderColor: isRetro ? '#FACC15' : '#FCA5A5',
    },
    stopAllText: {
      color: colors.textSecondary,
      fontSize: 12.5,
      fontWeight: '800',
      fontFamily: isRetro ? RETRO_FONT : undefined,
    },
    stopAllTextActive: {
      color: '#FFFFFF',
    },
    searchContainer: {
      paddingHorizontal: 16,
      paddingTop: 10,
      position: 'relative',
    },
    searchInput: {
      backgroundColor: colors.surface,
      borderWidth: isRetro ? 2 : 1,
      borderColor: colors.border,
      borderRadius: isRetro ? 2 : 14,
      paddingHorizontal: 14,
      paddingVertical: 10,
      paddingRight: 40,
      color: colors.text,
      fontSize: 14,
      fontFamily: isRetro ? RETRO_FONT : undefined,
    },
    clearSearchBtn: {
      position: 'absolute',
      right: 26,
      top: 19,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: colors.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },
    clearSearchText: {
      color: colors.text,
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
      paddingHorizontal: 13,
      paddingVertical: 7,
      borderRadius: isRetro ? 2 : 999,
      backgroundColor: colors.surface,
      borderWidth: isRetro ? 2 : 1,
      borderColor: colors.border,
    },
    categoryPillActive: {
      backgroundColor: colors.accentSoft,
      borderColor: isRetro ? '#FACC15' : colors.accent,
    },
    categoryText: {
      color: colors.textSecondary,
      fontSize: 12.5,
      fontWeight: '600',
      fontFamily: isRetro ? RETRO_FONT : undefined,
    },
    categoryTextActive: {
      color: colors.text,
      fontWeight: '800',
    },
    gridContainer: {
      paddingTop: 4,
      paddingBottom: 24,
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
      paddingVertical: 52,
      paddingHorizontal: 24,
    },
    emptyEmoji: {
      fontSize: 44,
      marginBottom: 10,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '800',
      marginBottom: 6,
    },
    emptySubtitle: {
      color: colors.textSecondary,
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
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 12,
    },
    secondaryActionText: {
      color: colors.text,
      fontWeight: '700',
    },
    primaryActionBtn: {
      backgroundColor: colors.accent,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 12,
    },
    primaryActionText: {
      color: '#FFFFFF',
      fontWeight: '700',
    },
    bottomBar: {
      flexDirection: 'row',
      backgroundColor: colors.bottomBar,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingHorizontal: 16,
      paddingVertical: 8,
      gap: 10,
    },
    bottomTab: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingVertical: 10,
      borderRadius: theme.id === 'pastel' ? 999 : isRetro ? 2 : 14,
      backgroundColor:
        theme.id === 'pastel' ? colors.surfaceAlt : 'transparent',
      borderWidth: theme.id === 'pastel' ? 1 : isRetro ? 2 : 0,
      borderColor:
        isRetro
          ? colors.border
          : theme.id === 'pastel'
            ? colors.border
            : 'transparent',
    },
    bottomTabActive: {
      backgroundColor:
        theme.id === 'pastel' ? colors.surface : colors.surfaceAlt,
      borderWidth: isRetro ? 2 : 1,
      borderColor: isRetro ? '#FACC15' : colors.borderStrong,
    },
    bottomTabIcon: {
      fontSize: 16,
    },
    bottomTabLabel: {
      color: colors.textSecondary,
      fontSize: 13.5,
      fontWeight: '700',
      fontFamily: isRetro ? RETRO_FONT : undefined,
    },
    bottomTabLabelActive: {
      color: colors.text,
      fontWeight: '800',
    },
  });
}
