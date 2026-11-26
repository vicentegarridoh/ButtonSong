import {
  createAudioPlayer,
  preload,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import { SoundButtonItem } from '../types/sound';

const MAX_RAM_PRELOAD_BYTES = 5 * 1024 * 1024; // 5 MB

type ActiveListener = (activeIds: Set<string>) => void;

interface PlayerEntry {
  uri: string;
  player: AudioPlayer;
  subscription: { remove: () => void };
  playToken: number;
  lastPlayStartedAt: number;
  startSec: number;
  endSec?: number;
  expectedDurationMs?: number;
  needsRewind: boolean;
  rewindPromise: Promise<void> | null;
  stopTimer?: ReturnType<typeof setTimeout>;
  safetyTimer?: ReturnType<typeof setTimeout>;
}

/**
 * Motor de reproducción de ButtonSong.
 * - Precarga archivos en RAM y prepara cada AudioPlayer al iniciar.
 * - Garantiza que cada botón se reinicie sin solaparse, sin dispararse dos veces
 *   y sin quedarse mudo por eventos rezagados de fin de pista.
 */
class SoundboardAudioEngine {
  private entries: Map<string, PlayerEntry> = new Map();
  private activeIds: Set<string> = new Set();
  private listeners: Set<ActiveListener> = new Set();
  private initPromise: Promise<void> | null = null;

  init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    }).catch(() => {
      // Algunos entornos (p. ej. web) no requieren configurar el modo de audio nativo
    });
    return this.initPromise;
  }

  subscribe(listener: ActiveListener): () => void {
    this.listeners.add(listener);
    listener(new Set(this.activeIds));
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const snapshot = new Set(this.activeIds);
    this.listeners.forEach((cb) => cb(snapshot));
  }

  private markActive(id: string, isPlaying: boolean): void {
    const had = this.activeIds.has(id);
    if (isPlaying && !had) {
      this.activeIds.add(id);
      this.notify();
    } else if (!isPlaying && had) {
      this.activeIds.delete(id);
      this.notify();
    }
  }

  private clearTimers(entry: PlayerEntry): void {
    if (entry.stopTimer) {
      clearTimeout(entry.stopTimer);
      entry.stopTimer = undefined;
    }
    if (entry.safetyTimer) {
      clearTimeout(entry.safetyTimer);
      entry.safetyTimer = undefined;
    }
  }

  private rewindPausedPlayer(
    id: string,
    entry: PlayerEntry,
    rewindToken: number
  ): void {
    entry.needsRewind = true;
    const p = entry.player
      .seekTo(entry.startSec)
      .then(() => {
        if (entry.playToken === rewindToken && !this.activeIds.has(id)) {
          entry.needsRewind = false;
        }
      })
      .catch(() => {
        if (entry.playToken === rewindToken) {
          entry.needsRewind = true;
        }
      })
      .finally(() => {
        if (entry.rewindPromise === p) {
          entry.rewindPromise = null;
        }
      });
    entry.rewindPromise = p;
  }

  private computeRange(item: SoundButtonItem): {
    startSec: number;
    endSec?: number;
    hasCustomEnd: boolean;
    expectedDurationMs?: number;
  } {
    const startMs = Math.max(0, item.startMs || 0);
    const startSec = startMs / 1000;
    const hasCustomEnd =
      typeof item.endMs === 'number' &&
      item.endMs > startMs &&
      (!item.durationMs || item.endMs < item.durationMs - 30);

    const endSec = hasCustomEnd ? item.endMs! / 1000 : undefined;
    const expectedDurationMs =
      typeof item.endMs === 'number' && item.endMs > startMs
        ? item.endMs - startMs
        : item.durationMs && item.durationMs > startMs
        ? item.durationMs - startMs
        : undefined;

    return { startSec, endSec, hasCustomEnd, expectedDurationMs };
  }

  private shouldPreloadInRam(uri: string): boolean {
    if (!uri || uri.startsWith('data:')) return false;
    if (Platform.OS === 'web') return true;
    try {
      const file = new File(uri);
      if (file.exists && typeof file.size === 'number') {
        return file.size <= MAX_RAM_PRELOAD_BYTES;
      }
    } catch {}
    return false;
  }

  async preloadButtons(buttons: SoundButtonItem[]): Promise<void> {
    await this.init();

    await Promise.all(
      buttons.map(async (btn) => {
        if (!btn.uri) return;
        if (this.shouldPreloadInRam(btn.uri)) {
          await preload({ uri: btn.uri }).catch(() => {});
        }
        const entry = this.getOrCreateEntry(btn);
        if (entry.startSec > 0.01) {
          this.rewindPausedPlayer(btn.id, entry, entry.playToken);
          await entry.rewindPromise;
        }
      })
    );
  }

  private disposeEntry(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    this.entries.delete(id);
    entry.playToken += 1;
    this.clearTimers(entry);
    try {
      entry.subscription.remove();
    } catch {}
    try {
      entry.player.pause();
    } catch {}
    try {
      entry.player.replace(null);
    } catch {}
    try {
      entry.player.remove();
    } catch {}
    this.markActive(id, false);
  }

  private getOrCreateEntry(item: SoundButtonItem): PlayerEntry {
    const { startSec, endSec, expectedDurationMs } = this.computeRange(item);
    const existing = this.entries.get(item.id);
    if (existing && existing.uri === item.uri) {
      existing.startSec = startSec;
      existing.endSec = endSec;
      existing.expectedDurationMs = expectedDurationMs;
      return existing;
    }
    if (existing) {
      this.disposeEntry(item.id);
    }

    const player = createAudioPlayer(
      { uri: item.uri },
      { updateInterval: 40 }
    );
    player.loop = false;

    const entry: PlayerEntry = {
      uri: item.uri,
      player,
      playToken: 0,
      lastPlayStartedAt: 0,
      startSec,
      endSec,
      expectedDurationMs,
      needsRewind: startSec > 0.01,
      rewindPromise: null,
      subscription: { remove: () => {} },
    };

    entry.subscription = player.addListener(
      'playbackStatusUpdate',
      (status: AudioStatus) => {
        const current = this.entries.get(item.id);
        if (!current || current !== entry) return;

        if (status.error) {
          this.stopButton(item.id);
          return;
        }

        if (!this.activeIds.has(item.id)) return;

        if (
          entry.endSec !== undefined &&
          status.playing &&
          status.currentTime >= entry.endSec
        ) {
          this.stopButton(item.id);
          return;
        }

        if (status.didJustFinish) {
          // Ignorar un didJustFinish rezagado si acabamos de reiniciar el botón hace pocos ms
          const elapsedSincePlay = Date.now() - entry.lastPlayStartedAt;
          if (
            elapsedSincePlay < 120 &&
            (!entry.expectedDurationMs || entry.expectedDurationMs >= 180)
          ) {
            return;
          }

          this.clearTimers(entry);
          this.markActive(item.id, false);
          // Pausar antes de rebobinar para evitar que ExoPlayer vuelva a reproducir solo
          try {
            entry.player.pause();
          } catch {}
          this.rewindPausedPlayer(item.id, entry, entry.playToken);
        }
      }
    );

    this.entries.set(item.id, entry);
    return entry;
  }

  stopButton(id: string): void {
    const entry = this.entries.get(id);
    if (entry) {
      const token = ++entry.playToken;
      this.clearTimers(entry);
      try {
        entry.player.pause();
      } catch {}
      this.rewindPausedPlayer(id, entry, token);
    }
    this.markActive(id, false);
  }

  private scheduleEndTimers(
    id: string,
    entry: PlayerEntry,
    token: number,
    hasCustomEnd: boolean,
    expectedDurationMs?: number
  ): void {
    if (hasCustomEnd && expectedDurationMs) {
      entry.stopTimer = setTimeout(() => {
        if (entry.playToken === token) {
          this.stopButton(id);
        }
      }, expectedDurationMs);
    }

    if (expectedDurationMs) {
      entry.safetyTimer = setTimeout(() => {
        if (entry.playToken === token) {
          this.stopButton(id);
        }
      }, expectedDurationMs + 700);
    }
  }

  async playButton(item: SoundButtonItem): Promise<void> {
    if (!item.uri) return;

    if (!this.initPromise) {
      await this.init();
    }

    try {
      const entry = this.getOrCreateEntry(item);
      const token = ++entry.playToken;
      const { startSec, endSec, hasCustomEnd, expectedDurationMs } =
        this.computeRange(item);

      entry.startSec = startSec;
      entry.endSec = endSec;
      entry.expectedDurationMs = expectedDurationMs;

      this.clearTimers(entry);

      const alreadyPlaying = this.activeIds.has(item.id);
      const currentPos =
        typeof entry.player.currentTime === 'number'
          ? entry.player.currentTime
          : 0;
      const atWrongPosition = Math.abs(currentPos - startSec) > 0.08;

      // Si ya estaba rebobinado en startSec y quieto, reproducir al instante sin await seekTo
      if (
        !alreadyPlaying &&
        !entry.needsRewind &&
        !entry.rewindPromise &&
        !atWrongPosition
      ) {
        entry.needsRewind = true;
        entry.lastPlayStartedAt = Date.now();
        this.markActive(item.id, true);
        this.scheduleEndTimers(
          item.id,
          entry,
          token,
          hasCustomEnd,
          expectedDurationMs
        );
        entry.player.play();
        return;
      }

      // Si estaba sonando, rebobinando o fuera de inicio, asegurar seek antes de play()
      this.markActive(item.id, true);

      if (entry.rewindPromise && !alreadyPlaying) {
        await entry.rewindPromise;
        if (entry.playToken !== token) return;
        const posAfterWait =
          typeof entry.player.currentTime === 'number'
            ? entry.player.currentTime
            : 0;
        if (entry.needsRewind || Math.abs(posAfterWait - startSec) > 0.08) {
          await entry.player.seekTo(startSec);
        }
      } else {
        await entry.player.seekTo(startSec);
      }

      if (entry.playToken !== token) return;

      entry.rewindPromise = null;
      entry.needsRewind = true;
      entry.lastPlayStartedAt = Date.now();
      this.scheduleEndTimers(
        item.id,
        entry,
        token,
        hasCustomEnd,
        expectedDurationMs
      );
      entry.player.play();
    } catch (err) {
      console.warn('Error al reproducir botón:', err);
      this.disposeEntry(item.id);
    }
  }

  async stopAll(): Promise<void> {
    const ids = Array.from(this.entries.keys());
    for (const id of ids) {
      this.stopButton(id);
    }
  }

  async removeFromCache(id: string): Promise<void> {
    this.disposeEntry(id);
  }
}

export const audioEngine = new SoundboardAudioEngine();
