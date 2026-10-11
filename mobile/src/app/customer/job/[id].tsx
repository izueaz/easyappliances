/**
 * Track my job (port of web F08) — live: every change by the office or technician appears without a refresh.
 * Pay opens the Stripe TEST Payment Link in an in-app browser tab; the office confirms the payment (Spark has no webhook).
 */
import { jobAmount, paidSummary } from '@core/common';
import { sparkBackend } from '@core/spark';
import { dayLabel, money } from '@core/time';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { errorText } from '../../../data/auth';
import { useCustomer } from '../../../data/customer';
import { ORDINAL, STATUS, fmtDT, jobPhotos, jobTotal } from '../../../data/domain';
import { PAID_LATER, openPayment } from '../../../lib/pay';
import { Banner, Body, Button, Card, H1, H2, Loading, Pill, Row, Screen, Small, SyncBanner } from '../../../ui/kit';
import { colors, font, radius, space } from '../../../ui/theme';

export default function TrackJob() {
  const { id, submitted } = useLocalSearchParams<{ id: string; submitted?: string }>();
  const { jobs, alerts } = useCustomer();
  const [paying, setPaying] = useState(false);
  const [payNote, setPayNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const home = () => (router.canGoBack() ? router.back() : router.replace('/customer'));

  if (jobs.loading) return <Loading />;
  const j = jobs.data.find(x => x.id === id);
  if (!j) return <Screen><Button title="‹ Home" variant="outline" small onPress={home} /><Banner tone="bad">Job not found.</Banner></Screen>;

  const [label, tone] = STATUS[j.status];
  const steps: [string, string][] = [['new', 'Request received'], ['assigned', 'Technician assigned'], ['confirmed', 'Appointment confirmed'],
    ['in_progress', j.status === 'awaiting_parts' ? 'Awaiting parts' : 'Repair in progress'], ['completed', 'Completed']];
  const prog = j.status === 'new' ? 0 : j.status === 'assigned' ? 2 : ['in_progress', 'awaiting_parts'].includes(j.status) ? 3 : j.status === 'completed' ? 5 : 0;
  const when = (k: string) => k === 'confirmed'
    ? (j.confirmedSlot ? `${dayLabel(j.confirmedSlot.date)}, ${j.confirmedSlot.window}` : 'Pending')
    : fmtDT((j.timeline || []).find(t => t.status === k)?.at).replace('—', 'Pending');
  const activity = j.jobNo ? alerts.filter(a => a.jobNo === j.jobNo) : [];
  const photos = jobPhotos(j);
  const deposit = j.payment.status === 'deposit_requested';
  const paidNow = paidSummary(jobAmount(j, false), j.payment.amountPaid);   // what Stripe actually received
  const due = jobAmount(j, deposit);

  const pay = async () => {
    setPaying(true); setPayNote('');
    try {
      const start = await sparkBackend.createPayment({ kind: deposit ? 'deposit' : 'job', jobId: j.id });
      if (start.type !== 'redirect') throw new Error('Card payments in the app need the Blaze plan.');
      if ((await openPayment(start.url, { kind: deposit ? 'deposit' : 'job', id: j.id, ref: start.reference })) === 'closed') setPayNote(PAID_LATER);
    } catch (x) { setPayNote(errorText(x)); }
    finally { setPaying(false); }
  };

  return (
    <Screen>
      <Button title="‹ Home" variant="outline" small onPress={home} />
      {submitted ? <Banner tone="ok">Request {j.jobNo} received! We’ll match a technician and confirm one of your times — you’ll be notified here.</Banner> : null}
      <View style={{ gap: 6 }}>
        <Row style={{ justifyContent: 'space-between' }}><Small>Job {j.jobNo || '(numbering…)'}</Small><Pill label={label} tone={tone} /></Row>
        <H1>{j.appliance}</H1>
        <Body muted>{[j.brand, j.model].filter(Boolean).join(' ')}{j.brand || j.model ? ' · ' : ''}{j.address}, {j.suburb}</Body>
      </View>
      <SyncBanner offline={jobs.offline} pending={jobs.pending} />

      {j.status === 'cancelled' ? <Banner tone="warn">This job was cancelled. Contact us if you still need help.</Banner> : (
        <Card>
          {steps.map(([k, l], i) => {
            const state = i < prog ? 'done' : i === prog ? 'on' : 'todo';
            return (
              <Row key={k} gap={1.5} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                <View style={{ alignItems: 'center' }}>
                  <View style={[st.dot, state === 'done' && st.dotDone, state === 'on' && st.dotOn]}>
                    <Text style={[st.dotText, state !== 'todo' && { color: '#FFFFFF' }]}>{state === 'done' ? '✓' : i + 1}</Text>
                  </View>
                  {i < steps.length - 1 && <View style={[st.line, state === 'done' && { backgroundColor: colors.primary }]} />}
                </View>
                <View style={{ flex: 1, paddingTop: 2 }}>
                  <Text style={[st.step, state === 'todo' && { color: colors.ink2, fontFamily: font.regular }]}>{l}</Text>
                  <Small>{when(k)}</Small>
                </View>
              </Row>
            );
          })}
        </Card>
      )}

      <Card>
        <H2>Your technician</H2>
        {j.technicianName ? <>
          <Body>{j.technicianName}</Body>
          {j.confirmedSlot && <Banner>Appointment {dayLabel(j.confirmedSlot.date)}, {j.confirmedSlot.window}</Banner>}
        </> : <>
          <Banner>We’re matching the right technician for your {j.appliance.toLowerCase()}. You’ll be notified as soon as one is assigned.</Banner>
          <Small>Your preferred times</Small>
          {j.slots.map((s, i) => <Body key={i}>{ORDINAL[i]}: {dayLabel(s.date)} · {s.window}</Body>)}
        </>}
      </Card>

      <Card>
        <H2>Fault details</H2>
        <Body muted>{j.fault}</Body>
        {j.errorCode ? <Pill label={`Error code ${j.errorCode}`} tone="bad" /> : null}
        {photos.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1) }}>
            {photos.map((p, i) => <Pressable key={i} onPress={() => setPhoto(p)} accessibilityLabel={`Photo ${i + 1}`}><Image source={{ uri: p }} style={st.thumb} /></Pressable>)}
          </ScrollView>
        ) : j.photoCount ? <Small>{j.photoCount} photo{j.photoCount > 1 ? 's' : ''} on file with the office.</Small> : null}
      </Card>

      <Card>
        <H2>Parts & payment</H2>
        {(j.parts || []).map((p, i) => <Row key={i} style={st.between}><Body muted>{p.name}{p.qty > 1 ? ` × ${p.qty}` : ''}</Body><Body>{money(p.qty * p.unit)}</Body></Row>)}
        <Row style={st.between}><Body muted>Call-out & diagnosis</Body><Body>{money(j.payment.callOut)}</Body></Row>
        {j.payment.depositPaidAt ? <Row style={st.between}><Body muted>Deposit paid</Body><Body>− {money(j.payment.depositReceived ?? j.payment.deposit ?? 0)}</Body></Row> : null}
        <Row style={[st.between, st.total]}><Text style={st.totalText}>{j.status === 'completed' ? 'Total' : 'Estimated total'}</Text><Text style={st.totalText}>{money(jobTotal(j))}</Text></Row>
        {paidNow ? <Row style={st.between}><Body muted>Paid amount</Body><Text style={st.paidText}>{money(paidNow.paid)}</Text></Row> : null}
        {paidNow && paidNow.balance > 0 ? <Row style={st.between}><Body muted>Balance due</Body><Pill label={money(paidNow.balance)} tone="warn" /></Row> : null}
        {j.payment.status === 'paid' ? <Pill label="Paid · thank you" tone="ok" />
          : deposit ? <><Banner tone="warn">A deposit of {money(due)} is needed to order parts.</Banner>
            <Button title={`Pay ${money(due)} deposit`} busy={paying} onPress={() => void pay()} /></>
          : j.status === 'completed' ? <><Button title={`Pay ${money(due)} securely`} busy={paying} onPress={() => void pay()} />
            <Small>Already paid? Our office confirms payments within one business day.</Small></>
          : <Small>You’ll pay securely online once the repair is complete.</Small>}
        {payNote ? <Banner>{payNote}</Banner> : null}
      </Card>

      <Card>
        <H2>Activity</H2>
        {activity.length ? activity.map(a => <View key={a.id} style={{ gap: 2 }}><Body>{a.text}</Body><Small>{fmtDT(a.at)}</Small></View>)
          : <Small>Notifications about this job will appear here.</Small>}
      </Card>

      <Modal visible={!!photo} transparent animationType="fade" onRequestClose={() => setPhoto(null)}>
        <Pressable style={st.viewer} onPress={() => setPhoto(null)} accessibilityLabel="Close photo">
          {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '80%' }} resizeMode="contain" /> : null}
          <Text style={{ color: '#FFFFFF', fontFamily: font.medium, marginTop: space(2) }}>Tap to close</Text>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const st = StyleSheet.create({
  dot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: colors.extra, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  dotOn: { backgroundColor: colors.accent, borderColor: colors.primary },
  dotText: { fontFamily: font.bold, fontSize: 12, color: colors.ink2 },
  line: { width: 2, height: 22, backgroundColor: colors.extra, marginVertical: 2 },
  step: { fontFamily: font.semibold, fontSize: 15, color: colors.ink },
  thumb: { width: 88, height: 88, borderRadius: radius.control, backgroundColor: colors.extraLight },
  between: { justifyContent: 'space-between', flexWrap: 'nowrap' },
  total: { borderTopWidth: 1, borderTopColor: colors.extraLight, paddingTop: space(1) },
  totalText: { fontFamily: font.bold, fontSize: 18, color: colors.ink },
  paidText: { fontFamily: font.semibold, fontSize: 16, color: colors.okInk },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: space(2) },
});
