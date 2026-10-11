/** Easy Appliances brand tokens — the same values as the website and the Figma design system. */
export const colors = {
  primary: '#305BAB',
  primaryDark: '#23447F',
  accent: '#7EA6E8',
  secondary: '#C5DBFE',
  secondaryLight: '#EAF2FF',
  extra: '#DDDDD8',
  extraLight: '#EBEBE7',
  extraDark: '#9C9C94',        // borders / icons only — too light for body text (WCAG AA)
  surface: '#F5F5F2',
  card: '#FFFFFF',
  ink: '#14213D',
  ink2: '#5B6B82',
  ok: '#12B76A', okBg: '#E7F8EF', okInk: '#067647',
  warn: '#F79009', warnBg: '#FEF4E2', warnInk: '#B54708',
  bad: '#E5484D', badBg: '#FDECEC', badInk: '#B42318',
};

/** 8-point spacing grid. */
export const space = (n: number) => n * 8;
export const radius = { control: 10, card: 16 };

export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};
