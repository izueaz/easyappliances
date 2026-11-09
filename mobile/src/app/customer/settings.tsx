/** My details & notifications (port of web F12 account settings). Sign-in email/password live on /account. */
import type { NotifyPrefs } from '@shared/types';
import { router } from 'expo-router';
import { updateProfile } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Switch, View } from 'react-native';
import { errorText } from '../../data/auth';
import { useCustomer } from '../../data/customer';
import { queueWrite } from '../../data/live';
import { auth, db } from '../../lib/firebase';
import { makePhone, splitPhone } from '@core/contact';
import { Banner, Body, Button, Card, Field, H1, H2, Loading, PhoneField, Row, Screen, Small } from '../../ui/kit';
import { NOTIFY } from '../../data/domain';
import { colors } from '../../ui/theme';

type Form = { name: string; iso: string; phone: string; address: string; suburb: string; postcode: string; prefs: NotifyPrefs };

export default function CustomerSettings() {
  const { me } = useCustomer();
  const [d, setD] = useState<Form | null>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  if (me.loading) return <Loading />;
  if (!me.data) return <Screen><Banner tone="warn">We couldn’t find your customer profile.</Banner></Screen>;
  const c = me.data;
  const saved = splitPhone(c.phone);
  const form: Form = d ?? { name: c.name, iso: saved.iso, phone: saved.number, address: c.address, suburb: c.suburb, postcode: c.postcode ?? '', prefs: { ...c.prefs } };
  const set = (patch: Partial<Form>) => { setMsg(null); setD({ ...form, ...patch }); };

  const save = async () => {
    if (!form.name.trim()) return setMsg({ tone: 'bad', text: 'Enter your name.' });
    const ph = makePhone(form.iso, form.phone);
    if (ph.error) return setMsg({ tone: 'bad', text: `${ph.error}, so the technician can reach you.` });
    setBusy(true);
    const name = form.name.trim();
    await queueWrite(updateDoc(doc(db, 'customers', c.id), {
      name, phone: ph.phone, address: form.address.trim(), suburb: form.suburb.trim(), postcode: form.postcode.trim(), prefs: form.prefs,
    }), e => setMsg({ tone: 'bad', text: errorText(e) }));
    if (auth.currentUser && auth.currentUser.displayName !== name) void updateProfile(auth.currentUser, { displayName: name }).catch(() => undefined);
    setD(null); setBusy(false); setMsg({ tone: 'ok', text: 'Changes saved.' });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Button title="‹ Home" variant="outline" small onPress={() => (router.canGoBack() ? router.back() : router.replace('/customer'))} />
        <H1>My details</H1>
        <Card>
          <Field label="Full name" value={form.name} onChangeText={name => set({ name })} autoComplete="name" />
          <PhoneField iso={form.iso} number={form.phone} onChange={(iso, phone) => set({ iso, phone })} />
          <Field label="Service address" value={form.address} onChangeText={address => set({ address })} autoComplete="street-address" />
          <Row style={{ flexWrap: 'nowrap' }}>
            <View style={{ flex: 3 }}><Field label="Suburb" value={form.suburb} onChangeText={suburb => set({ suburb })} /></View>
            <View style={{ flex: 2 }}><Field label="Postcode" value={form.postcode} onChangeText={postcode => set({ postcode })} keyboardType="number-pad" maxLength={4} /></View>
          </Row>
          <Small>Sign-in email: {c.email}</Small>
        </Card>
        <Card>
          <H2>Notifications</H2>
          <Small>How we keep you updated about jobs and orders. In-app updates are always on.</Small>
          {NOTIFY.map(([k, label, note]) => (
            <Row key={k} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <View style={{ flex: 1 }}><Body>{label}</Body><Small>{k === 'email' ? c.email : k === 'sms' ? (makePhone(form.iso, form.phone).phone ?? form.phone) : 'Alerts on this phone'}{note ? ` · ${note}` : ''}</Small></View>
              <Switch value={form.prefs[k]} onValueChange={v => set({ prefs: { ...form.prefs, [k]: v } })} accessibilityLabel={label}
                trackColor={{ true: colors.primary, false: colors.extra }} thumbColor="#FFFFFF" />
            </Row>
          ))}
        </Card>
        {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
        <Button title="Save changes" busy={busy} disabled={!d} onPress={() => void save()} />
        <Button title="Change sign-in email or password" variant="secondary" onPress={() => router.push('/account')} />
        <Small>Your profile is shared only with Easy Appliances staff. Technicians see the name, phone and address on jobs assigned to them.</Small>
      </Screen>
    </KeyboardAvoidingView>
  );
}
