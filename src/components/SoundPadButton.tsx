import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SoundButtonItem } from '../types/sound';

interface SoundPadButtonProps {
  item: SoundButtonItem;
  isPlaying: boolean;
  width: number;
  onPlay: (item: SoundButtonItem) => void;
  onToggleFavorite: (id: string) => void;
  onEdit: (item: SoundButtonItem) => void;
}

function formatDurationMs(ms: number): string {
  const sec = Math.max(0.1, ms / 1000);
  return `${sec.toFixed(1)}s`;
}

export const SoundPadButton: React.FC<SoundPadButtonProps> = ({
  item,
  isPlaying,
  width,
  onPlay,
  onToggleFavorite,
  onEdit,
}) => {
  const [pressed, setPressed] = useState(false);

  const effectiveDurationMs = Math.max(
    100,
    (item.endMs && item.endMs > item.startMs ? item.endMs : item.durationMs) -
      (item.startMs || 0)
  );

  return (
    <View style={[styles.outerWrapper, { width }]}>
      {/* Base 3D inferior estilo pad arcade */}
      <View
        style={[
          styles.shadowBase,
          {
            backgroundColor: item.color,
            opacity: isPlaying ? 0.8 : 0.45,
          },
        ]}
      />

      {/* El Pressable mantiene su área táctil fija; la animación se aplica al View interior */}
      <Pressable
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onPress={() => onPlay(item)}
        onLongPress={() => onEdit(item)}
        delayLongPress={650}
        style={styles.pressableArea}
      >
        <View
          style={[
            styles.card,
            {
              borderColor: isPlaying ? '#FFFFFF' : item.color,
              backgroundColor: isPlaying ? `${item.color}42` : '#1E293B',
              transform: [{ translateY: pressed ? 5 : 0 }],
            },
          ]}
        >
          <View style={styles.topRow}>
            <Pressable
              hitSlop={4}
              onPress={(e) => {
                e.stopPropagation();
                onToggleFavorite(item.id);
              }}
              style={styles.iconBtn}
            >
              <Text style={styles.iconText}>
                {item.isFavorite ? '⭐' : '☆'}
              </Text>
            </Pressable>

            <Text style={styles.durationText}>
              {formatDurationMs(effectiveDurationMs)}
            </Text>

            <Pressable
              hitSlop={4}
              onPress={(e) => {
                e.stopPropagation();
                onEdit(item);
              }}
              style={styles.iconBtn}
            >
              <Text style={styles.iconText}>✏️</Text>
            </Pressable>
          </View>

          <View style={styles.centerContent}>
            <Text style={styles.emoji}>{item.emoji}</Text>
            <Text style={styles.name} numberOfLines={2}>
              {item.name}
            </Text>
          </View>

          <View style={styles.bottomRow}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: isPlaying ? '#4ADE80' : `${item.color}99`,
                },
              ]}
            />
            <Text
              style={[
                styles.playingBadge,
                { color: isPlaying ? '#FFFFFF' : '#94A3B8' },
              ]}
            >
              {isPlaying ? 'SONANDO' : 'TOCAR'}
            </Text>
          </View>
        </View>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrapper: {
    height: 152,
    position: 'relative',
  },
  shadowBase: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 6,
    bottom: 0,
    borderRadius: 20,
  },
  pressableArea: {
    flex: 1,
    marginBottom: 6,
  },
  card: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 2,
    paddingHorizontal: 10,
    paddingVertical: 10,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: '#0F172A88',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 13,
  },
  durationText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '700',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  emoji: {
    fontSize: 34,
  },
  name: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  playingBadge: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
});
