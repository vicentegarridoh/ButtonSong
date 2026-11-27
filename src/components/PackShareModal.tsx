import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { exportButtonsPack } from '../services/packService';
import { AppTheme } from '../theme/themes';
import { SoundButtonItem, SoundCategory } from '../types/sound';

interface PackShareModalProps {
  visible: boolean;
  buttons: SoundButtonItem[];
  customCategories: SoundCategory[];
  theme: AppTheme;
  onClose: () => void;
}

export const PackShareModal: React.FC<PackShareModalProps> = ({
  visible,
  buttons,
  customCategories,
  theme,
  onClose,
}) => {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [packName, setPackName] = useState('mi_pack_buttonsong');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setPackName('mi_pack_buttonsong');
    const userCreated = buttons.filter((b) => !b.id.startsWith('preset_'));
    const initialList = userCreated.length > 0 ? userCreated : buttons;
    setSelectedIds(new Set(initialList.map((b) => b.id)));
  }, [visible, buttons]);

  const selectedButtons = useMemo(
    () => buttons.filter((b) => selectedIds.has(b.id)),
    [buttons, selectedIds]
  );

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectGroup = (mode: 'custom' | 'all' | 'favorites' | 'none') => {
    if (mode === 'none') {
      setSelectedIds(new Set());
      return;
    }
    if (mode === 'all') {
      setSelectedIds(new Set(buttons.map((b) => b.id)));
      return;
    }
    if (mode === 'favorites') {
      setSelectedIds(
        new Set(buttons.filter((b) => b.isFavorite).map((b) => b.id))
      );
      return;
    }
    setSelectedIds(
      new Set(
        buttons.filter((b) => !b.id.startsWith('preset_')).map((b) => b.id)
      )
    );
  };

  const handleExport = async () => {
    if (selectedButtons.length === 0) {
      if (Platform.OS === 'web') {
        window.alert('Marca al menos un botón para exportar.');
      } else {
        Alert.alert('Nada seleccionado', 'Marca al menos un botón para exportar.');
      }
      return;
    }

    setExporting(true);
    try {
      await exportButtonsPack(packName, selectedButtons, customCategories);
      onClose();
    } catch (err: any) {
      const msg = err?.message || 'No se pudo generar el paquete.';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Error al exportar', msg);
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.sideBtn}>
            <Text style={styles.cancelText}>Cancelar</Text>
          </Pressable>
          <Text style={styles.title}>📤 Exportar paquete</Text>
          <View style={styles.sideBtn} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.subtitle}>
            Genera un único archivo <Text style={styles.codeText}>.bsong.json</Text>{' '}
            con los botones, audios, colores, emojis y categorías que elijas para enviarlo por WhatsApp o Telegram.
          </Text>

          <Text style={styles.label}>Nombre del archivo</Text>
          <TextInput
            value={packName}
            onChangeText={setPackName}
            placeholder="mi_pack_buttonsong"
            placeholderTextColor={theme.colors.textMuted}
            maxLength={32}
            style={styles.input}
          />

          <Text style={styles.label}>Selección rápida</Text>
          <View style={styles.quickRow}>
            <Pressable
              onPress={() => selectGroup('custom')}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText}>Mis creados</Text>
            </Pressable>
            <Pressable
              onPress={() => selectGroup('favorites')}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText}>⭐ Favoritos</Text>
            </Pressable>
            <Pressable
              onPress={() => selectGroup('all')}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText}>Todos</Text>
            </Pressable>
            <Pressable
              onPress={() => selectGroup('none')}
              style={styles.quickChip}
            >
              <Text style={styles.quickChipText}>Ninguno</Text>
            </Pressable>
          </View>

          <Text style={styles.label}>
            Botones a incluir ({selectedButtons.length}/{buttons.length})
          </Text>
          <View style={styles.list}>
            {buttons.map((item) => {
              const checked = selectedIds.has(item.id);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleItem(item.id)}
                  style={[
                    styles.itemRow,
                    checked && {
                      borderColor: item.color,
                      backgroundColor: `${item.color}1C`,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.checkbox,
                      checked && {
                        backgroundColor: item.color,
                        borderColor: item.color,
                      },
                    ]}
                  >
                    {checked && <Text style={styles.checkText}>✓</Text>}
                  </View>
                  <Text style={styles.itemEmoji}>{item.emoji}</Text>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemSource}>
                    {item.id.startsWith('preset_') ? 'PRESET' : 'PROPIO'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={handleExport}
            disabled={exporting || selectedButtons.length === 0}
            style={[
              styles.exportBtn,
              (exporting || selectedButtons.length === 0) && styles.disabledBtn,
            ]}
          >
            {exporting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.exportBtnText}>
                📤 Compartir ({selectedButtons.length}{' '}
                {selectedButtons.length === 1 ? 'botón' : 'botones'})
              </Text>
            )}
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

function createStyles(theme: AppTheme) {
  const { colors } = theme;
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    sideBtn: {
      minWidth: 70,
    },
    cancelText: {
      color: colors.textSecondary,
      fontSize: 15,
      fontWeight: '600',
    },
    title: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '800',
    },
    content: {
      padding: 16,
      paddingBottom: 28,
    },
    subtitle: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 19,
    },
    codeText: {
      color: colors.accent,
      fontWeight: '700',
    },
    label: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
      marginTop: 16,
      marginBottom: 8,
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 11,
      color: colors.text,
      fontSize: 14,
    },
    quickRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    quickChip: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 999,
    },
    quickChipText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '600',
    },
    list: {
      gap: 8,
    },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 10,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '900',
    },
    itemEmoji: {
      fontSize: 20,
    },
    itemName: {
      flex: 1,
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
    },
    itemSource: {
      color: colors.textMuted,
      fontSize: 10,
      fontWeight: '800',
    },
    footer: {
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.bottomBar,
    },
    exportBtn: {
      backgroundColor: colors.accent,
      borderRadius: 14,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disabledBtn: {
      opacity: 0.55,
    },
    exportBtnText: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '800',
    },
  });
}
