export type AppThemeId = 'dark' | 'light' | 'pastel' | 'retro';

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

export interface RetroPadPalette {
  cardBg: string;
  bevelColor: string;
  shadowColor: string;
  textColor: string;
  dotColor: string;
}

const RETRO_PAD_MAP: Record<string, RetroPadPalette> = {
  '#EF4444': {
    cardBg: '#DC2626',
    bevelColor: '#FCA5A5',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#7F1D1D',
  },
  '#F97316': {
    cardBg: '#EA580C',
    bevelColor: '#FDBA74',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#7C2D12',
  },
  '#EAB308': {
    cardBg: '#FACC15',
    bevelColor: '#FEF9C3',
    shadowColor: '#05030A',
    textColor: '#111827',
    dotColor: '#A16207',
  },
  '#22C55E': {
    cardBg: '#16A34A',
    bevelColor: '#86EFAC',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#14532D',
  },
  '#14B8A6': {
    cardBg: '#0D9488',
    bevelColor: '#5EEAD4',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#134E4A',
  },
  '#06B6D4': {
    cardBg: '#0891B2',
    bevelColor: '#67E8F9',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#164E63',
  },
  '#3B82F6': {
    cardBg: '#2563EB',
    bevelColor: '#93C5FD',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#1E3A8A',
  },
  '#6366F1': {
    cardBg: '#4F46E5',
    bevelColor: '#A5B4FC',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#312E81',
  },
  '#8B5CF6': {
    cardBg: '#7C3AED',
    bevelColor: '#C4B5FD',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#4C1D95',
  },
  '#EC4899': {
    cardBg: '#DB2777',
    bevelColor: '#F9A8D4',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#831843',
  },
};

export function getRetroPadStyle(hexColor: string): RetroPadPalette {
  const key = hexColor.toUpperCase();
  if (RETRO_PAD_MAP[key]) {
    return RETRO_PAD_MAP[key];
  }
  return {
    cardBg: hexColor,
    bevelColor: '#FFFFFF88',
    shadowColor: '#05030A',
    textColor: '#FFFFFF',
    dotColor: '#05030A',
  };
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
  retro: {
    id: 'retro',
    label: 'Retro 8-Bit',
    icon: '👾',
    statusBarStyle: 'light',
    colors: {
      bg: '#130E24',
      surface: '#1F183D',
      surfaceAlt: '#2C2254',
      surfaceDeep: '#0D091A',
      border: '#4C3D82',
      borderStrong: '#8B74DC',
      text: '#FEFCE8',
      textSecondary: '#C4B5FD',
      textMuted: '#8B7EC8',
      bottomBar: '#0D091A',
      accent: '#E11D48',
      accentSoft: '#E11D4838',
      accentText: '#FDE047',
      padBg: '#1F183D',
      padDurationBg: '#090612',
      padDurationText: '#FACC15',
      dangerBg: '#7F1D1D',
      dangerText: '#FEF08A',
      dangerBorder: '#FACC15',
    },
  },
};

export const THEME_LIST: AppTheme[] = [
  THEMES.pastel,
  THEMES.light,
  THEMES.dark,
  THEMES.retro,
];

export function getThemeById(id: string | null | undefined): AppTheme {
  if (id && id in THEMES) {
    return THEMES[id as AppThemeId];
  }
  return THEMES.pastel;
}
