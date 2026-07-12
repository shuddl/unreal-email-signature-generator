// Single source of truth for all design values.
// Use NativeWind className strings in components for layout.
// Use this file for programmatic use (StyleSheet, inline style, dynamic values).

export const colors = {
  bg: '#FFFFFF',
  surface: '#F7F7F7',
  fg: '#0A0A0A',
  fgSecondary: '#6B6B6B',
  fgTertiary: 'rgba(10,10,10,0.52)',
  coral: '#E8614A',
  coralMuted: 'rgba(232,97,74,0.12)',
  success: '#1C6B57',
  successMuted: 'rgba(28,107,87,0.12)',
  warning: '#B86919',
  warningMuted: 'rgba(184,105,25,0.12)',
  pink: '#EC4899',
  purple: '#6A5AE0',
  border: 'rgba(0,0,0,0.10)',
  white: '#FFFFFF',
  black: '#0A0A0A',
} as const;

export const fonts = {
  display: 'Syne_800ExtraBold',
  headline: 'Syne_700Bold',
  title: 'SpaceGrotesk_500Medium',
  body: 'SpaceGrotesk_400Regular',
  caption: 'SpaceGrotesk_400Regular',
  mono: 'SpaceMono_400Regular',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

export const radius = {
  none: 0,
  sm: 0,
  md: 0,
  lg: 0,
  pill: 9999,
} as const;

export const touchTarget = {
  min: 44,
} as const;

export const motion = {
  quick: 160,
  standard: 220,
  slow: 300,
} as const;

export const type = {
  display: { fontFamily: 'Syne_800ExtraBold', fontSize: 64, lineHeight: 68, letterSpacing: -2 },
  displayPage: { fontFamily: 'Syne_800ExtraBold', fontSize: 56, lineHeight: 60, letterSpacing: -2 },
  displayEmpty: {
    fontFamily: 'Syne_800ExtraBold',
    fontSize: 48,
    lineHeight: 52,
    letterSpacing: -1,
  },
  headline: { fontFamily: 'Syne_700Bold', fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  title: { fontFamily: 'SpaceGrotesk_500Medium', fontSize: 16, lineHeight: 22 },
  body: { fontFamily: 'SpaceGrotesk_400Regular', fontSize: 14, lineHeight: 20 },
  caption: {
    fontFamily: 'SpaceGrotesk_400Regular',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
  },
  mono: { fontFamily: 'SpaceMono_400Regular', fontSize: 13, lineHeight: 20 },
} as const;
