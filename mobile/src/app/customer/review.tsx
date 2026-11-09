/** Review & submit (port of web F06): uploads photos, then creates the job with the shared createServiceRequest(). */
import { newJobId } from '@core/common';
import { sparkBackend } from '@core/spark';
import { dayLabel, money } from '@core/time';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { errorText, useAuth } from '../../data/auth';
import { useCustomer } from '../../data/customer';
import { ORDINAL } from '../../data/domain';
import { Banner, Body, Button, Card, H1, H2, Loading, Row, Screen, Small } from '../../ui/kit';
import { VerifyEmailCard } from '../../ui/VerifyEmail';
import { colors, radius, space } from '../../ui/theme';

export default function Review() {
  const { user, verified } = useAuth();
  const { draft: d, resetDraft, me, settings } = useCustomer();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  if (!d.slots.length || d.fault.trim().length < 10) return <Redirect href="/customer/book" />;
  if (!me.data || !user) return <Loading label="Loading your details…" />;
  const c = me.data;
  const notify = d.notify ?? c.prefs;

  const submit = async () => {
    setError('');
    try {
      const jobId = newJobId();
      const photos = [];
      for (let i = 0; i < d.photos.length; i++) {
        setBusy(`Uploading photo ${i + 1} of ${d.photos.length}…`);
        photos.push(await sparkBackend.uploadPhoto({ file: d.photos[i], jobId, ownerUid: user.uid }));
      }
      setBusy('Submitting your request…');
      const errorCode = (d.fault.match(/\b[EF]\d{1,3}\b/) || [''])[0];
      await sparkBackend.createServiceRequest({
        jobId, by: c.name, photos,
        draft: {
          customerId: user.uid, customerName: c.name, phone: c.phone, address: c.address, suburb: c.suburb,
          appliance: d.appliance, brand: d.brand.trim(), model: d.model.trim(), year: d.year.trim(),
          fault: d.fault.trim(), errorCode, slots: d.slots, notify,
        },
      });
      resetDraft();
      router.dismissAll();
      router.push({ pathname: '/customer/job/[id]', params: { id: jobId, submitted: '1' } });
    } catch (x) {
      setError(`${errorText(x)} Your request wasn’t sent — nothing was charged. Please try again.`);
    } finally { setBusy(''); }
  };

  return (
    <Screen>
      <Button title="‹ Edit" variant="outline" small disabled={!!busy} onPress={() => router.back()} />
      <View style={{ gap: 4 }}><H1>Review & submit</H1><Body muted>Check everything looks right before you send it.</Body></View>

      <Card>
        <H2>Appliance</H2>
        <Body>{[d.brand, d.model, d.appliance].filter(Boolean).join(' ')}{d.year ? ` · ${d.year}` : ''}</Body>
        <H2>Fault</H2>
        <Body muted>{d.fault}</Body>
        {d.photos.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1) }}>
            {d.photos.map(p => <Image key={p.uri} source={{ uri: p.uri }} style={st.thumb} />)}
          </ScrollView>
        ) : <Small>No photos attached.</Small>}
      </Card>

      <Card>
        <H2>Preferred visit times</H2>
        {d.slots.map((s, i) => <Row key={s.date + s.window}><Small muted={false}>{ORDINAL[i]}</Small><Body>{dayLabel(s.date)} · {s.window}</Body></Row>)}
      </Card>

      <Card>
        <H2>Contact & address</H2>
        <Body>{c.name} · {c.phone}</Body>
        <Body muted>{c.address}, {c.suburb}</Body>
        <Small>Wrong details? Change them under My details & notifications.</Small>
      </Card>

      <Banner>By submitting you agree to the {money(settings.data?.callOutFee ?? 89)} call-out & diagnosis fee, payable after the repair. A deposit may be requested if parts need ordering.</Banner>
      {error ? <Banner tone="bad">{error}</Banner> : null}
      <VerifyEmailCard />
      <Button title={busy || 'Submit request'} busy={!!busy} disabled={!verified} onPress={() => void submit()} />
      {busy ? <Small>{busy}</Small> : null}
    </Screen>
  );
}

const st = StyleSheet.create({ thumb: { width: 72, height: 72, borderRadius: radius.control, backgroundColor: colors.extraLight } });
