/** Technician home — own jobs grouped by day, availability, sync state. Same data and rules as the web /tech page. */
import { dayLabel, nowNZ } from '@core/time';
import type { Job, Technician, TechStatus } from '@shared/types';
import { router } from 'expo-router';
import { collection, doc, query, updateDoc, where } from 'firebase/firestore';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { errorText, useAuth } from '../../data/auth';
import { OPEN, STATUS, TSTAT, bySlot, firstName, type Tone } from '../../data/domain';
import { queueWrite, useLiveDoc, useLiveQuery, type WithId } from '../../data/live';
import { db } from '../../lib/firebase';
import { Body, Button, Card, Chips, H1, H2, Loading, Pill, Row, Screen, Segmented, Small, SyncBanner, Wordmark } from '../../ui/kit';
import { colors, font, space } from '../../ui/theme';

export default function TechHome() {
  const { user, name, signOut } = useAuth();
  const uid = user!.uid;
  const jobs = useLiveQuery<Job>(query(collection(db, 'jobs'), where('technicianId', '==', uid)), `tech-jobs:${uid}`);
  const me = useLiveDoc<Technician>(doc(db, 'technicians', uid), `tech:${uid}`);
  const [tab, setTab] = useState<'open' | 'done'>('open');

  const open = jobs.data.filter(OPEN);
  const list = [...jobs.data].filter(j => (tab === 'open' ? OPEN(j) : !OPEN(j))).sort(bySlot);
  if (tab === 'done') list.reverse();
  const groups = groupByDay(list);

  const setStatus = (status: TechStatus) =>
    void queueWrite(updateDoc(doc(db, 'technicians', uid), { status }), e => Alert.alert('Availability not saved', errorText(e)));

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}><Wordmark size={18} /><Small>Technician</Small></Row>
      <View style={{ gap: 4 }}>
        <H1>Kia ora, {firstName(name)}</H1>
        <Body muted>{jobs.loading ? 'Loading your jobs…' : `${open.length} open job${open.length === 1 ? '' : 's'} assigned to you.`}</Body>
      </View>
      <SyncBanner offline={jobs.offline && !jobs.loading} pending={jobs.pending || me.pending} />

      {me.data && (
        <Card>
          <H2>My availability</H2>
          <Chips value={me.data.status} onChange={setStatus}
            options={(Object.keys(TSTAT) as TechStatus[]).map(k => [k, TSTAT[k][0]])} />
          <Small>The office sees this on the dispatch board.</Small>
        </Card>
      )}

      <Segmented value={tab} onChange={setTab} options={[['open', `Open jobs (${open.length})`], ['done', 'Completed']]} />

      {jobs.loading ? <Loading /> : jobs.error ? <Card><Body>Couldn’t load your jobs ({jobs.error}). Reopen the app to retry.</Body></Card>
        : !list.length ? <Card><Body muted>{tab === 'done' ? 'No completed jobs yet.' : 'No open jobs — the office will assign your next one.'}</Body></Card>
        : groups.map(([label, js]) => (
          <View key={label} style={{ gap: space(1) }}>
            <Text style={st.day}>{label}</Text>
            {js.map(j => <JobRow key={j.id} job={j} />)}
          </View>
        ))}

      <Button title="My sign-in (email & password)" variant="secondary" onPress={() => router.push('/account')} />
      <Button title="Sign out" variant="outline" onPress={() => void signOut()} />
    </Screen>
  );
}

function JobRow({ job: j }: { job: WithId<Job> }) {
  const [label, tone] = STATUS[j.status];
  return (
    <Pressable onPress={() => router.push({ pathname: '/tech/job/[id]', params: { id: j.id } })} accessibilityRole="button"
      accessibilityLabel={`${j.jobNo}, ${j.appliance}, ${label}, ${j.confirmedSlot?.window ?? 'not scheduled'}, ${j.suburb}`}
      style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={st.jobNo}>{j.jobNo} · {j.appliance}</Text>
          <Pill label={label} tone={tone as Tone} />
        </Row>
        <Body>{j.confirmedSlot?.window ?? 'Not scheduled'} · {j.suburb}</Body>
        <Small>{j.customerName} — “{j.fault}”</Small>
      </Card>
    </Pressable>
  );
}

/** "Today", "Tomorrow", "Thu 9 Oct" … with unscheduled jobs last. */
function groupByDay(list: WithId<Job>[]): [string, WithId<Job>[]][] {
  const today = nowNZ().slice(0, 10);
  const tomorrow = nowNZ(new Date(Date.now() + 86400000)).slice(0, 10);
  const out: [string, WithId<Job>[]][] = [];
  for (const j of list) {
    const d = j.confirmedSlot?.date;
    const label = !d ? 'Not scheduled' : d === today ? 'Today' : d === tomorrow ? 'Tomorrow' : dayLabel(d);
    const g = out.find(x => x[0] === label);
    if (g) g[1].push(j); else out.push([label, [j]]);
  }
  return out;
}

const st = StyleSheet.create({
  day: { fontFamily: font.semibold, fontSize: 13, color: colors.ink2, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: space(1) },
  jobNo: { fontFamily: font.semibold, fontSize: 16, color: colors.ink, flexShrink: 1 },
});
