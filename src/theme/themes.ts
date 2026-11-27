export type AppThemeId = 'dark' | 'light' | 'pastel';

export interface AppTheme {
  id: AppThemeId;
  label: string;
  icon: string;
  statusBarStyle: 'light' | 'dark';
  colors: {
    bg: string;
    surface: string;
    surfaceAlt: string;
    surfaceDeep: string;
    border: string;
    borderStrong: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    bottomBar: string;
    accent: string;
    accentSoft: string;
    accentText: string;
    padBg: string;
    padDurationBg: string;
    padDurationText: string;
    dangerBg: string;
    dangerText: string;
    dangerBorder: string;
  };
}

export interface PastelPadPalette {
  cardBg: string;
  baseBg: string;
  borderColor: string;
  textColor: string;
  dotColor: string;
}

const PASTEL_PAD_MAP: Record<string, PastelPadPalette> = {
  '#EF4444': {
    cardBg: '#F67563',
    baseBg: '#D44F3E',
    borderColor: '#DE5B4A',
    textColor: '#FFFFFF',
    dotColor: '#B53829',
  },
  '#F97316': {
    cardBg: '#FCA356',
    baseBg: '#DA7C2E',
    borderColor: '#E58A3C',
    textColor: '#FFFFFF',
    dotColor: '#B85C16',
  },
  '#EAB308': {
    cardBg: '#FBE067',
    baseBg: '#D3B334',
    borderColor: '#E2C344',
    textColor: '#1E293B',
    dotColor: '#B5961C',
  },
  '#22C55E': {
    cardBg: '#6EC87A',
    baseBg: '#46A052',
    borderColor: '#54B161',
    textColor: '#FFFFFF',
    dotColor: '#2F7D3A',
  },
  '#14B8A6': {
    cardBg: '#4ECAC0',
    baseBg: '#2D9E95',
    borderColor: '#3BB1A7',
    textColor: '#FFFFFF',
    dotColor: '#1F7B74',
  },
  '#06B6D4': {
    cardBg: '#50C7CA',
    baseBg: '#2E9EA1',
    borderColor: '#3BAFB3',
    textColor: '#FFFFFF',
    dotColor: '#207D80',
  },
  '#3B82F6': {
    cardBg: '#67A6EB',
    baseBg: '#3E7BC0',
    borderColor: '#4E8CD2',
    textColor: '#FFFFFF',
    dotColor: '#2A5E9E',
  },
  '#6366F1': {
    cardBg: '#8E8FF4',
    baseBg: '#6162C9',
    borderColor: '#7374DC',
    textColor: '#FFFFFF',
    dotColor: '#4748AA',
  },
  '#8B5CF6': {
    cardBg: '#AF75D8',
    baseBg: '#844CAD',
    borderColor: '#975EC0',
    textColor: '#FFFFFF',
    dotColor: '#66348C',
  },
  '#EC4899': {
    cardBg: '#EE6294',
    baseBg: '#C43D6E',
    borderColor: '#D64C7E',
    textColor: '#FFFFFF',
    dotColor: '#9E2954',
  },
};

export function getPastelPadStyle(hexColor: string): PastelPadPalette {
  const key = hexColor.toUpperCase();
  if (PASTEL_PAD_MAP[key]) {
    return PASTEL_PAD_MAP[key];
  }
  return {
    cardBg: hexColor,
    baseBg: hexColor,
    borderColor: hexColor,
    textColor: '#FFFFFF',
    dotColor: '#00000044',
  };
}

const PASTEL_CATEGORY_BY_ID: Record<string, { bg: string; border: string }> = {
  all: { bg: '#CBE3FF', border: '#7EB3F5' },
  favorites: { bg: '#FDEA9D', border: '#E3C04C' },
  memes: { bg: '#FBD2A5', border: '#E49F57' },
  efectos: { bg: '#DFC5FB', border: '#B284E8' },
  juegos: { bg: '#C6F2D0', border: '#6EC888' },
  custom: { bg: '#FBCFE8', border: '#E889B8' },
};

const PASTEL_CATEGORY_CYCLE = [
  { bg: '#CBE3FF', border: '#7EB3F5' },
  { bg: '#FDEA9D', border: '#E3C04C' },
  { bg: '#FBD2A5', border: '#E49F57' },
  { bg: '#DFC5FB', border: '#B284E8' },
  { bg: '#C6F2D0', border: '#6EC888' },
  { bg: '#FBCFE8', border: '#E889B8' },
];

export function getPastelCategoryStyle(
  catId: string,
  index: number
): { bg: string; border: string } {
  if (PASTEL_CATEGORY_BY_ID[catId]) {
    return PASTEL_CATEGORY_BY_ID[catId];
  }
  return PASTEL_CATEGORY_CYCLE[index % PASTEL_CATEGORY_CYCLE.length];
}

export const THEMES: Record<AppThemeId, AppTheme> = {
  dark: {
    id: 'dark',
    label: 'Oscuro',
    icon: '🌙',
    statusBarStyle: 'light',
    colors: {
      bg: '#080C14',
      surface: '#111827',
      surfaceAlt: '#1E293B',
      surfaceDeep: '#0B101B',
      border: '#1F2937',
      borderStrong: '#334155',
      text: '#F8FAFC',
      textSecondary: '#94A3B8',
      textMuted: '#64748B',
      bottomBar: '#0D131F',
      accent: '#3B82F6',
      accentSoft: '#3B82F62A',
      accentText: '#93C5FD',
      padBg: '#111827',
      padDurationBg: '#0B101B',
      padDurationText: '#CBD5E1',
      dangerBg: '#7F1D1D',
      dangerText: '#FEE2E2',
      dangerBorder: '#EF4444',
    },
  },
  light: {
    id: 'light',
    label: 'Claro',
    icon: '☀️',
    statusBarStyle: 'dark',
    colors: {
      bg: '#F1F5F9',
      surface: '#FFFFFF',
      surfaceAlt: '#E2E8F0',
      surfaceDeep: '#F8FAFC',
      border: '#CBD5E1',
      borderStrong: '#94A3B8',
      text: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      bottomBar: '#FFFFFF',
      accent: '#2563EB',
      accentSoft: '#2563EB1A',
      accentText: '#1D4ED8',
      padBg: '#FFFFFF',
      padDurationBg: '#F1F5F9',
      padDurationText: '#334155',
      dangerBg: '#FEE2E2',
      dangerText: '#B91C1C',
      dangerBorder: '#FCA5A5',
    },
  },
  pastel: {
    id: 'pastel',
    label: 'Pastel',
    icon: '🍬',
    statusBarStyle: 'dark',
    colors: {
      bg: '#FAF7F2',
      surface: '#FFFDF9',
      surfaceAlt: '#F2ECE1',
      surfaceDeep: '#F6F2EA',
      border: '#E5DDD0',
      borderStrong: '#CFC5B4',
      text: '#1E293B',
      textSecondary: '#5B6475',
      textMuted: '#8B8579',
      bottomBar: '#FAF7F2',
      accent: '#FA7059',
      accentSoft: '#FA705924',
      accentText: '#C94833',
      padBg: '#FFFDF9',
      padDurationBg: '#00000038',
      padDurationText: '#FFFFFF',
      dangerBg: '#FEE2E2',
      dangerText: '#B91C1C',
      dangerBorder: '#FCA5A5',
    },
  },
};

export const THEME_LIST: AppTheme[] = [
  THEMES.pastel,
  THEMES.light,
  THEMES.dark,
];

export function getThemeById(id: string | null | undefined): AppTheme {
  if (id && id in THEMES) {
    return THEMES[id as AppThemeId];
  }
  return THEMES.pastel;
}
