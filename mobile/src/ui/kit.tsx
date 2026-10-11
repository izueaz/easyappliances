/** Small design-system components — React Native versions of the website's Button, Input, Banner and Card. */
import type { ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, font, radius, space } from './theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      {scroll ? <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        : <View style={[s.content, { flex: 1 }]}>{children}</View>}
    </SafeAreaView>
  );
}

export const H1 = ({ children }: { children: ReactNode }) => <Text style={s.h1} accessibilityRole="header">{children}</Text>;
export const H2 = ({ children }: { children: ReactNode }) => <Text style={s.h2} accessibilityRole="header">{children}</Text>;
export const Body = ({ children, muted = false }: { children: ReactNode; muted?: boolean }) =>
  <Text style={[s.body, muted && { color: colors.ink2 }]}>{children}</Text>;

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

type Variant = 'primary' | 'secondary' | 'outline' | 'danger';
export function Button({ title, onPress, variant = 'primary', disabled, busy, small }: {
  title: string; onPress: () => void; variant?: Variant; disabled?: boolean; busy?: boolean; small?: boolean;
}) {
  const v = VARIANTS[variant];
  return (
    <Pressable onPress={onPress} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel={title}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: v.bg, borderColor: v.border }, (disabled || busy) && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}>
      {busy ? <ActivityIndicator color={v.fg} /> : <Text style={[s.btnText, small && { fontSize: 14 }, { color: v.fg }]}>{title}</Text>}
    </Pressable>
  );
}
const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, fg: '#FFFFFF', border: colors.primary },
  secondary: { bg: colors.secondary, fg: colors.primaryDark, border: colors.secondary },
  outline: { bg: colors.card, fg: colors.primary, border: colors.extra },
  danger: { bg: colors.bad, fg: '#FFFFFF', border: colors.bad },
};

export function Field({ label, error, ...input }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.extraDark} accessibilityLabel={label} {...input}
        style={[s.input, error ? { borderColor: colors.bad } : null, input.style]} />
      {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

export function Banner({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' | 'bad' | 'ok' }) {
  const t = { info: [colors.secondaryLight, colors.primaryDark], warn: [colors.warnBg, colors.warnInk], bad: [colors.badBg, colors.badInk], ok: [colors.okBg, colors.okInk] }[tone];
  return <View style={[s.banner, { backgroundColor: t[0] }]} accessibilityRole={tone === 'bad' ? 'alert' : undefined}><Text style={[s.bannerText, { color: t[1] }]}>{children}</Text></View>;
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <View style={s.loading}><ActivityIndicator color={colors.primary} size="large" /><Text style={s.body}>{label}</Text></View>;
}

/** Brand: the client's logo mark (assets/logo-mark.png) + the "Easy Appliances" wordmark. */
export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessible accessibilityLabel="Easy Appliances">
      <Image source={require('../../assets/logo-mark.png')} style={{ width: size * 1.6, height: size * 1.6 }} accessibilityIgnoresInvertColors />
      <Text style={{ fontFamily: font.bold, fontSize: size, color: colors.ink }}>Easy <Text style={{ color: colors.primary }}>Appliances</Text></Text>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  content: { padding: space(2), gap: space(2), paddingBottom: space(6) },
  h1: { fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: colors.ink },
  h2: { fontFamily: font.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.extra, padding: space(2), gap: space(1.5) },
  btn: { minHeight: 48, borderRadius: radius.control, borderWidth: 1, paddingHorizontal: space(2), alignItems: 'center', justifyContent: 'center' },
  btnSmall: { minHeight: 40, paddingHorizontal: space(1.5) },
  btnText: { fontFamily: font.semibold, fontSize: 16 },
  label: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  input: { minHeight: 48, borderRadius: radius.control, borderWidth: 1, borderColor: colors.extra, backgroundColor: colors.card, paddingHorizontal: space(1.75), fontFamily: font.regular, fontSize: 16, color: colors.ink },
  error: { fontFamily: font.medium, fontSize: 13, color: colors.badInk },
  banner: { borderRadius: 12, padding: space(1.5) },
  bannerText: { fontFamily: font.medium, fontSize: 14, lineHeight: 20 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(2), backgroundColor: colors.surface },
});
