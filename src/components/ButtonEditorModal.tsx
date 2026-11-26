import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { audioEngine } from '../services/audioEngine';
import { copyAudioFileToPermanentStorage } from '../services/storageService';
import {
  BUTTON_COLORS,
  BUTTON_EMOJIS,
  EDITABLE_CATEGORIES,
  SoundButtonItem,
  SoundSourceType,
} from '../types/sound';
import { AudioTrimmer, MAX_CLIP_DURATION_MS } from './AudioTrimmer';

interface ButtonEditorModalProps {
  visible: boolean;
  editingItem: SoundButtonItem | null;
  availablePresets: SoundButtonItem[];
  onSave: (item: SoundButtonItem) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

export const ButtonEditorModal: React.FC<ButtonEditorModalProps> = ({
  visible,
  editingItem,
  availablePresets,
  onSave,
  onDelete,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🔊');
  const [customEmoji, setCustomEmoji] = useState('');
  const [color, setColor] = useState(BUTTON_COLORS[0]);
  const [category, setCategory] = useState('custom');
  const [isFavorite, setIsFavorite] = useState(false);

  const [sourceMode, setSourceMode] = useState<'file' | 'preset'>('file');
  const [sourceType, setSourceType] = useState<SoundSourceType>('file');
  const [audioUri, setAudioUri] = useState('');
  const [pickedFileName, setPickedFileName] = useState('');
  const [startMs, setStartMs] = useState(0);
  const [endMs, setEndMs] = useState(0);
  const [totalDurationMs, setTotalDurationMs] = useState(0);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    audioEngine.stopAll();

    if (editingItem) {
      setName(editingItem.name);
      setEmoji(editingItem.emoji);
      setCustomEmoji(
        BUTTON_EMOJIS.includes(editingItem.emoji) ? '' : editingItem.emoji
      );
      setColor(editingItem.color);
      setCategory(editingItem.category || 'custom');
      setIsFavorite(editingItem.isFavorite);

      const isPreset = editingItem.sourceType === 'preset';
      setSourceMode(isPreset ? 'preset' : 'file');
      setSourceType(editingItem.sourceType);
      setAudioUri(editingItem.uri);
      setPickedFileName(
        isPreset
          ? ''
          : decodeURIComponent(editingItem.uri.split('/').pop() || 'Audio local')
      );
      setStartMs(editingItem.startMs || 0);
      setEndMs(editingItem.endMs || editingItem.durationMs || 0);
      setTotalDurationMs(editingItem.durationMs || 0);

      const matchingPreset = availablePresets.find(
        (p) => p.uri === editingItem.uri
      );
      setSelectedPresetId(matchingPreset?.id || '');
    } else {
      setName('');
      setEmoji('🔊');
      setCustomEmoji('');
      setColor(BUTTON_COLORS[0]);
      setCategory('custom');
      setIsFavorite(false);
      setSourceMode('file');
      setSourceType('file');
      setAudioUri('');
      setPickedFileName('');
      setStartMs(0);
      setEndMs(0);
      setTotalDurationMs(0);
      setSelectedPresetId('');
    }
  }, [visible, editingItem, availablePresets]);

  const handlePickLocalAudio = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'public.audio'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      setAudioUri(asset.uri);
      setSourceType('file');
      setPickedFileName(asset.name || 'Audio seleccionado');
      setSelectedPresetId('');
      setStartMs(0);
      setEndMs(0);
      setTotalDurationMs(0);

      if (!name.trim() && asset.name) {
        const cleanTitle = asset.name.replace(/\.[^/.]+$/, '').slice(0, 32);
        setName(cleanTitle);
      }
    } catch (err) {
      console.warn('Error al elegir archivo:', err);
      if (Platform.OS === 'web') {
        window.alert('No se pudo abrir el selector de archivos.');
      } else {
        Alert.alert('Error', 'No se pudo seleccionar el archivo de audio.');
      }
    }
  };

  const handleSelectPreset = (preset: SoundButtonItem) => {
    setSelectedPresetId(preset.id);
    setAudioUri(preset.uri);
    setSourceType('preset');
    setPickedFileName('');
    setStartMs(0);
    setEndMs(preset.durationMs);
    setTotalDurationMs(preset.durationMs);

    if (!editingItem && !name.trim()) {
      setName(preset.name);
    }
  };

  const handleCustomEmojiChange = (text: string) => {
    setCustomEmoji(text);
    const trimmed = text.trim();
    if (trimmed) {
      const chars = Array.from(trimmed);
      setEmoji(chars[0] || '🔊');
    }
  };

  const handleRangeChange = (
    nextStartMs: number,
    nextEndMs: number,
    detectedTotalMs: number
  ) => {
    setStartMs(nextStartMs);
    setEndMs(nextEndMs);
    setTotalDurationMs(detectedTotalMs);
  };

  const handleSavePress = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      if (Platform.OS === 'web') {
        window.alert('Escribe un nombre para el botón.');
      } else {
        Alert.alert('Falta el nombre', 'Escribe un nombre para identificar el botón.');
      }
      return;
    }

    if (!audioUri) {
      if (Platform.OS === 'web') {
        window.alert('Selecciona un archivo de audio o un sonido preset.');
      } else {
        Alert.alert(
          'Falta el sonido',
          'Elige un archivo de audio local o selecciona un sonido incluido.'
        );
      }
      return;
    }

    setSaving(true);
    try {
      const finalUri =
        sourceType === 'file'
          ? await copyAudioFileToPermanentStorage(audioUri, pickedFileName)
          : audioUri;

      const safeTotal = Math.max(300, totalDurationMs || endMs || 1000);
      const safeStart = Math.max(0, Math.min(startMs, safeTotal - 100));
      const rawEnd =
        endMs > safeStart ? Math.min(endMs, safeTotal) : safeTotal;
      const safeEnd = Math.min(rawEnd, safeStart + MAX_CLIP_DURATION_MS);

      const item: SoundButtonItem = {
        id:
          editingItem?.id ||
          `btn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        emoji: emoji || '🔊',
        color,
        category,
        uri: finalUri,
        startMs: safeStart,
        endMs: safeEnd,
        durationMs: safeTotal,
        isFavorite,
        sourceType,
        sourceUrl: editingItem?.sourceUrl,
        createdAt: editingItem?.createdAt || Date.now(),
      };
      await onSave(item);
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePress = () => {
    if (!editingItem) return;
    if (Platform.OS === 'web') {
      if (window.confirm(`¿Eliminar "${editingItem.name}"?`)) {
        onDelete(editingItem.id);
      }
      return;
    }
    Alert.alert(
      'Eliminar botón',
      `¿Seguro que quieres eliminar "${editingItem.name}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => onDelete(editingItem.id),
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Cabecera */}
          <View style={styles.header}>
            <Pressable onPress={onClose} style={styles.headerSideBtn}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </Pressable>
            <Text style={styles.headerTitle}>
              {editingItem ? 'Editar botón' : 'Nuevo botón'}
            </Text>
            <Pressable
              onPress={handleSavePress}
              disabled={saving}
              style={[styles.saveHeaderBtn, saving && styles.disabledBtn]}
            >
              <Text style={styles.saveHeaderText}>
                {saving ? 'Guardando...' : 'Guardar'}
              </Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Vista previa del botón */}
            <View style={styles.previewSection}>
              <View style={styles.previewOuter}>
                <View
                  style={[styles.previewShadow, { backgroundColor: color }]}
                />
                <View
                  style={[
                    styles.previewCard,
                    {
                      borderColor: color,
                      backgroundColor: `${color}28`,
                    },
                  ]}
                >
                  <Text style={styles.previewEmoji}>{emoji}</Text>
                  <Text style={styles.previewName} numberOfLines={2}>
                    {name.trim() || 'Mi Sonido'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Origen del sonido */}
            <Text style={styles.label}>Origen del sonido</Text>
            <View style={styles.modeTabs}>
              <Pressable
                onPress={() => setSourceMode('file')}
                style={[
                  styles.modeTab,
                  sourceMode === 'file' && {
                    borderColor: color,
                    backgroundColor: `${color}26`,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    sourceMode === 'file' && styles.modeTabTextActive,
                  ]}
                >
                  📁 Audio local
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setSourceMode('preset')}
                style={[
                  styles.modeTab,
                  sourceMode === 'preset' && {
                    borderColor: color,
                    backgroundColor: `${color}26`,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    sourceMode === 'preset' && styles.modeTabTextActive,
                  ]}
                >
                  🎹 Sonido incluido
                </Text>
              </Pressable>
            </View>

            {sourceMode === 'file' ? (
              <View style={styles.pickerBox}>
                <Pressable
                  onPress={handlePickLocalAudio}
                  style={[styles.pickFileBtn, { borderColor: color }]}
                >
                  <Text style={styles.pickFileIcon}>📂</Text>
                  <View style={styles.pickFileTextWrap}>
                    <Text style={styles.pickFileTitle}>
                      {audioUri && sourceType === 'file'
                        ? 'Cambiar archivo de audio'
                        : 'Elegir audio del teléfono'}
                    </Text>
                    <Text style={styles.pickFileSubtitle} numberOfLines={1}>
                      {pickedFileName || 'Formatos: MP3, WAV, M4A, OGG, AAC'}
                    </Text>
                  </View>
                </Pressable>
              </View>
            ) : (
              <View style={styles.presetList}>
                {availablePresets.map((preset) => {
                  const selected =
                    selectedPresetId === preset.id ||
                    (sourceType === 'preset' && audioUri === preset.uri);
                  return (
                    <Pressable
                      key={preset.id}
                      onPress={() => handleSelectPreset(preset)}
                      style={[
                        styles.presetRow,
                        selected && {
                          borderColor: color,
                          backgroundColor: `${color}22`,
                        },
                      ]}
                    >
                      <Text style={styles.presetEmoji}>{preset.emoji}</Text>
                      <Text style={styles.presetName}>{preset.name}</Text>
                      <Text style={styles.presetPlayTag}>
                        {selected ? '✓ Elegido' : 'Elegir'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {/* Recortador de audio cuando ya hay un sonido cargado */}
            {Boolean(audioUri) && (
              <AudioTrimmer
                uri={audioUri}
                accentColor={color}
                initialDurationMs={totalDurationMs}
                startMs={startMs}
                endMs={endMs}
                onChangeRange={handleRangeChange}
              />
            )}

            {/* Nombre */}
            <Text style={styles.label}>Nombre del botón</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Ej. Aplausos, Gol, Meme..."
              placeholderTextColor="#64748B"
              maxLength={32}
              style={styles.input}
            />

            {/* Color */}
            <Text style={styles.label}>Color del botón</Text>
            <View style={styles.colorGrid}>
              {BUTTON_COLORS.map((c) => {
                const selected = c === color;
                return (
                  <Pressable
                    key={c}
                    onPress={() => setColor(c)}
                    style={[
                      styles.colorCircle,
                      { backgroundColor: c },
                      selected && styles.colorCircleSelected,
                    ]}
                  >
                    {selected && <Text style={styles.checkMark}>✓</Text>}
                  </Pressable>
                );
              })}
            </View>

            {/* Emoji */}
            <View style={styles.labelRow}>
              <Text style={styles.label}>Emoji</Text>
              <TextInput
                value={customEmoji}
                onChangeText={handleCustomEmojiChange}
                placeholder="Otro emoji..."
                placeholderTextColor="#64748B"
                maxLength={4}
                style={styles.customEmojiInput}
              />
            </View>
            <View style={styles.emojiGrid}>
              {BUTTON_EMOJIS.map((em) => {
                const selected = em === emoji;
                return (
                  <Pressable
                    key={em}
                    onPress={() => {
                      setEmoji(em);
                      setCustomEmoji('');
                    }}
                    style={[
                      styles.emojiCell,
                      selected && {
                        borderColor: color,
                        backgroundColor: `${color}30`,
                      },
                    ]}
                  >
                    <Text style={styles.emojiCellText}>{em}</Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Categoría y favorito */}
            <Text style={styles.label}>Categoría</Text>
            <View style={styles.chipRow}>
              {EDITABLE_CATEGORIES.map((cat) => {
                const selected = category === cat.id;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategory(cat.id)}
                    style={[
                      styles.catChip,
                      selected && {
                        borderColor: color,
                        backgroundColor: `${color}30`,
                      },
                    ]}
                  >
                    <Text style={styles.catChipText}>
                      {cat.icon} {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={() => setIsFavorite((prev) => !prev)}
              style={[
                styles.favoriteToggle,
                isFavorite && styles.favoriteToggleActive,
              ]}
            >
              <Text style={styles.favoriteToggleText}>
                {isFavorite ? '⭐ Marcado en Favoritos' : '☆ Marcar como Favorito'}
              </Text>
            </Pressable>

            {/* Eliminar botón */}
            {editingItem && (
              <Pressable onPress={handleDeletePress} style={styles.deleteBtn}>
                <Text style={styles.deleteBtnText}>🗑️ Eliminar botón</Text>
              </Pressable>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  headerSideBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  cancelText: {
    color: '#94A3B8',
    fontSize: 15,
    fontWeight: '600',
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '800',
  },
  saveHeaderBtn: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  saveHeaderText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  previewSection: {
    alignItems: 'center',
    marginBottom: 14,
  },
  previewOuter: {
    width: 146,
    height: 120,
    position: 'relative',
  },
  previewShadow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 6,
    bottom: 0,
    borderRadius: 20,
    opacity: 0.5,
  },
  previewCard: {
    flex: 1,
    marginBottom: 6,
    borderRadius: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    gap: 6,
  },
  previewEmoji: {
    fontSize: 32,
  },
  previewName: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  label: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 8,
  },
  modeTabs: {
    flexDirection: 'row',
    gap: 8,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#334155',
    alignItems: 'center',
  },
  modeTabText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
  },
  modeTabTextActive: {
    color: '#F8FAFC',
  },
  pickerBox: {
    marginTop: 10,
  },
  pickFileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
  },
  pickFileIcon: {
    fontSize: 26,
  },
  pickFileTextWrap: {
    flex: 1,
  },
  pickFileTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  pickFileSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  presetList: {
    marginTop: 10,
    gap: 8,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#334155',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  presetEmoji: {
    fontSize: 20,
  },
  presetName: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
  },
  presetPlayTag: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#F8FAFC',
    fontSize: 15,
  },
  customEmojiInput: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    color: '#F8FAFC',
    fontSize: 14,
    width: 120,
    textAlign: 'center',
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorCircleSelected: {
    borderColor: '#FFFFFF',
    transform: [{ scale: 1.08 }],
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emojiCell: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiCellText: {
    fontSize: 22,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#334155',
  },
  catChipText: {
    color: '#E2E8F0',
    fontSize: 13,
    fontWeight: '600',
  },
  favoriteToggle: {
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#1E293B',
    borderWidth: 1.5,
    borderColor: '#334155',
    alignItems: 'center',
  },
  favoriteToggleActive: {
    borderColor: '#EAB308',
    backgroundColor: '#EAB30822',
  },
  favoriteToggleText: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  deleteBtn: {
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 14,
    backgroundColor: '#7F1D1D',
    borderWidth: 1,
    borderColor: '#EF4444',
    alignItems: 'center',
  },
  deleteBtnText: {
    color: '#FEE2E2',
    fontSize: 15,
    fontWeight: '700',
  },
});
