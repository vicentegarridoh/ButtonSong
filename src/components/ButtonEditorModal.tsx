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
import { audioEngine } from '../services/audioEngine';
import {
  BUTTON_COLORS,
  BUTTON_EMOJIS,
  EDITABLE_CATEGORIES,
  SoundButtonItem,
} from '../types/sound';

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
  const [selectedPresetId, setSelectedPresetId] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;

    if (editingItem) {
      setName(editingItem.name);
      setEmoji(editingItem.emoji);
      setCustomEmoji(
        BUTTON_EMOJIS.includes(editingItem.emoji) ? '' : editingItem.emoji
      );
      setColor(editingItem.color);
      setCategory(editingItem.category || 'custom');
      setIsFavorite(editingItem.isFavorite);
      const matchingPreset = availablePresets.find(
        (p) => p.uri === editingItem.uri
      );
      setSelectedPresetId(matchingPreset?.id || '');
    } else {
      const firstPreset = availablePresets[0];
      setName('');
      setEmoji('🔊');
      setCustomEmoji('');
      setColor(BUTTON_COLORS[0]);
      setCategory('custom');
      setIsFavorite(false);
      setSelectedPresetId(firstPreset?.id || '');
    }
  }, [visible, editingItem, availablePresets]);

  const activePreset = availablePresets.find((p) => p.id === selectedPresetId);

  const handleSelectPreset = (preset: SoundButtonItem) => {
    setSelectedPresetId(preset.id);
    if (!editingItem && !name.trim()) {
      setName(preset.name);
    }
    audioEngine.playButton(preset);
  };

  const handleCustomEmojiChange = (text: string) => {
    setCustomEmoji(text);
    const trimmed = text.trim();
    if (trimmed) {
      // Tomar el primer grafema / emoji ingresado
      const chars = Array.from(trimmed);
      setEmoji(chars[0] || '🔊');
    }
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

    const chosenUri = editingItem
      ? activePreset?.uri || editingItem.uri
      : activePreset?.uri || '';

    if (!chosenUri) {
      if (Platform.OS === 'web') {
        window.alert('Selecciona un sonido base para el botón.');
      } else {
        Alert.alert('Falta el sonido', 'Selecciona un sonido base para este botón.');
      }
      return;
    }

    setSaving(true);
    try {
      const item: SoundButtonItem = {
        id: editingItem?.id || `btn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        emoji: emoji || '🔊',
        color,
        category,
        uri: chosenUri,
        startMs: editingItem ? editingItem.startMs : 0,
        endMs: activePreset ? activePreset.durationMs : editingItem?.endMs,
        durationMs: activePreset
          ? activePreset.durationMs
          : editingItem?.durationMs || 1000,
        isFavorite,
        sourceType: editingItem?.sourceType || 'preset',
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

            {/* Selector de sonido base (se ampliará en Hito 3 y 4 con locales/web/recorte) */}
            <Text style={styles.label}>Sonido base (toca para probar)</Text>
            <View style={styles.presetList}>
              {availablePresets.map((preset) => {
                const selected = selectedPresetId === preset.id;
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
                      {selected ? '✓ Elegido' : '▶ Probar'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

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
    marginBottom: 18,
  },
  previewOuter: {
    width: 150,
    height: 126,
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
    fontSize: 34,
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
    marginTop: 12,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 8,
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
  presetList: {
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
