import { MD3LightTheme } from 'react-native-paper';

const colors = {
  background: '#0A1628',
  surface: '#FFFFFF',
  surfaceVariant: '#F1F5F9',
  primary: '#2563EB',
  primaryContainer: '#DBEAFE',
  secondary: '#64748B',
  tertiary: '#F59E0B',
  tertiaryContainer: '#FEF3C7',
  error: '#EF4444',
  errorContainer: '#FEE2E2',
  onBackground: '#FFFFFF',
  onSurface: '#0F172A',
  onSurfaceVariant: '#475569',
  onPrimary: '#FFFFFF',
  outline: '#CBD5E1',
  elevation: {
    level0: 'transparent',
    level1: '#FFFFFF',
    level2: '#F8FAFC',
    level3: '#F1F5F9',
    level4: '#E2E8F0',
    level5: '#CBD5E1',
  },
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
