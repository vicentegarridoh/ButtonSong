import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  AppTheme,
  getPastelPadStyle,
  getRetroPadStyle,
} from '../theme/themes';
import { SoundButtonItem } from '../types/sound';

const RETRO_FONT = Platform.select({
  ios: 'Courier-Bold',
  android: 'monospace',
  default: 'monospace',
});

interface SoundPadButtonProps {
  item: SoundButtonItem;
  isPlaying: boolean;
  width: number;
  theme: AppTheme;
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
 * Pad táctil compacto para grilla de 3 columnas en el tablero principal.
 */
export const SoundPadButton: React.FC<SoundPadButtonProps> = ({
  item,
  isPlaying,
  width,
  theme,
  onPlay,
}) => {
  const [pressed, setPressed] = useState(false);
  const { colors } = theme;
  const isLight = theme.id === 'light';
  const isPastel = theme.id === 'pastel';
  const isRetro = theme.id === 'retro';
  const pastel = isPastel ? getPastelPadStyle(item.color) : null;
  const retro = isRetro ? getRetroPadStyle(item.color) : null;

  const effectiveDurationMs = Math.max(
    100,
    (item.endMs && item.endMs > item.startMs ? item.endMs : item.durationMs) -
      (item.startMs || 0)
  );

  if (isRetro && retro) {
    return (
      <View style={[styles.outerWrapper, { width }]}>
        {/* Sombra dura desplazada estilo 8-bit */}
        <View
          style={[
            styles.retroShadowBase,
            { backgroundColor: retro.shadowColor },
          ]}
        />

        <Pressable
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          onPress={() => onPlay(item)}
          style={styles.retroPressableArea}
        >
          <View
            style={[
              styles.retroCard,
              {
                backgroundColor: retro.cardBg,
                borderColor: isPlaying ? '#FACC15' : '#05030A',
                transform: [
                  { translateX: pressed ? 4 : 0 },
                  { translateY: pressed ? 4 : 0 },
                ],
              },
            ]}
          >
            {/* Borde superior pixelado luminoso */}
            <View
              style={[
                styles.retroBevelTop,
                { backgroundColor: retro.bevelColor },
              ]}
            />

            <View style={styles.topRow}>
              <View
                style={[
                  styles.retroLedSquare,
                  {
                    backgroundColor: isPlaying ? '#FACC15' : retro.dotColor,
                    borderColor: '#05030A',
                  },
                ]}
              />

              <View style={styles.topRightBadges}>
                {item.isFavorite && <Text style={styles.favBadge}>⭐</Text>}
                <View
                  style={[
                    styles.retroDurationChip,
                    {
                      backgroundColor: colors.padDurationBg,
                      borderColor: '#05030A',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.retroDurationText,
                      { color: colors.padDurationText },
                    ]}
                  >
                    {formatDurationMs(effectiveDurationMs)}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.retroCenterContent}>
              <Text style={styles.retroEmoji}>{item.emoji}</Text>
              <Text
                style={[styles.retroName, { color: retro.textColor }]}
                numberOfLines={2}
              >
                {item.name}
              </Text>
            </View>

            <View style={styles.retroSpacer} />
          </View>
        </Pressable>
      </View>
    );
  }

  if (isPastel && pastel) {
    return (
      <View style={[styles.outerWrapper, { width }]}>
        {/* Zócalo 3D inferior en tono pastel más profundo */}
        <View
          style={[
            styles.shadowBase,
            {
              backgroundColor: pastel.baseBg,
              opacity: 1,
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
              styles.pastelCard,
              {
                backgroundColor: pastel.cardBg,
                borderColor: isPlaying ? '#FFFFFF' : pastel.borderColor,
                borderWidth: isPlaying ? 2.5 : 1.4,
                transform: [
                  { translateY: pressed ? 4 : 0 },
                  { scale: pressed ? 0.97 : 1 },
                ],
              },
            ]}
          >
            <View style={styles.topRow}>
              <View
                style={[
                  styles.ledDot,
                  {
                    backgroundColor: isPlaying ? '#FFFFFF' : pastel.dotColor,
                  },
                ]}
              />

              <View style={styles.topRightBadges}>
                {item.isFavorite && <Text style={styles.favBadge}>⭐</Text>}
                <View
                  style={[
                    styles.durationChip,
                    {
                      backgroundColor: colors.padDurationBg,
                      borderColor: 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.durationText,
                      { color: colors.padDurationText },
                    ]}
                  >
                    {formatDurationMs(effectiveDurationMs)}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.pastelCenterContent}>
              <Text style={styles.pastelEmoji}>{item.emoji}</Text>
              <Text
                style={[styles.pastelName, { color: pastel.textColor }]}
                numberOfLines={2}
              >
                {item.name}
              </Text>
            </View>

            <View style={styles.pastelSpacer} />
          </View>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.outerWrapper, { width }]}>
      {/* Zócalo 3D inferior con brillo del color del pad */}
      <View
        style={[
          styles.shadowBase,
          {
            backgroundColor: item.color,
            opacity: isPlaying ? 0.9 : isLight ? 0.65 : 0.42,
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
              borderColor: isPlaying
                ? isLight
                  ? item.color
                  : '#FFFFFF'
                : `${item.color}CC`,
              backgroundColor: isPlaying
                ? isLight
                  ? `${item.color}28`
                  : `${item.color}3D`
                : colors.padBg,
              transform: [
                { translateY: pressed ? 4 : 0 },
                { scale: pressed ? 0.97 : 1 },
              ],
            },
          ]}
        >
          {/* Franja superior sutil */}
          <View style={styles.topRow}>
            <View
              style={[
                styles.ledDot,
                {
                  backgroundColor: isPlaying ? '#22C55E' : item.color,
                },
              ]}
            />

            <View style={styles.topRightBadges}>
              {item.isFavorite && <Text style={styles.favBadge}>⭐</Text>}
              <View
                style={[
                  styles.durationChip,
                  {
                    backgroundColor: colors.padDurationBg,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.durationText,
                    { color: colors.padDurationText },
                  ]}
                >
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
            <Text
              style={[styles.name, { color: colors.text }]}
              numberOfLines={2}
            >
              {item.name}
            </Text>
          </View>

          {/* Línea inferior luminosa */}
          <View
            style={[
              styles.bottomGlowBar,
              {
                backgroundColor: isPlaying && !isLight ? '#FFFFFF' : item.color,
                opacity: isPlaying ? 0.95 : 0.6,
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
    height: 132,
    position: 'relative',
  },
  shadowBase: {
    position: 'absolute',
    left: 2,
    right: 2,
    top: 6,
    bottom: 0,
    borderRadius: 18,
  },
  pressableArea: {
    flex: 1,
    marginBottom: 5,
  },
  card: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.6,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 8,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  pastelCard: {
    borderRadius: 18,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ledDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  topRightBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  favBadge: {
    fontSize: 10,
  },
  durationChip: {
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
  },
  durationText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  pastelCenterContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  emojiMedallion: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 25,
  },
  pastelEmoji: {
    fontSize: 38,
    textShadowColor: 'rgba(0, 0, 0, 0.16)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  name: {
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 15,
  },
  pastelName: {
    fontSize: 12.5,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 15,
  },
  pastelSpacer: {
    height: 2,
  },
  bottomGlowBar: {
    height: 3,
    width: '40%',
    alignSelf: 'center',
    borderRadius: 999,
  },
  retroShadowBase: {
    position: 'absolute',
    left: 5,
    right: 0,
    top: 5,
    bottom: 0,
    borderRadius: 2,
  },
  retroPressableArea: {
    flex: 1,
    marginRight: 4,
    marginBottom: 4,
  },
  retroCard: {
    flex: 1,
    borderRadius: 2,
    borderWidth: 2.5,
    paddingHorizontal: 7,
    paddingTop: 7,
    paddingBottom: 7,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  retroBevelTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    opacity: 0.75,
  },
  retroLedSquare: {
    width: 8,
    height: 8,
    borderRadius: 0,
    borderWidth: 1.5,
  },
  retroDurationChip: {
    borderRadius: 2,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderWidth: 1.5,
  },
  retroDurationText: {
    fontSize: 9.5,
    fontWeight: '700',
    fontFamily: RETRO_FONT,
  },
  retroCenterContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  retroEmoji: {
    fontSize: 34,
  },
  retroName: {
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: RETRO_FONT,
    textAlign: 'center',
    lineHeight: 14,
  },
  retroSpacer: {
    height: 2,
  },
});
