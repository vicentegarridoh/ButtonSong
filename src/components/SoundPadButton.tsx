import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SoundButtonItem } from '../types/sound';

interface SoundPadButtonProps {
  item: SoundButtonItem;
  isPlaying: boolean;
  width: number;
  onPlay: (item: SoundButtonItem) => void;
}

function formatDurationMs(ms: number): string {
  const sec = Math.max(0.1, ms / 1000);
  if (sec >= 60) {
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${sec.toFixed(1)}s`;
}

/**
 * Pad táctil limpio para el tablero principal.
 * Diseñado exclusivamente para disparar/reiniciar sonidos sin botones de edición ni ruido visual.
 */
export const SoundPadButton: React.FC<SoundPadButtonProps> = ({
  item,
  isPlaying,
  width,
  onPlay,
}) => {
  const [pressed, setPressed] = useState(false);

  const effectiveDurationMs = Math.max(
    100,
    (item.endMs && item.endMs > item.startMs ? item.endMs : item.durationMs) -
      (item.startMs || 0)
  );

  return (
    <View style={[styles.outerWrapper, { width }]}>
      {/* Zócalo 3D inferior con brillo del color del pad */}
      <View
        style={[
          styles.shadowBase,
          {
            backgroundColor: item.color,
            opacity: isPlaying ? 0.9 : 0.42,
          },
        ]}
      />

      <Pressable
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onPress={() => onPlay(item)}
        style={styles.pressableArea}
      >
        <View
          style={[
            styles.card,
            {
              borderColor: isPlaying ? '#FFFFFF' : `${item.color}CC`,
              backgroundColor: isPlaying ? `${item.color}3D` : '#111827',
              transform: [
                { translateY: pressed ? 4 : 0 },
                { scale: pressed ? 0.98 : 1 },
              ],
            },
          ]}
        >
          {/* Franja superior sutil */}
          <View style={styles.topRow}>
            <View
              style={[
                styles.ledPill,
                {
                  backgroundColor: isPlaying ? '#22C55E26' : '#0B101B',
                  borderColor: isPlaying ? '#4ADE80' : '#1F2937',
                },
              ]}
            >
              <View
                style={[
                  styles.ledDot,
                  {
                    backgroundColor: isPlaying ? '#4ADE80' : item.color,
                  },
                ]}
              />
              {isPlaying && <Text style={styles.liveText}>LIVE</Text>}
            </View>

            <View style={styles.topRightBadges}>
              {item.isFavorite && <Text style={styles.favBadge}>⭐</Text>}
              <View style={styles.durationChip}>
                <Text style={styles.durationText}>
                  {formatDurationMs(effectiveDurationMs)}
                </Text>
              </View>
            </View>
          </View>

          {/* Centro: medallón del emoji y título */}
          <View style={styles.centerContent}>
            <View
              style={[
                styles.emojiMedallion,
                {
                  backgroundColor: isPlaying
                    ? `${item.color}44`
                    : `${item.color}20`,
                  borderColor: `${item.color}55`,
                },
              ]}
            >
              <Text style={styles.emoji}>{item.emoji}</Text>
            </View>
            <Text style={styles.name} numberOfLines={2}>
              {item.name}
            </Text>
          </View>

          {/* Línea inferior luminosa */}
          <View
            style={[
              styles.bottomGlowBar,
              {
                backgroundColor: isPlaying ? '#FFFFFF' : item.color,
                opacity: isPlaying ? 0.95 : 0.55,
              },
            ]}
          />
        </View>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrapper: {
    height: 158,
    position: 'relative',
  },
  shadowBase: {
    position: 'absolute',
    left: 2,
    right: 2,
    top: 7,
    bottom: 0,
    borderRadius: 22,
  },
  pressableArea: {
    flex: 1,
    marginBottom: 6,
  },
  card: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1.8,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ledPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  ledDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  liveText: {
    color: '#4ADE80',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  topRightBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  favBadge: {
    fontSize: 11,
  },
  durationChip: {
    backgroundColor: '#0B101B',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  durationText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '700',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emojiMedallion: {
    width: 54,
    height: 54,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 30,
  },
  name: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 18,
  },
  bottomGlowBar: {
    height: 3,
    width: '38%',
    alignSelf: 'center',
    borderRadius: 999,
  },
});
