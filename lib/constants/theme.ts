import { MD3LightTheme } from 'react-native-paper';

// ─── Dark-first color palette ─────────────────────────────────────────────────
// Kept for backward compatibility. New code should import from lib/theme.ts

const colors = {
  background: '#080810',
  surface: '#0F0F18',
  surfaceVariant: '#1A1A2E',
  primary: '#7C3AED',
  primaryContainer: '#1E0A3C',
  secondary: '#06B6D4',
  tertiary: '#10B981',
  tertiaryContainer: '#0A2018',
  error: '#FF4D6A',
  errorContainer: '#3D0020',
  onBackground: '#F0F0FF',
  onSurface: '#F0F0FF',
  onSurfaceVariant: '#8888AA',
  onPrimary: '#FFFFFF',
  outline: '#2A2A4A',
  elevation: {
    level0: 'transparent',
    level1: '#0F0F18',
    level2: '#12121E',
    level3: '#1A1A2E',
    level4: '#1E1E38',
    level5: '#22223C',
  },

  // Semantic aliases
  textSecondary: '#8888AA',
  textTertiary: '#555577',
  border: '#2A2A4A',
  borderLight: '#1A1A2E',
  surfaceLight: '#12121F',
  success: '#10B981',
  successLight: '#0A2018',
  successDark: '#059669',
  warning: '#F59E0B',
  warningLight: '#1C1400',
  info: '#06B6D4',
  infoLight: '#0A1A20',
  accent: '#7C3AED',
  accentLight: '#0A1020',
  orange: '#F97316',
  purple: '#A855F7',
  purpleLight: '#1A0A2A',
  yellowLight: '#1C1A00',
};

export const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    ...colors,
  },
  roundness: 12,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;
