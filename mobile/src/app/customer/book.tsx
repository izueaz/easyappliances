/** Book a repair (port of web F05): appliance, fault, photos from camera/gallery (≤ 10), up to 3 preferred times. */
import { dayLabel, money } from '@core/time';
import type { NativePhoto } from '@core/types';
import { APPLIANCES, MAX_PHOTOS, MIN_PHOTO_EDGE, VISIT_WINDOWS } from '@shared/constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { errorText } from '../../data/auth';
import { useCustomer } from '../../data/customer';
import { NOTIFY, ORDINAL, nextDays } from '../../data/domain';
import { pickPhoto } from '../../lib/photos';
import { Banner, Body, Button, Card, Chips, Field, H1, H2, Row, Screen, Small } from '../../ui/kit';
import { colors, font, radius, space } from '../../ui/theme';

export default function Book() {
  const { draft: d, updateDraft: update, me, settings } = useCustomer();
  const [e, setE] = useState<{ fault?: string; slots?: string }>({});
  const [busy, setBusy] = useState<'camera' | 'gallery' | null>(null);
  const [pending, setPending] = useState<NativePhoto | null>(null);
  const days = nextDays(6);
  const [day, setDay] = useState(days[0]);
  const notify = d.notify ?? me.data?.prefs ?? { email: true, push: true, sms: false };

  const addPhoto = async (source: 'camera' | 'gallery') => {
    setBusy(source);
    try { const photo = await pickPhoto(source); if (photo) setPending(photo); }
    catch (x) { Alert.alert('Photos', errorText(x)); }
    finally { setBusy(null); }
  };
  const usePhoto = () => {
    if (!pending || d.photos.length >= MAX_PHOTOS) return setPending(null);
    update({ photos: [...d.photos, pending] });
    setPending(null);
  };
  const selIdx = (date: string, w: string) => d.slots.findIndex(s => s.date === date && s.window === w);
  const pickSlot = (date: string, window: string) => {
    const i = selIdx(date, window);
    if (i >= 0) update({ slots: d.slots.filter((_, k) => k !== i) });
    else if (d.slots.length < 3) update({ slots: [...d.slots, { date, window }] });
    else Alert.alert('Up to 3 times', 'Remove one of your chosen times first.');
  };
  const toReview = () => {
    const err: typeof e = {};
    if (d.fault.trim().length < 10) err.fault = 'Describe the fault in a sentence or two (at least 10 characters).';
    if (!d.slots.length) err.slots = 'Choose at least one preferred visit time.';
    setE(err);
    if (!Object.keys(err).length) router.push('/customer/review');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Button title="‹ Cancel" variant="outline" small onPress={() => (router.canGoBack() ? router.back() : router.replace('/customer'))} />
        <View style={{ gap: 4 }}>
          <H1>Book a repair</H1>
          <Body muted>Takes about 2 minutes. Call-out & diagnosis {money(settings.data?.callOutFee ?? 89)}, paid after the repair.</Body>
        </View>

        <Card>
          <H2>Appliance</H2>
          <Chips value={d.appliance} onChange={appliance => update({ appliance })} options={APPLIANCES.map(a => [a, a])} />
          <Field label="Brand" value={d.brand} onChangeText={brand => update({ brand })} placeholder="e.g. Fisher & Paykel" />
          <Row style={{ flexWrap: 'nowrap' }}>
            <View style={{ flex: 3 }}><Field label="Model (optional)" value={d.model} onChangeText={model => update({ model })} placeholder="On the label" autoCapitalize="characters" /></View>
            <View style={{ flex: 2 }}><Field label="Year (optional)" value={d.year} onChangeText={year => update({ year })} placeholder="2019" keyboardType="number-pad" maxLength={4} /></View>
          </Row>
        </Card>

        <Card>
          <H2>What’s wrong?</H2>
          <Field label="Describe the fault" value={d.fault} onChangeText={fault => update({ fault })} multiline maxLength={1000} error={e.fault}
            placeholder="What happens, when it started, any error code on the display" style={{ minHeight: 110, textAlignVertical: 'top', paddingTop: 12 }} />
          <Row style={{ justifyContent: 'space-between' }}><Text style={st.label}>Photos</Text><Small>{d.photos.length} of {MAX_PHOTOS}</Small></Row>
          {d.photos.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1) }}>
              {d.photos.map((p, i) => (
                <View key={p.uri}>
                  <Image source={{ uri: p.uri }} style={st.thumb} accessibilityLabel={`Photo ${i + 1}`} />
                  <Pressable style={st.remove} onPress={() => update({ photos: d.photos.filter((_, k) => k !== i) })} hitSlop={8}
                    accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`}><Text style={st.removeText}>✕</Text></Pressable>
                </View>
              ))}
            </ScrollView>
          )}
          {d.photos.length < MAX_PHOTOS && (
            <Row style={{ flexWrap: 'nowrap' }}>
              <View style={{ flex: 1 }}><Button title="Take photo" variant="secondary" small busy={busy === 'camera'} disabled={!!busy} onPress={() => void addPhoto('camera')} /></View>
              <View style={{ flex: 1 }}><Button title="From gallery" variant="secondary" small busy={busy === 'gallery'} disabled={!!busy} onPress={() => void addPhoto('gallery')} /></View>
            </Row>
          )}
          <Small>Photos of the appliance, fault or model label only. Choose images at least {MIN_PHOTO_EDGE} px on the shortest side.</Small>
        </Card>

        <Card>
          <H2>Preferred visit times</H2>
          <Small>Choose up to 3 in order of preference — we confirm one, usually within 30 minutes in business hours.</Small>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1) }}>
            {days.map(dd => {
              const n = d.slots.filter(s => s.date === dd).length;
              return (
                <Pressable key={dd} onPress={() => setDay(dd)} style={[st.day, day === dd && st.dayOn]} accessibilityRole="tab" accessibilityState={{ selected: day === dd }}>
                  <Text style={[st.dayText, day === dd && { color: '#FFFFFF' }]}>{dayLabel(dd)}</Text>
                  {n > 0 && <Text style={[st.dayCount, day === dd && { color: colors.secondary }]}>{n} chosen</Text>}
                </Pressable>
              );
            })}
          </ScrollView>
          {VISIT_WINDOWS.map(w => {
            const i = selIdx(day, w);
            return (
              <Pressable key={w} onPress={() => pickSlot(day, w)} style={[st.slot, i >= 0 && st.slotOn]}
                accessibilityRole="checkbox" accessibilityState={{ checked: i >= 0 }} accessibilityLabel={`${dayLabel(day)} ${w}`}>
                <Text style={[st.slotText, i >= 0 && { color: colors.primaryDark }]}>{w}</Text>
                {i >= 0 && <Text style={st.ordinal}>{ORDINAL[i]} choice</Text>}
              </Pressable>
            );
          })}
          {d.slots.length > 0 && <Small muted={false}>Chosen: {d.slots.map((s, i) => `${ORDINAL[i]} ${dayLabel(s.date)} ${s.window}`).join(' · ')}</Small>}
          {e.slots ? <Banner tone="bad">{e.slots}</Banner> : null}
        </Card>

        <Card>
          <H2>Keep me updated by</H2>
          <Small>In-app updates are always on.</Small>
          {NOTIFY.map(([k, label, note]) => (
            <Row key={k} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <View style={{ flex: 1 }}><Body>{label}</Body>{note ? <Small>{note}</Small> : null}</View>
              <Switch value={notify[k]} onValueChange={v => update({ notify: { ...notify, [k]: v } })} accessibilityLabel={label}
                trackColor={{ true: colors.primary, false: colors.extra }} thumbColor="#FFFFFF" />
            </Row>
          ))}
        </Card>

        <Button title="Continue to review" onPress={toReview} />
      </Screen>
      <Modal visible={!!pending} transparent animationType="fade" onRequestClose={() => setPending(null)}>
        <View style={st.modalBackdrop}>
          <View style={st.modalCard}>
            <H2>Is this photo relevant?</H2>
            <Body muted>Only add photos of the appliance, the fault or the model label. Remove anything unrelated.</Body>
            {pending ? <Image source={{ uri: pending.uri }} style={st.modalImg} resizeMode="contain" accessibilityLabel="Selected photo preview" /> : null}
            <Row style={{ flexWrap: 'nowrap' }}>
              <View style={{ flex: 1 }}><Button title="Remove" variant="outline" onPress={() => setPending(null)} /></View>
              <View style={{ flex: 1 }}><Button title="Use photo" onPress={usePhoto} /></View>
            </Row>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  label: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  thumb: { width: 88, height: 88, borderRadius: radius.control, backgroundColor: colors.extraLight },
  remove: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(20,33,61,0.75)', alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#FFFFFF', fontSize: 12 },
  day: { paddingVertical: space(1), paddingHorizontal: space(1.5), borderRadius: radius.control, borderWidth: 1, borderColor: colors.extra, backgroundColor: colors.card, alignItems: 'center', minWidth: 92 },
  dayOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  dayCount: { fontFamily: font.medium, fontSize: 11, color: colors.primary },
  slot: { minHeight: 48, borderRadius: radius.control, borderWidth: 1, borderColor: colors.extra, paddingHorizontal: space(2), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.card },
  slotOn: { borderColor: colors.primary, backgroundColor: colors.secondaryLight },
  slotText: { fontFamily: font.medium, fontSize: 15, color: colors.ink },
  ordinal: { fontFamily: font.semibold, fontSize: 12, color: colors.primary },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(20,33,61,0.55)', justifyContent: 'center', padding: space(2) },
  modalCard: { backgroundColor: colors.card, borderRadius: radius.card, padding: space(2), gap: space(1.5) },
  modalImg: { width: '100%', height: 280, borderRadius: radius.control, backgroundColor: colors.extraLight },
});
