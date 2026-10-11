/**
 * Job detail for the assigned technician (port of the web /tech job card + JobWork cards).
 * Status changes go through the shared updateJobStatus(), which also notifies the customer (in-app + email).
 * Writes made without signal are queued by Firestore and sent when the phone is back online.
 */
import { money, nowNZ } from '@core/time';
import { sparkBackend } from '@core/spark';
import { NEXT_STATUS } from '@shared/constants';
import type { InternalNote, Job, JobStatus } from '@shared/types';
import { router, useLocalSearchParams } from 'expo-router';
import { addDoc, collection, doc, orderBy, query, updateDoc } from 'firebase/firestore';
import { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { errorText, useAuth } from '../../../data/auth';
import { STATUS, jobPhotos, jobTotal, mapsUrl, telUrl } from '../../../data/domain';
import { queueWrite, useLiveDoc, useLiveQuery, type WithId } from '../../../data/live';
import { db } from '../../../lib/firebase';
import { Banner, Body, Button, Card, Field, H1, H2, Loading, Pill, Row, Screen, Small, SyncBanner } from '../../../ui/kit';
import { colors, font, radius, space } from '../../../ui/theme';

const ACTIONS: [JobStatus, string][] = [['in_progress', 'Start repair'], ['awaiting_parts', 'Awaiting parts'], ['completed', 'Mark completed']];

export default function TechJob() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const job = useLiveDoc<Job>(id ? doc(db, 'jobs', id) : null, `job:${id}`);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/tech'));

  if (job.loading) return <Loading />;
  if (!job.data) return <Screen><Button title="‹ My jobs" variant="outline" small onPress={back} /><Banner tone="bad">{job.error === 'permission-denied' ? 'This job is no longer assigned to you.' : 'Job not found.'}</Banner></Screen>;
  const j = job.data;
  const [label, tone] = STATUS[j.status];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <Button title="‹ My jobs" variant="outline" small onPress={back} />
        <View style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}><Small>{j.jobNo}</Small><Pill label={label} tone={tone} /></Row>
          <H1>{j.appliance}</H1>
          <Body muted>{[j.brand, j.model, j.year].filter(Boolean).join(' · ')}</Body>
        </View>
        <SyncBanner offline={job.offline} pending={job.pending} />

        <Card>
          <H2>{j.confirmedSlot ? `${j.confirmedSlot.window}` : 'Not scheduled'}</H2>
          <Body>{j.customerName}</Body>
          <Body muted>{j.address}, {j.suburb}</Body>
          <Row>
            <View style={{ flex: 1 }}><Button title="Open in Maps" variant="secondary" small onPress={() => void Linking.openURL(mapsUrl(j))} /></View>
            <View style={{ flex: 1 }}><Button title={`Call ${j.phone}`} variant="secondary" small onPress={() => void Linking.openURL(telUrl(j.phone))} /></View>
          </Row>
        </Card>

        <Card>
          <H2>Fault</H2>
          <Body>“{j.fault}”</Body>
          {j.errorCode ? <Pill label={`Error ${j.errorCode}`} tone="bad" /> : null}
          <Photos urls={jobPhotos(j)} />
        </Card>

        <StatusCard job={j} />
        <PartsCard job={j} />
        <NotesCard jobId={j.id} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Photos({ urls }: { urls: string[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!urls.length) return <Small>No photos from the customer.</Small>;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(1) }}>
        {urls.map((u, i) => (
          <Pressable key={i} onPress={() => setOpen(u)} accessibilityRole="imagebutton" accessibilityLabel={`Photo ${i + 1} of ${urls.length}`}>
            <Image source={{ uri: u }} style={st.thumb} />
          </Pressable>
        ))}
      </ScrollView>
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <Pressable style={st.viewer} onPress={() => setOpen(null)} accessibilityLabel="Close photo">
          {open ? <Image source={{ uri: open }} style={{ width: '100%', height: '80%' }} resizeMode="contain" /> : null}
          <Text style={st.viewerHint}>Tap to close</Text>
        </Pressable>
      </Modal>
    </>
  );
}

function StatusCard({ job }: { job: WithId<Job> }) {
  const { name } = useAuth();
  const [busy, setBusy] = useState<JobStatus | null>(null);
  const allowed = NEXT_STATUS[job.status];
  const set = async (status: JobStatus, label: string) => {
    setBusy(status);
    await queueWrite(sparkBackend.updateJobStatus({ jobId: job.id, status, by: name }), e => Alert.alert(`${label} not saved`, errorText(e)));
    setBusy(null);
  };
  const confirmThen = (status: JobStatus, label: string) => status === 'completed'
    ? Alert.alert('Mark this job completed?', 'The customer is told the repair is done and the office can bill it.', [
      { text: 'Not yet', style: 'cancel' }, { text: 'Mark completed', onPress: () => void set(status, label) }])
    : void set(status, label);
  const last = (job.timeline || []).slice(-1)[0];
  return (
    <Card>
      <H2>Update status</H2>
      {ACTIONS.map(([k, l]) => (
        <Button key={k} title={job.status === k ? `${l} ✓` : l} variant={job.status === k ? 'primary' : 'outline'} busy={busy === k}
          disabled={!allowed.includes(k) || !!busy} onPress={() => confirmThen(k, l)} />
      ))}
      <Small>The customer is notified of every change.{last ? ` Last update by ${last.by}.` : ''}</Small>
    </Card>
  );
}

function PartsCard({ job }: { job: WithId<Job> }) {
  const [d, setD] = useState({ part: '', qty: '1', unit: '' });
  const [error, setError] = useState('');
  // firestore.rules: a technician may change parts only while working on the job, and never once it is paid.
  const locked = !['in_progress', 'awaiting_parts'].includes(job.status) || job.payment.status === 'paid';
  const save = (parts: Job['parts'], what: string) =>
    queueWrite(updateDoc(doc(db, 'jobs', job.id), { parts, updatedAt: nowNZ() }), e => Alert.alert(`${what} not saved`, errorText(e)));
  const add = async () => {
    const unit = parseFloat(d.unit.replace(/[^0-9.]/g, '')), qty = parseInt(d.qty, 10) || 1;
    if (!d.part.trim() || !(unit >= 0) || qty < 1) return setError('Enter an item name, a quantity and a unit price.');
    setError('');
    await save([...(job.parts || []), { name: d.part.trim(), qty, unit }], 'Item');
    setD({ part: '', qty: '1', unit: '' });
  };
  const remove = (i: number, partName: string) => Alert.alert(`Remove ${partName}?`, undefined, [
    { text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => void save(job.parts.filter((_, k) => k !== i), 'Change') }]);
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}><H2>Parts & costs</H2><Small muted={false}>{money(jobTotal(job))} incl. GST</Small></Row>
      {(job.parts || []).map((p, i) => (
        <Row key={i} style={st.line}>
          <View style={{ flex: 1 }}><Body>{p.name}</Body><Small>{p.qty} × {money(p.unit)}</Small></View>
          <Text style={st.amount}>{money(p.qty * p.unit)}</Text>
          {!locked && <Pressable onPress={() => remove(i, p.name)} accessibilityRole="button" accessibilityLabel={`Remove ${p.name}`} hitSlop={12}><Text style={st.remove}>✕</Text></Pressable>}
        </Row>
      ))}
      <Row style={st.line}>
        <View style={{ flex: 1 }}><Body>Call-out & diagnosis</Body><Small>Fixed fee</Small></View>
        <Text style={st.amount}>{money(job.payment.callOut)}</Text>
      </Row>
      {locked ? <Small>{job.status === 'assigned' ? 'Start the repair to add parts.' : 'Parts are locked for this job.'}</Small> : (
        <View style={{ gap: space(1) }}>
          <Field label="Part or labour item" value={d.part} onChangeText={part => setD({ ...d, part })} />
          <Row>
            <View style={{ flex: 1 }}><Field label="Qty" value={d.qty} onChangeText={qty => setD({ ...d, qty })} keyboardType="number-pad" /></View>
            <View style={{ flex: 2 }}><Field label="Unit price ($)" value={d.unit} onChangeText={unit => setD({ ...d, unit })} keyboardType="decimal-pad" /></View>
          </Row>
          {error ? <Banner tone="bad">{error}</Banner> : null}
          <Button title="Add item" variant="secondary" onPress={() => void add()} />
        </View>
      )}
    </Card>
  );
}

function NotesCard({ jobId }: { jobId: string }) {
  const { name } = useAuth();
  const notes = useLiveQuery<InternalNote>(query(collection(db, 'jobs', jobId, 'internal'), orderBy('at')), `notes:${jobId}`);
  const [text, setText] = useState('');
  const add = async () => {
    if (!text.trim()) return;
    const note: InternalNote = { by: name, at: nowNZ(), text: text.trim() };
    setText('');
    await queueWrite(addDoc(collection(db, 'jobs', jobId, 'internal'), note), e => { setText(note.text); Alert.alert('Note not saved', errorText(e)); });
  };
  return (
    <Card>
      <H2>Internal notes</H2>
      <Small>Office and the assigned technician only — never shown to the customer.</Small>
      {notes.data.map(n => (
        <View key={n.id} style={st.note}>
          <Small muted={false}>{n.by} · {n.at.slice(0, 16).replace('T', ' ')}</Small>
          <Body>{n.text}</Body>
        </View>
      ))}
      {!notes.loading && !notes.data.length && <Small>No notes yet.</Small>}
      <Field label="Add a note" value={text} onChangeText={setText} maxLength={2000} multiline style={{ minHeight: 72, textAlignVertical: 'top', paddingTop: 12 }} />
      <Button title="Add note" variant="secondary" disabled={!text.trim()} onPress={() => void add()} />
    </Card>
  );
}

const st = StyleSheet.create({
  thumb: { width: 96, height: 96, borderRadius: radius.control, backgroundColor: colors.extraLight },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center', padding: space(2) },
  viewerHint: { color: '#FFFFFF', fontFamily: font.medium, marginTop: space(2) },
  line: { flexWrap: 'nowrap', borderBottomWidth: 1, borderBottomColor: colors.extraLight, paddingBottom: space(1) },
  amount: { fontFamily: font.semibold, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  remove: { fontSize: 18, color: colors.badInk, paddingHorizontal: 4 },
  note: { gap: 2, borderLeftWidth: 3, borderLeftColor: colors.secondary, paddingLeft: space(1) },
});
