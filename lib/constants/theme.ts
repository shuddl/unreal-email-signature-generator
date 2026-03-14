import {
  colors as designColors,
  motion,
  radius,
  spacing as designSpacing,
  touchTarget,
} from './design';

// Compatibility bridge for older surfaces that still import `theme`.
// The canonical source of truth is `lib/constants/design.ts`.
export const colors = {
  background: designColors.bg,
  surface: designColors.surface,
  surfaceVariant: designColors.surface,
  primary: designColors.coral,
  primaryContainer: designColors.coralMuted,
  secondary: designColors.fg,
  tertiary: designColors.success,
  tertiaryContainer: designColors.successMuted,
  error: designColors.coral,
  errorContainer: designColors.coralMuted,
  onBackground: designColors.fg,
  onSurface: designColors.fg,
  onSurfaceVariant: designColors.fgSecondary,
  onPrimary: designColors.white,
  outline: designColors.border,
  elevation: {
    level0: 'transparent',
    level1: designColors.surface,
    level2: designColors.surface,
    level3: designColors.bg,
    level4: designColors.bg,
    level5: designColors.bg,
  },

  // Semantic aliases retained for older consumers.
  textSecondary: designColors.fgSecondary,
  textTertiary: designColors.fgTertiary,
  border: designColors.border,
  borderLight: designColors.border,
  surfaceLight: designColors.bg,
  success: designColors.success,
  successLight: designColors.successMuted,
  successDark: '#145444',
  warning: designColors.warning,
  warningLight: designColors.warningMuted,
  info: '#2667C9',
  infoLight: 'rgba(38,103,201,0.12)',
  accent: designColors.coral,
  accentLight: designColors.coralMuted,
  orange: '#D96836',
  purple: designColors.purple,
  purpleLight: 'rgba(106,90,224,0.12)',
  yellowLight: designColors.warningMuted,
} as const;

export const theme = {
  colors,
  motion,
  roundness: radius.none,
  touchTarget,
};

export const spacing = designSpacing;

export const borderRadius = {
  none: radius.none,
  sm: radius.sm,
  md: radius.md,
  lg: radius.lg,
  full: radius.pill,
} as const;
