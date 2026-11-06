/** Small design-system components — React Native versions of the website's Button, Input, Banner and Card. */
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { COUNTRIES, countryOf, digitsOnly } from '@core/contact';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Tone } from '../data/domain';
import { useQueuedWrites } from '../data/live';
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

/** Mobile number with the country code picked first (NZ +64 by default); digits only. Saved via makePhone() in core/contact. */
export function PhoneField({ label = 'Mobile', iso, number, onChange, error }: {
  label?: string; iso: string; number: string; onChange: (iso: string, number: string) => void; error?: string;
}) {
  const [open, setOpen] = useState(false);
  const c = countryOf(iso);
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: space(1) }}>
        <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`Country code ${c.name} ${c.dial}, change`}
          style={[s.input, { justifyContent: 'center', paddingHorizontal: space(1.5) }, error ? { borderColor: colors.bad } : null]}>
          <Text style={{ fontFamily: font.semibold, fontSize: 16, color: colors.ink }}>{c.iso} {c.dial} ▾</Text>
        </Pressable>
        <TextInput placeholderTextColor={colors.extraDark} accessibilityLabel={label} value={number} placeholder="21 123 4567"
          onChangeText={t => onChange(iso, digitsOnly(t))} keyboardType="number-pad" autoComplete="tel"
          style={[s.input, { flex: 1 }, error ? { borderColor: colors.bad } : null]} />
      </View>
      {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(20,33,61,0.4)', justifyContent: 'center', padding: space(3) }} onPress={() => setOpen(false)}>
          <View style={[s.card, { maxHeight: '80%' }]}>
            <Text style={s.h2}>Country code</Text>
            <ScrollView>
              {COUNTRIES.map(x => (
                <Pressable key={x.iso} accessibilityRole="button" onPress={() => { onChange(x.iso, number); setOpen(false); }}
                  style={{ paddingVertical: space(1.5), flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontFamily: x.iso === iso ? font.semibold : font.regular, fontSize: 16, color: colors.ink }}>{x.name}</Text>
                  <Text style={{ fontFamily: font.semibold, fontSize: 16, color: colors.primary }}>{x.dial}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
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

export const Small = ({ children, muted = true }: { children: ReactNode; muted?: boolean }) =>
  <Text style={[s.small, !muted && { color: colors.ink }]}>{children}</Text>;

export const Row = ({ children, gap = 1, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) =>
  <View style={[{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space(gap) }, style]}>{children}</View>;

const TONES: Record<Tone, [string, string]> = {
  info: [colors.secondaryLight, colors.primaryDark], warn: [colors.warnBg, colors.warnInk], bad: [colors.badBg, colors.badInk],
  ok: [colors.okBg, colors.okInk], plain: [colors.extraLight, colors.ink],
};
/** Status badge — same labels and colours as the website. */
export function Pill({ label, tone = 'plain' }: { label: string; tone?: Tone }) {
  const [bg, fg] = TONES[tone];
  return <View style={[s.pill, { backgroundColor: bg }]}><Text style={[s.pillText, { color: fg }]}>{label}</Text></View>;
}

/** Two or more tabs (e.g. Open / Completed). */
export function Segmented<K extends string>({ value, options, onChange }: { value: K; options: [K, string][]; onChange: (k: K) => void }) {
  return (
    <View style={s.seg} accessibilityRole="tablist">
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} accessibilityRole="tab" accessibilityState={{ selected: value === k }}
          style={[s.segBtn, value === k && s.segOn]}>
          <Text style={[s.segText, value === k && { color: colors.ink }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Pick one of a few choices (e.g. availability). */
export function Chips<K extends string>({ value, options, onChange, disabled }: { value: K; options: [K, string][]; onChange: (k: K) => void; disabled?: boolean }) {
  return (
    <Row>
      {options.map(([k, label]) => (
        <Pressable key={k} onPress={() => onChange(k)} disabled={disabled} accessibilityRole="radio" accessibilityState={{ checked: value === k, disabled }}
          style={[s.chip, value === k && s.chipOn, disabled && { opacity: 0.5 }]}>
          <Text style={[s.chipText, value === k && { color: '#FFFFFF' }]}>{label}</Text>
        </Pressable>
      ))}
    </Row>
  );
}

/** Tells the technician when they're working without signal and whether their changes have reached the office. */
export function SyncBanner({ offline, pending: screenPending }: { offline: boolean; pending: boolean }) {
  const queued = useQueuedWrites();
  const pending = screenPending || queued > 0;
  if (offline) return <Banner tone="warn">No signal — showing what’s saved on this phone.{pending ? ' Your changes are queued and will send automatically when you’re back online. Keep the app open until they do.' : ''}</Banner>;
  if (pending) return <Banner>Sending your changes…</Banner>;
  return null;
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
  small: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.ink2 },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontFamily: font.semibold, fontSize: 12 },
  seg: { flexDirection: 'row', backgroundColor: colors.extraLight, borderRadius: radius.control, padding: 4, gap: 4 },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 2, elevation: 1 },
  segText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink2 },
  chip: { minHeight: 40, paddingHorizontal: space(1.5), borderRadius: 999, borderWidth: 1, borderColor: colors.extra, backgroundColor: colors.card, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontFamily: font.medium, fontSize: 14, color: colors.ink },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space(2), backgroundColor: colors.surface },
});
