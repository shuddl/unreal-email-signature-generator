/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg: '#FFFFFF',
        surface: '#F7F7F7',
        fg: '#0A0A0A',
        'fg-secondary': '#6B6B6B',
        coral: '#E8614A',
        'coral-muted': 'rgba(232,97,74,0.12)',
        border: 'rgba(0,0,0,0.10)',
      },
      fontFamily: {
        'syne-extrabold': ['Syne_800ExtraBold'],
        'syne-bold': ['Syne_700Bold'],
        'space-medium': ['SpaceGrotesk_500Medium'],
        'space-regular': ['SpaceGrotesk_400Regular'],
        'space-mono': ['SpaceMono_400Regular'],
      },
      borderRadius: {
        none: '0px',
        DEFAULT: '0px',
      },
      borderWidth: {
        hairline: '0.5px',
      },
    },
  },
  plugins: [],
};
