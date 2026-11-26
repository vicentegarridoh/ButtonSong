export type SoundSourceType = 'preset' | 'file' | 'url' | 'youtube';

export interface SoundCategory {
  id: string;
  label: string;
  icon: string;
}

export interface SoundButtonItem {
  id: string;
  name: string;
  emoji: string;
  color: string;
  category: string;
  uri: string;
  startMs: number;
  endMs?: number;
  durationMs: number;
  isFavorite: boolean;
  sourceType: SoundSourceType;
  sourceUrl?: string;
  createdAt: number;
}

export const DEFAULT_CATEGORIES: SoundCategory[] = [
  { id: 'all', label: 'Todos', icon: '🎛️' },
  { id: 'favorites', label: 'Favoritos', icon: '⭐' },
  { id: 'memes', label: 'Memes', icon: '😂' },
  { id: 'efectos', label: 'Efectos', icon: '⚡' },
  { id: 'juegos', label: 'Gaming', icon: '🎮' },
  { id: 'custom', label: 'Mis Sonidos', icon: '🎵' },
];

export const EDITABLE_CATEGORIES = DEFAULT_CATEGORIES.filter(
  (c) => c.id !== 'all' && c.id !== 'favorites'
);

export const BUTTON_COLORS = [
  '#EF4444', // Rojo Arcade
  '#F97316', // Naranja Neón
  '#EAB308', // Amarillo Oro
  '#22C55E', // Verde Esmeralda
  '#14B8A6', // Turquesa
  '#06B6D4', // Cian Eléctrico
  '#3B82F6', // Azul Rey
  '#6366F1', // Índigo
  '#8B5CF6', // Violeta Gamer
  '#EC4899', // Rosa Fucsia
];

export const BUTTON_EMOJIS = [
  '🔊', '🚨', '😂', '💀', '🔥', '🥁', '🎺', '🎸',
  '🎮', '🪙', '⚡', '💥', '😱', '🤡', '🎉', '👑',
  '🚀', '🦆', '🐶', '🔔', '🎤', '💣', '🛸', '🏆',
];
