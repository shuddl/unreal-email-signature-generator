import { MD3DarkTheme } from 'react-native-paper';

// ─── Premium Dark Theme ────────────────────────────────────────────────────────
// Electric violet + cyan accent palette — premium SaaS aesthetic

export const appTheme = {
  ...MD3DarkTheme,
  roundness: 12,
  colors: {
    ...MD3DarkTheme.colors,

    // Core brand
    primary: '#7C3AED',           // Electric violet - main action
    primaryContainer: '#1E0A3C', // Deep violet container
    onPrimary: '#FFFFFF',
    onPrimaryContainer: '#DDD6FE',

    secondary: '#06B6D4',        // Cyan - secondary actions
    secondaryContainer: '#0A2030',
    onSecondary: '#FFFFFF',
    onSecondaryContainer: '#A5F3FC',

    tertiary: '#10B981',         // Emerald - success/win
    tertiaryContainer: '#0A2018',
    onTertiary: '#FFFFFF',
    onTertiaryContainer: '#A7F3D0',

    // Surfaces
    surface: '#0F0F18',          // Near-black surface
    surfaceVariant: '#1A1A2E',   // Card backgrounds
    background: '#080810',       // True dark background

    // Text
    onSurface: '#F0F0FF',        // Almost-white text
    onSurfaceVariant: '#8888AA', // Muted text
    onBackground: '#F0F0FF',

    // Borders & outlines
    outline: '#2A2A4A',          // Subtle borders
    outlineVariant: '#1E1E38',

    // Semantic
    error: '#FF4D6A',
    onError: '#FFFFFF',
    errorContainer: '#3D0020',
    onErrorContainer: '#FFB3C1',

    // Extended palette (used in screens/components)
    success: '#10B981',
    successLight: '#0A2018',
    successDark: '#059669',
    warning: '#F59E0B',
    warningLight: '#1C1400',
    info: '#06B6D4',
    infoLight: '#0A1A20',
    orange: '#F97316',
    purple: '#A855F7',
    purpleLight: '#1A0A2A',
    accentLight: '#0A1020',
    yellowLight: '#1C1A00',

    // Text hierarchy
    textSecondary: '#8888AA',
    textTertiary: '#555577',

    // Border aliases
    border: '#2A2A4A',
    borderLight: '#1A1A2E',
    surfaceLight: '#12121F',

    // Elevation surfaces (dark stepped)
    elevation: {
      level0: 'transparent',
      level1: '#0F0F18',
      level2: '#12121E',
      level3: '#1A1A2E',
      level4: '#1E1E38',
      level5: '#22223C',
    },
  },
};

// ─── Re-exports for convenience ───────────────────────────────────────────────
export const { colors: themeColors } = appTheme;
