/** Easy Appliances brand tokens — keep in sync with the Figma design system (CLAUDE.md › Brand & UI). */
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // src/styles/design-system.css (ported from the prototype) provides the base styles; Tailwind adds utilities only.
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#305BAB', dark: '#23447F' },          // main
        accent: '#7EA6E8',
        secondary: { DEFAULT: '#C5DBFE', light: '#EAF2FF' },       // second
        extra: { DEFAULT: '#DDDDD8', light: '#EBEBE7', dark: '#9C9C94' }, // extra
        surface: '#F5F5F2',
        ink: '#14213D',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      borderRadius: { control: '10px', card: '16px' },
    },
  },
  plugins: [],
};
