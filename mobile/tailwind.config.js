/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}', './features/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        // One accent (teal green), navy text, soft off-white surfaces.
        brand: { DEFAULT: '#0F9D8A', dark: '#0B7A6B', soft: '#E6F6F3' },
        ink: { DEFAULT: '#0B1B33', soft: '#4A5B73', mute: '#8795A8' },
        canvas: '#F7F8FA',
        line: '#E7EBF0',
        danger: { DEFAULT: '#D64545', soft: '#FDECEC' },
        warn: { DEFAULT: '#E39B1B', soft: '#FFF4DE' },
      },
      fontFamily: {
        sans: ['Inter_400Regular'],
        medium: ['Inter_500Medium'],
        semibold: ['Inter_600SemiBold'],
        bold: ['Inter_700Bold'],
      },
    },
  },
  plugins: [],
};
