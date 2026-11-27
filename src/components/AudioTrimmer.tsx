import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  GestureResponderEvent,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  createAudioPlayer,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { AppTheme } from '../theme/themes';

export const MAX_CLIP_DURATION_MS = 60_000; // Máximo 1 minuto por botón

interface AudioTrimmerProps {
  uri: string;
  accentColor: string;
  theme: AppTheme;
  initialDurationMs?: number;
  startMs: number;
  endMs: number;
  onChangeRange: (startMs: number, endMs: number, totalDurationMs: number) => void;
}

const WAVEFORM_BARS = [
  0.35, 0.55, 0.75, 0.48, 0.9, 0.65, 0.4, 0.82, 0.95, 0.7, 0.5, 0.88,
  0.62, 0.92, 0.78, 0.45, 0.85, 0.98, 0.6, 0.72, 0.52, 0.89, 0.76, 0.42,
  0.68, 0.91, 0.8, 0.58, 0.74, 0.94, 0.64, 0.46, 0.83, 0.67, 0.5, 0.38,
];

export function formatTimeMs(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec % 60).toFixed(1);
  if (mins > 0) {
    return `${mins}:${Number(secs) < 10 ? '0' : ''}${secs}s`;
  }
  return `${secs}s`;
}

export const AudioTrimmer: React.FC<AudioTrimmerProps> = ({
  uri,
  accentColor,
  theme,
  initialDurationMs = 0,
  startMs,
  endMs,
  onChangeRange,
}) => {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [totalDurationMs, setTotalDurationMs] = useState<number>(initialDurationMs);
  const [loadingAudio, setLoadingAudio] = useState<boolean>(true);
  const [isPlayingPreview, setIsPlayingPreview] = useState<boolean>(false);
  const [playheadMs, setPlayheadMs] = useState<number>(startMs);
  const [barWidth, setBarWidth] = useState<number>(300);
  const [touchTarget, setTouchTarget] = useState<'auto' | 'start' | 'end'>('auto');

  const [startInput, setStartInput] = useState<string>((startMs / 1000).toFixed(1));
  const [endInput, setEndInput] = useState<string>((endMs / 1000).toFixed(1));

  const playerRef = useRef<AudioPlayer | null>(null);
  const rangeRef = useRef<{ startMs: number; endMs: number }>({ startMs, endMs });
  const onChangeRangeRef = useRef(onChangeRange);
  const durationInitializedRef = useRef<boolean>(false);
  const previewTokenRef = useRef<number>(0);

  onChangeRangeRef.current = onChangeRange;

  useEffect(() => {
    rangeRef.current = { startMs, endMs };
    setStartInput((startMs / 1000).toFixed(1));
    setEndInput((endMs / 1000).toFixed(1));
  }, [startMs, endMs]);

  useEffect(() => {
    let mounted = true;
    durationInitializedRef.current = false;
    setLoadingAudio(true);
    setIsPlayingPreview(false);

    if (playerRef.current) {
      try {
        playerRef.current.pause();
        playerRef.current.replace(null);
        playerRef.current.remove();
      } catch {}
      playerRef.current = null;
    }

    if (!uri) {
      setLoadingAudio(false);
      return;
    }

    try {
      const player = createAudioPlayer({ uri }, { updateInterval: 30 });
      player.loop = false;
      playerRef.current = player;

      const initializeDuration = (detectedDurationMs: number) => {
        if (!mounted || durationInitializedRef.current) return;
        durationInitializedRef.current = true;
        const safeTotalMs = Math.max(300, detectedDurationMs);
        setTotalDurationMs(safeTotalMs);

        const curStart = rangeRef.current.startMs;
        const curEnd = rangeRef.current.endMs;
        const initStart = Math.min(curStart, Math.max(0, safeTotalMs - 150));
        const rawEnd =
          curEnd > initStart && curEnd <= safeTotalMs ? curEnd : safeTotalMs;
        const initEnd = Math.min(
          rawEnd,
          initStart + MAX_CLIP_DURATION_MS,
          safeTotalMs
        );

        onChangeRangeRef.current(initStart, initEnd, safeTotalMs);
        setPlayheadMs(initStart);
        setLoadingAudio(false);
      };

      const sub = player.addListener(
        'playbackStatusUpdate',
        (status: AudioStatus) => {
          if (!mounted) return;

          if (
            status.isLoaded &&
            status.duration > 0 &&
            !durationInitializedRef.current
          ) {
            initializeDuration(Math.round(status.duration * 1000));
          }

          if (status.isLoaded) {
            const currentMs = Math.round(status.currentTime * 1000);
            if (status.playing) {
              setPlayheadMs(currentMs);
            }

            if (
              status.playing &&
              rangeRef.current.endMs > rangeRef.current.startMs &&
              currentMs >= rangeRef.current.endMs
            ) {
              previewTokenRef.current += 1;
              try {
                player.pause();
              } catch {}
              player.seekTo(rangeRef.current.startMs / 1000).catch(() => {});
              setIsPlayingPreview(false);
              setPlayheadMs(rangeRef.current.startMs);
              return;
            }

            if (status.didJustFinish) {
              previewTokenRef.current += 1;
              try {
                player.pause();
              } catch {}
              player.seekTo(rangeRef.current.startMs / 1000).catch(() => {});
              setIsPlayingPreview(false);
              setPlayheadMs(rangeRef.current.startMs);
            }
          }
        }
      );

      const fallbackTimer = setTimeout(() => {
        if (!mounted || durationInitializedRef.current) return;
        const dSec = player.duration;
        const fallbackMs =
          dSec && dSec > 0
            ? Math.round(dSec * 1000)
            : initialDurationMs || 10000;
        initializeDuration(fallbackMs);
      }, 900);

      return () => {
        mounted = false;
        previewTokenRef.current += 1;
        clearTimeout(fallbackTimer);
        try {
          sub.remove();
        } catch {}
        try {
          player.pause();
        } catch {}
        try {
          player.replace(null);
        } catch {}
        try {
          player.remove();
        } catch {}
        if (playerRef.current === player) {
          playerRef.current = null;
        }
      };
    } catch (err) {
      console.warn('Error cargando audio en recortador:', err);
      if (mounted) {
        if (initialDurationMs > 0) {
          setTotalDurationMs(initialDurationMs);
        }
        setLoadingAudio(false);
      }
      return () => {
        mounted = false;
      };
    }
  }, [uri]);

  const stopPreview = async () => {
    previewTokenRef.current += 1;
    if (!playerRef.current) return;
    try {
      playerRef.current.pause();
      await playerRef.current.seekTo(rangeRef.current.startMs / 1000);
    } catch {}
    setIsPlayingPreview(false);
    setPlayheadMs(rangeRef.current.startMs);
  };

  const togglePreview = async () => {
    if (!playerRef.current) return;

    if (isPlayingPreview) {
      await stopPreview();
      return;
    }

    const token = ++previewTokenRef.current;
    try {
      setIsPlayingPreview(true);
      setPlayheadMs(startMs);
      await playerRef.current.seekTo(startMs / 1000);
      if (previewTokenRef.current !== token || !playerRef.current) return;
      playerRef.current.play();
    } catch (e) {
      console.warn('No se pudo reproducir vista previa:', e);
      setIsPlayingPreview(false);
    }
  };

  const applyRange = (nextStart: number, nextEnd: number) => {
    const maxDur = Math.max(300, totalDurationMs || 5000);
    const minGap = Math.min(150, maxDur);
    const clampedStart = Math.max(0, Math.min(nextStart, maxDur - minGap));
    const maxAllowedEnd = Math.min(maxDur, clampedStart + MAX_CLIP_DURATION_MS);
    const clampedEnd = Math.max(
      clampedStart + minGap,
      Math.min(nextEnd, maxAllowedEnd)
    );

    onChangeRange(Math.round(clampedStart), Math.round(clampedEnd), maxDur);
  };

  const adjustStart = (deltaMs: number) => {
    applyRange(startMs + deltaMs, endMs);
  };

  const adjustEnd = (deltaMs: number) => {
    applyRange(startMs, endMs + deltaMs);
  };

  const resetFullRange = () => {
    const maxDur = Math.max(300, totalDurationMs || 5000);
    onChangeRange(0, Math.min(maxDur, MAX_CLIP_DURATION_MS), maxDur);
  };

  const handleWaveformTouch = (e: GestureResponderEvent) => {
    if (!totalDurationMs || barWidth <= 0) return;
    const x = Math.max(0, Math.min(barWidth, e.nativeEvent.locationX));
    const clickedMs = (x / barWidth) * totalDurationMs;

    if (touchTarget === 'start') {
      applyRange(clickedMs, Math.max(endMs, clickedMs + 150));
    } else if (touchTarget === 'end') {
      applyRange(Math.min(startMs, clickedMs - 150), clickedMs);
    } else {
      const distStart = Math.abs(clickedMs - startMs);
      const distEnd = Math.abs(clickedMs - endMs);
      if (distStart <= distEnd) {
        applyRange(clickedMs, endMs);
      } else {
        applyRange(startMs, clickedMs);
      }
    }
  };

  const handleStartInputBlur = () => {
    const parsed = parseFloat(startInput.replace(',', '.'));
    if (!isNaN(parsed)) {
      applyRange(parsed * 1000, endMs);
    } else {
      setStartInput((startMs / 1000).toFixed(1));
    }
  };

  const handleEndInputBlur = () => {
    const parsed = parseFloat(endInput.replace(',', '.'));
    if (!isNaN(parsed)) {
      applyRange(startMs, parsed * 1000);
    } else {
      setEndInput((endMs / 1000).toFixed(1));
    }
  };

  const onBarLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width);
  };

  const safeTotal = Math.max(1, totalDurationMs);
  const startRatio = Math.max(0, Math.min(1, startMs / safeTotal));
  const endRatio = Math.max(0, Math.min(1, endMs / safeTotal));
  const playheadRatio = Math.max(0, Math.min(1, playheadMs / safeTotal));
  const cutDurationMs = Math.max(0, endMs - startMs);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>✂️ Recortador de audio</Text>
        <View style={[styles.durationBadge, { borderColor: accentColor }]}>
          <Text style={[styles.durationBadgeText, { color: accentColor }]}>
            Recorte: {formatTimeMs(cutDurationMs)}
            {totalDurationMs > MAX_CLIP_DURATION_MS ? ' (máx. 1m)' : ''}
          </Text>
        </View>
      </View>

      {loadingAudio ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={accentColor} size="small" />
          <Text style={styles.loadingText}>Cargando duración del audio...</Text>
        </View>
      ) : (
        <>
          <View style={styles.touchModeRow}>
            <Text style={styles.touchModeLabel}>Al tocar la barra mover:</Text>
            {(['auto', 'start', 'end'] as const).map((mode) => {
              const active = touchTarget === mode;
              const label =
                mode === 'auto' ? 'Auto' : mode === 'start' ? 'Inicio' : 'Fin';
              return (
                <Pressable
                  key={mode}
                  onPress={() => setTouchTarget(mode)}
                  style={[
                    styles.touchModeChip,
                    active && {
                      backgroundColor: accentColor,
                      borderColor: accentColor,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.touchModeChipText,
                      active && { color: '#FFFFFF', fontWeight: '700' },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}

            <Pressable onPress={resetFullRange} style={styles.resetChip}>
              <Text style={styles.resetChipText}>
                {totalDurationMs > MAX_CLIP_DURATION_MS ? 'Máx. 1m' : 'Todo'}
              </Text>
            </Pressable>
          </View>

          <View
            style={styles.waveformWrapper}
            onLayout={onBarLayout}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={handleWaveformTouch}
            onResponderMove={handleWaveformTouch}
          >
            <View
              pointerEvents="none"
              style={[
                styles.selectedRegion,
                {
                  left: `${startRatio * 100}%`,
                  width: `${Math.max(1, (endRatio - startRatio) * 100)}%`,
                  backgroundColor: `${accentColor}28`,
                  borderColor: accentColor,
                },
              ]}
            />

            <View pointerEvents="none" style={styles.barsRow}>
              {WAVEFORM_BARS.map((heightPct, idx) => {
                const posRatio = idx / (WAVEFORM_BARS.length - 1);
                const inRange = posRatio >= startRatio && posRatio <= endRatio;
                return (
                  <View
                    key={idx}
                    style={[
                      styles.waveBar,
                      {
                        height: `${Math.round(heightPct * 78)}%`,
                        backgroundColor: inRange
                          ? accentColor
                          : theme.colors.borderStrong,
                        opacity: inRange ? 1 : 0.45,
                      },
                    ]}
                  />
                );
              })}
            </View>

            {isPlayingPreview && (
              <View
                pointerEvents="none"
                style={[
                  styles.playheadLine,
                  { left: `${playheadRatio * 100}%` },
                ]}
              />
            )}
          </View>

          <View style={styles.timeLabelsRow}>
            <Text style={styles.timeLabel}>Inicio: {formatTimeMs(startMs)}</Text>
            <Text style={styles.timeLabelMuted}>
              Total: {formatTimeMs(totalDurationMs)}
            </Text>
            <Text style={styles.timeLabel}>Fin: {formatTimeMs(endMs)}</Text>
          </View>

          <View style={styles.fineControlsGrid}>
            <View style={styles.fineControlBox}>
              <Text style={styles.fineControlTitle}>🟢 INICIO (seg)</Text>
              <TextInput
                style={styles.secInput}
                keyboardType="decimal-pad"
                value={startInput}
                onChangeText={setStartInput}
                onBlur={handleStartInputBlur}
                selectTextOnFocus
              />
              <View style={styles.stepButtonsRow}>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => adjustStart(-1000)}
                >
                  <Text style={styles.stepBtnText}>-1s</Text>
                </Pressable>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => adjustStart(-100)}
                >
                  <Text style={styles.stepBtnText}>-0.1s</Text>
                </Pressable>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => adjustStart(100)}
                >
                  <Text style={styles.stepBtnText}>+0.1s</Text>
                </Pressable>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => adjustStart(1000)}
                >
                  <Text style={styles.stepBtnText}>+1s</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.fineControlBox}>
              <Text style={styles.fineControlTitle}>🔴 FIN (seg)</Text>
              <TextInput
                style={styles.secInput}
                keyboardType="decimal-pad"
                value={endInput}
                onChangeText={setEndInput}
                onBlur={handleEndInputBlur}
                selectTextOnFocus
              />
              <View style={styles.stepButtonsRow}>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => adjustEnd(-1000)}
                >
                  <Text style={styles.stepBtnText}>-1s</Text>
                </Pressable>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => adjustEnd(-100)}
                >
                  <Text style={styles.stepBtnText}>-0.1s</Text>
                </Pressable>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => adjustEnd(100)}
                >
                  <Text style={styles.stepBtnText}>+0.1s</Text>
                </Pressable>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => adjustEnd(1000)}
                >
                  <Text style={styles.stepBtnText}>+1s</Text>
                </Pressable>
              </View>
            </View>
          </View>

          <Pressable
            onPress={togglePreview}
            style={[
              styles.previewButton,
              {
                backgroundColor: isPlayingPreview ? '#EF4444' : accentColor,
              },
            ]}
          >
            <Text style={styles.previewButtonText}>
              {isPlayingPreview
                ? '⏹ Detener vista previa'
                : `▶ Probar recorte (${formatTimeMs(cutDurationMs)})`}
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );
};

function createStyles(theme: AppTheme) {
  const { colors } = theme;
  return StyleSheet.create({
    container: {
      backgroundColor: colors.surfaceDeep,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 12,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    title: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '700',
    },
    durationBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      borderWidth: 1,
      backgroundColor: colors.surface,
    },
    durationBadgeText: {
      fontSize: 12,
      fontWeight: '700',
    },
    loadingBox: {
      paddingVertical: 28,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    loadingText: {
      color: colors.textSecondary,
      fontSize: 13,
    },
    touchModeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 10,
      flexWrap: 'wrap',
    },
    touchModeLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      marginRight: 2,
    },
    touchModeChip: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      backgroundColor: colors.surfaceAlt,
    },
    touchModeChipText: {
      color: colors.text,
      fontSize: 11,
    },
    resetChip: {
      marginLeft: 'auto',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 999,
      backgroundColor: colors.surfaceAlt,
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    resetChipText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '600',
    },
    waveformWrapper: {
      height: 76,
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      justifyContent: 'center',
      position: 'relative',
    },
    selectedRegion: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      borderLeftWidth: 3,
      borderRightWidth: 3,
    },
    barsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 8,
      height: '100%',
    },
    waveBar: {
      width: 4,
      borderRadius: 2,
    },
    playheadLine: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: 2,
      backgroundColor: colors.text,
    },
    timeLabelsRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 6,
      marginBottom: 12,
    },
    timeLabel: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '600',
    },
    timeLabelMuted: {
      color: colors.textMuted,
      fontSize: 12,
    },
    fineControlsGrid: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 12,
    },
    fineControlBox: {
      flex: 1,
      backgroundColor: colors.surfaceAlt,
      borderRadius: 12,
      padding: 10,
      alignItems: 'center',
    },
    fineControlTitle: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '700',
      marginBottom: 6,
    },
    secInput: {
      width: '100%',
      backgroundColor: colors.surface,
      color: colors.text,
      borderRadius: 8,
      paddingVertical: 6,
      paddingHorizontal: 10,
      textAlign: 'center',
      fontSize: 15,
      fontWeight: '700',
      borderWidth: 1,
      borderColor: colors.borderStrong,
      marginBottom: 8,
    },
    stepButtonsRow: {
      flexDirection: 'row',
      gap: 4,
      width: '100%',
      justifyContent: 'space-between',
    },
    stepBtn: {
      flex: 1,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      paddingVertical: 6,
      borderRadius: 6,
      alignItems: 'center',
    },
    stepBtnText: {
      color: colors.text,
      fontSize: 10,
      fontWeight: '700',
    },
    previewButton: {
      paddingVertical: 12,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewButtonText: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '800',
    },
  });
}
