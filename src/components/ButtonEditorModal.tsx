import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import * as DocumentPicker from 'expo-document-picker';
import { audioEngine } from '../services/audioEngine';
import {
  copyAudioFileToPermanentStorage,
  deleteLocalAudioIfOwned,
  downloadRemoteAudioToPermanentStorage,
  getSavedServerUrl,
  saveServerUrl,
} from '../services/storageService';
import { AppTheme } from '../theme/themes';
import {
  BUTTON_COLORS,
  BUTTON_EMOJIS,
  SoundButtonItem,
  SoundCategory,
  SoundSourceType,
} from '../types/sound';
import { extractFirstEmoji } from '../utils/emoji';
import { AudioTrimmer, MAX_CLIP_DURATION_MS } from './AudioTrimmer';

interface ButtonEditorModalProps {
  visible: boolean;
  editingItem: SoundButtonItem | null;
  availablePresets: SoundButtonItem[];
  categories: SoundCategory[];
  defaultServerIp: string;
  theme: AppTheme;
  initialSourceMode?: 'file' | 'web' | 'preset';
  onSave: (item: SoundButtonItem) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreateCategory: (
    label: string,
    icon: string
  ) => Promise<SoundCategory | null>;
  onClose: () => void;
}

function isDirectAudioUrl(url: string): boolean {
  const cleanPath = url.trim().split('?')[0].split('#')[0].toLowerCase();
  return /\.(mp3|wav|m4a|ogg|aac|flac|opus)$/.test(cleanPath);
}

function extractNameFromUrl(url: string): string {
  try {
    const cleanPath = url.trim().split('?')[0].split('#')[0];
    const lastSeg = decodeURIComponent(cleanPath.split('/').pop() || '');
    return lastSeg.replace(/\.[^/.]+$/, '').slice(0, 32) || 'Sonido Web';
  } catch {
    return 'Sonido Web';
  }
}

export const ButtonEditorModal: React.FC<ButtonEditorModalProps> = ({
  visible,
  editingItem,
  availablePresets,
  categories,
  defaultServerIp,
  theme,
  initialSourceMode = 'file',
  onSave,
  onDelete,
  onCreateCategory,
  onClose,
}) => {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🔊');
  const [customEmoji, setCustomEmoji] = useState('');
  const [color, setColor] = useState(BUTTON_COLORS[0]);
  const [category, setCategory] = useState('custom');
  const [isFavorite, setIsFavorite] = useState(false);

  const [sourceMode, setSourceMode] = useState<'file' | 'web' | 'preset'>('file');
  const [sourceType, setSourceType] = useState<SoundSourceType>('file');
  const [audioUri, setAudioUri] = useState('');
  const [pickedFileName, setPickedFileName] = useState('');
  const [startMs, setStartMs] = useState(0);
  const [endMs, setEndMs] = useState(0);
  const [totalDurationMs, setTotalDurationMs] = useState(0);
  const [selectedPresetId, setSelectedPresetId] = useState('');

  // Estado para importación desde la Web / YouTube
  const [webUrl, setWebUrl] = useState('');
  const [webJobId, setWebJobId] = useState<string | null>(null);
  const [loadingWeb, setLoadingWeb] = useState(false);
  const [webError, setWebError] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState(`http://${defaultServerIp}:3001`);
  const [serverOnline, setServerOnline] = useState<boolean | null>(null);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [tempOwnedUri, setTempOwnedUri] = useState<string | null>(null);
  const [showInlineCat, setShowInlineCat] = useState(false);
  const [inlineCatName, setInlineCatName] = useState('');
  const [inlineCatIcon, setInlineCatIcon] = useState('');

  const [saving, setSaving] = useState(false);

  const checkServerHealth = async (urlToTest: string) => {
    try {
      const cleanUrl = urlToTest.trim().replace(/\/+$/, '');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${cleanUrl}/api/health`, {
        signal: controller.signal,
      });
      clearTimeout(timeout);
      setServerOnline(res.ok);
    } catch {
      setServerOnline(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    audioEngine.stopAll();
    setWebError(null);
    setLoadingWeb(false);
    setTempOwnedUri(null);
    setWebJobId(null);
    setShowInlineCat(false);
    setInlineCatName('');
    setInlineCatIcon('');

    getSavedServerUrl(defaultServerIp).then((saved) => {
      setServerUrl(saved);
      checkServerHealth(saved);
    });

    if (editingItem) {
      setName(editingItem.name);
      setEmoji(editingItem.emoji);
      setCustomEmoji(
        BUTTON_EMOJIS.includes(editingItem.emoji) ? '' : editingItem.emoji
      );
      setColor(editingItem.color);
      setCategory(editingItem.category || 'custom');
      setIsFavorite(editingItem.isFavorite);

      const mode =
        editingItem.sourceType === 'preset'
          ? 'preset'
          : editingItem.sourceType === 'url' || editingItem.sourceType === 'youtube'
          ? 'web'
          : 'file';

      setSourceMode(mode);
      setSourceType(editingItem.sourceType);
      setAudioUri(editingItem.uri);
      setWebUrl(editingItem.sourceUrl || '');
      setPickedFileName(
        editingItem.sourceType === 'preset'
          ? ''
          : decodeURIComponent(editingItem.uri.split('/').pop() || 'Audio guardado')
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
      setSourceMode(initialSourceMode);
      setSourceType(initialSourceMode === 'preset' ? 'preset' : 'file');
      setAudioUri('');
      setWebUrl('');
      setPickedFileName('');
      setStartMs(0);
      setEndMs(0);
      setTotalDurationMs(0);
      setSelectedPresetId('');
    }
  }, [visible, editingItem, availablePresets, defaultServerIp, initialSourceMode]);

  const cleanupTempDownloadIfUnused = async (nextUri?: string) => {
    if (tempOwnedUri && tempOwnedUri !== nextUri && tempOwnedUri !== editingItem?.uri) {
      await deleteLocalAudioIfOwned(tempOwnedUri);
      setTempOwnedUri(null);
    }
  };

  const handleCancel = async () => {
    await cleanupTempDownloadIfUnused();
    onClose();
  };

  const handleSaveServerConfig = async () => {
    await saveServerUrl(serverUrl);
    await checkServerHealth(serverUrl);
    setShowServerConfig(false);
  };

  const handlePickLocalAudio = async () => {
    setWebError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['audio/*', 'public.audio'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      await cleanupTempDownloadIfUnused(asset.uri);
      setAudioUri(asset.uri);
      setSourceType('file');
      setWebJobId(null);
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

  const handleDownloadDirectUrl = async () => {
    setWebError(null);
    const clean = webUrl.trim();
    if (!/^https?:\/\//i.test(clean)) {
      setWebError('Ingresa un enlace válido que empiece con http:// o https://');
      return;
    }

    setLoadingWeb(true);
    try {
      const localUri = await downloadRemoteAudioToPermanentStorage(clean, 'url');
      await cleanupTempDownloadIfUnused(localUri);
      if (Platform.OS !== 'web') {
        setTempOwnedUri(localUri);
      }

      setAudioUri(localUri);
      setSourceType('url');
      setWebJobId(null);
      setSelectedPresetId('');
      setStartMs(0);
      setEndMs(0);
      setTotalDurationMs(0);

      if (!name.trim()) {
        setName(extractNameFromUrl(clean));
      }
    } catch (err: any) {
      setWebError(
        err?.message ||
          'No se pudo descargar el audio desde ese enlace. Si es un video (como YouTube), usa "Extraer de YouTube / Web".'
      );
    } finally {
      setLoadingWeb(false);
    }
  };

  const handleExtractFromServer = async () => {
    setWebError(null);
    const clean = webUrl.trim();
    if (!/^https?:\/\//i.test(clean)) {
      setWebError('Ingresa un enlace válido de YouTube o web.');
      return;
    }

    setLoadingWeb(true);
    try {
      const cleanBase = serverUrl.trim().replace(/\/+$/, '');
      const res = await fetch(`${cleanBase}/api/extract`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: clean }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo extraer el audio de esa URL.');
      }

      await cleanupTempDownloadIfUnused(data.audioUrl);
      setWebJobId(data.id);
      setAudioUri(data.audioUrl);
      setSourceType('youtube');
      setSelectedPresetId('');

      const detectedMs = Number(data.durationMs || 10000);
      setTotalDurationMs(detectedMs);
      setStartMs(0);
      setEndMs(Math.min(detectedMs, MAX_CLIP_DURATION_MS));
      setServerOnline(true);

      if (!name.trim() && data.title) {
        setName(String(data.title).slice(0, 32));
      }
    } catch (err: any) {
      setServerOnline(false);
      setWebError(
        err?.message ||
          'No se pudo conectar con el servidor auxiliar. Ejecuta "npm run server" en tu PC y verifica la IP.'
      );
    } finally {
      setLoadingWeb(false);
    }
  };

  const handleSelectPreset = async (preset: SoundButtonItem) => {
    setWebError(null);
    await cleanupTempDownloadIfUnused(preset.uri);
    setSelectedPresetId(preset.id);
    setAudioUri(preset.uri);
    setSourceType('preset');
    setWebJobId(null);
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
    const first = extractFirstEmoji(text);
    if (first) {
      setEmoji(first);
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
        window.alert('Selecciona o importa un sonido primero.');
      } else {
        Alert.alert(
          'Falta el sonido',
          'Importa un audio local, descarga un enlace web o elige un sonido incluido.'
        );
      }
      return;
    }

    setSaving(true);
    try {
      const safeTotal = Math.max(300, totalDurationMs || endMs || 1000);
      const safeStart = Math.max(0, Math.min(startMs, safeTotal - 100));
      const rawEnd =
        endMs > safeStart ? Math.min(endMs, safeTotal) : safeTotal;
      const safeEnd = Math.min(rawEnd, safeStart + MAX_CLIP_DURATION_MS);
      const clipDuration = Math.max(150, safeEnd - safeStart);

      let finalUri = audioUri;
      let finalStartMs = safeStart;
      let finalEndMs = safeEnd;
      let finalDurationMs = safeTotal;

      if (sourceType === 'youtube' && webJobId) {
        // Recortar en servidor con FFmpeg (si está disponible) y descargar al almacenamiento offline del teléfono
        const cleanBase = serverUrl.trim().replace(/\/+$/, '');
        let trimmedDownloaded = false;
        try {
          const trimRes = await fetch(`${cleanBase}/api/trim`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: webJobId,
              startMs: safeStart,
              endMs: safeEnd,
            }),
          });
          if (trimRes.ok) {
            const trimData = await trimRes.json();
            finalUri = await downloadRemoteAudioToPermanentStorage(
              trimData.audioUrl,
              'yt'
            );
            finalStartMs = 0;
            finalEndMs = clipDuration;
            finalDurationMs = clipDuration;
            trimmedDownloaded = true;
          }
        } catch {}

        if (!trimmedDownloaded) {
          finalUri = await downloadRemoteAudioToPermanentStorage(audioUri, 'yt');
        }
      } else if (sourceType === 'file') {
        finalUri = await copyAudioFileToPermanentStorage(
          audioUri,
          pickedFileName
        );
      }

      // Este archivo temporal ahora pertenece al botón guardado
      if (tempOwnedUri === finalUri) {
        setTempOwnedUri(null);
      }

      const item: SoundButtonItem = {
        id:
          editingItem?.id ||
          `btn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        emoji: emoji || '🔊',
        color,
        category,
        uri: finalUri,
        startMs: finalStartMs,
        endMs: finalEndMs,
        durationMs: finalDurationMs,
        isFavorite,
        sourceType,
        sourceUrl:
          sourceType === 'url' || sourceType === 'youtube'
            ? webUrl.trim() || editingItem?.sourceUrl
            : undefined,
        createdAt: editingItem?.createdAt || Date.now(),
      };
      await onSave(item);
    } catch (err: any) {
      setWebError(err?.message || 'No se pudo guardar el sonido en el dispositivo.');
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

  const looksLikeDirectAudio = isDirectAudioUrl(webUrl);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleCancel}
    >
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Cabecera */}
          <View style={styles.header}>
            <Pressable onPress={handleCancel} style={styles.headerSideBtn}>
              <Text style={styles.cancelText}>Cancelar</Text>
            </Pressable>
            <Text style={styles.headerTitle}>
              {editingItem ? 'Editar botón' : 'Nuevo botón'}
            </Text>
            <Pressable
              onPress={handleSavePress}
              disabled={saving || loadingWeb}
              style={[
                styles.saveHeaderBtn,
                (saving || loadingWeb) && styles.disabledBtn,
              ]}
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
                onPress={() => {
                  setSourceMode('file');
                  setWebError(null);
                }}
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
                  📁 Local
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setSourceMode('web');
                  setWebError(null);
                }}
                style={[
                  styles.modeTab,
                  sourceMode === 'web' && {
                    borderColor: color,
                    backgroundColor: `${color}26`,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.modeTabText,
                    sourceMode === 'web' && styles.modeTabTextActive,
                  ]}
                >
                  🌐 Web / YT
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setSourceMode('preset');
                  setWebError(null);
                }}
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
                  🎹 Preset
                </Text>
              </Pressable>
            </View>

            {sourceMode === 'file' && (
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
            )}

            {sourceMode === 'web' && (
              <View style={styles.webBox}>
                <Text style={styles.webHint}>
                  Pega un link directo de audio (.mp3, .wav) o un enlace de YouTube/video.
                </Text>
                <TextInput
                  value={webUrl}
                  onChangeText={setWebUrl}
                  placeholder="https://... (.mp3 o enlace de YouTube)"
                  placeholderTextColor="#64748B"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  style={styles.input}
                />

                <View style={styles.webButtonsRow}>
                  <Pressable
                    onPress={handleDownloadDirectUrl}
                    disabled={loadingWeb}
                    style={[
                      styles.webActionBtn,
                      looksLikeDirectAudio && {
                        backgroundColor: color,
                        borderColor: color,
                      },
                      loadingWeb && styles.disabledBtn,
                    ]}
                  >
                    <Text
                      style={[
                        styles.webActionText,
                        looksLikeDirectAudio && { color: '#FFFFFF' },
                      ]}
                    >
                      🔗 Enlace directo
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={handleExtractFromServer}
                    disabled={loadingWeb}
                    style={[
                      styles.webActionBtn,
                      !looksLikeDirectAudio && {
                        backgroundColor: color,
                        borderColor: color,
                      },
                      loadingWeb && styles.disabledBtn,
                    ]}
                  >
                    <Text
                      style={[
                        styles.webActionText,
                        !looksLikeDirectAudio && { color: '#FFFFFF' },
                      ]}
                    >
                      🎬 Extraer (YT / Web)
                    </Text>
                  </Pressable>
                </View>

                {loadingWeb && (
                  <View style={styles.loadingWebRow}>
                    <ActivityIndicator color={color} size="small" />
                    <Text style={styles.loadingWebText}>
                      Descargando y procesando audio...
                    </Text>
                  </View>
                )}

                {webError && (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>⚠️ {webError}</Text>
                  </View>
                )}

                {/* Estado y configuración del servidor extractor */}
                <View style={styles.serverBar}>
                  <View style={styles.serverStatusRow}>
                    <View
                      style={[
                        styles.serverDot,
                        {
                          backgroundColor:
                            serverOnline === true
                              ? '#22C55E'
                              : serverOnline === false
                              ? '#EF4444'
                              : '#EAB308',
                        },
                      ]}
                    />
                    <Text style={styles.serverStatusText}>
                      {serverOnline === true
                        ? 'Servidor extractor conectado'
                        : serverOnline === false
                        ? 'Servidor extractor apagado'
                        : 'Verificando servidor...'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setShowServerConfig((prev) => !prev)}
                  >
                    <Text style={styles.serverConfigLink}>
                      {showServerConfig ? 'Ocultar IP' : '⚙ Configurar IP'}
                    </Text>
                  </Pressable>
                </View>

                {showServerConfig && (
                  <View style={styles.serverConfigBox}>
                    <Text style={styles.serverHelpText}>
                      Para enlaces de YouTube, enciende el servidor en tu PC con{' '}
                      <Text style={styles.codeInline}>npm run server</Text>.
                    </Text>
                    <View style={styles.serverInputRow}>
                      <TextInput
                        value={serverUrl}
                        onChangeText={setServerUrl}
                        placeholder="http://192.168.1.X:3001"
                        placeholderTextColor="#64748B"
                        autoCapitalize="none"
                        autoCorrect={false}
                        style={[styles.input, styles.flex]}
                      />
                      <Pressable
                        onPress={handleSaveServerConfig}
                        style={styles.serverSaveBtn}
                      >
                        <Text style={styles.serverSaveBtnText}>Probar</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
              </View>
            )}

            {sourceMode === 'preset' && (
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
                theme={theme}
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
              {categories.map((cat) => {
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

              <Pressable
                onPress={() => setShowInlineCat((prev) => !prev)}
                style={[styles.catChip, styles.newInlineCatChip]}
              >
                <Text style={styles.newInlineCatChipText}>
                  {showInlineCat ? '✕ Cancelar' : '+ Nueva'}
                </Text>
              </Pressable>
            </View>

            {showInlineCat && (
              <View style={styles.inlineCatBox}>
                <TextInput
                  value={inlineCatIcon}
                  onChangeText={setInlineCatIcon}
                  maxLength={10}
                  style={styles.inlineCatIconInput}
                  placeholder="🏷️"
                  placeholderTextColor="#64748B"
                />
                <TextInput
                  value={inlineCatName}
                  onChangeText={setInlineCatName}
                  maxLength={22}
                  style={[styles.input, styles.flex]}
                  placeholder="Nombre de categoría..."
                  placeholderTextColor="#64748B"
                />
                <Pressable
                  onPress={async () => {
                    const clean = inlineCatName.trim();
                    if (!clean) return;
                    const chosenIcon = extractFirstEmoji(inlineCatIcon) || '🏷️';
                    const created = await onCreateCategory(clean, chosenIcon);
                    if (created) {
                      setCategory(created.id);
                      setInlineCatName('');
                      setInlineCatIcon('');
                      setShowInlineCat(false);
                    }
                  }}
                  style={styles.inlineCatSaveBtn}
                >
                  <Text style={styles.inlineCatSaveText}>Crear</Text>
                </Pressable>
              </View>
            )}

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

function createStyles(theme: AppTheme) {
  const { colors } = theme;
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
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerSideBtn: {
      paddingVertical: 6,
      paddingHorizontal: 4,
    },
    cancelText: {
      color: colors.textSecondary,
      fontSize: 15,
      fontWeight: '600',
    },
    headerTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '800',
    },
    saveHeaderBtn: {
      backgroundColor: colors.accent,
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
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
      textAlign: 'center',
    },
    label: {
      color: colors.text,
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
      paddingHorizontal: 8,
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
    },
    modeTabText: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    modeTabTextActive: {
      color: colors.text,
    },
    pickerBox: {
      marginTop: 10,
    },
    pickFileBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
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
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
    },
    pickFileSubtitle: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 2,
    },
    webBox: {
      marginTop: 10,
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    webHint: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 17,
    },
    webButtonsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    webActionBtn: {
      flex: 1,
      paddingVertical: 11,
      paddingHorizontal: 10,
      borderRadius: 12,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1.5,
      borderColor: colors.borderStrong,
      alignItems: 'center',
    },
    webActionText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
    loadingWebRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 4,
    },
    loadingWebText: {
      color: colors.textSecondary,
      fontSize: 12,
    },
    errorBox: {
      backgroundColor: colors.dangerBg,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      borderRadius: 10,
      padding: 10,
    },
    errorText: {
      color: colors.dangerText,
      fontSize: 12,
      lineHeight: 17,
    },
    serverBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 4,
    },
    serverStatusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    serverDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    serverStatusText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: '600',
    },
    serverConfigLink: {
      color: colors.accent,
      fontSize: 11,
      fontWeight: '700',
    },
    serverConfigBox: {
      backgroundColor: colors.surfaceDeep,
      borderRadius: 12,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      gap: 8,
    },
    serverHelpText: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 16,
    },
    codeInline: {
      color: colors.accent,
      fontWeight: '700',
    },
    serverInputRow: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
    },
    serverSaveBtn: {
      backgroundColor: colors.accent,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 12,
    },
    serverSaveBtnText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '700',
    },
    presetList: {
      marginTop: 10,
      gap: 8,
    },
    presetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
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
      color: colors.text,
      fontSize: 14,
      fontWeight: '600',
    },
    presetPlayTag: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    input: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: colors.text,
      fontSize: 15,
    },
    customEmojiInput: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 6,
      color: colors.text,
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
      borderColor: colors.text,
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
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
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
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    catChipText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '600',
    },
    newInlineCatChip: {
      borderColor: colors.accent,
      backgroundColor: colors.accentSoft,
    },
    newInlineCatChipText: {
      color: colors.accentText,
      fontSize: 13,
      fontWeight: '700',
    },
    inlineCatBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
    },
    inlineCatIconInput: {
      width: 48,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: 12,
      paddingVertical: 11,
      color: colors.text,
      fontSize: 18,
      textAlign: 'center',
    },
    inlineCatSaveBtn: {
      backgroundColor: colors.accent,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 12,
    },
    inlineCatSaveText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },
    favoriteToggle: {
      marginTop: 14,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: 'center',
    },
    favoriteToggleActive: {
      borderColor: '#EAB308',
      backgroundColor: '#EAB30822',
    },
    favoriteToggleText: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
    },
    deleteBtn: {
      marginTop: 24,
      paddingVertical: 14,
      borderRadius: 14,
      backgroundColor: colors.dangerBg,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      alignItems: 'center',
    },
    deleteBtnText: {
      color: colors.dangerText,
      fontSize: 15,
      fontWeight: '700',
    },
  });
}
