/** Technician area — only technicians may enter (the Firestore rules enforce the same on the data). */
import { dayLabel } from '@core/time';
import type { Job } from '@shared/types';
import { Redirect, Stack, usePathname } from 'expo-router';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect } from 'react';
import { useAuth } from '../../data/auth';
import { db } from '../../lib/firebase';
import { notificationsReady, phoneNotify } from '../../lib/local-notify';
import { Loading } from '../../ui/kit';
import { colors } from '../../ui/theme';

export default function TechLayout() {
  const { user, role, loading } = useAuth();
  const path = usePathname();
  if (loading) return <Loading />;
  if (!user) return <Redirect href={{ pathname: '/sign-in', params: { next: path } }} />;
  if (role !== 'technician') return <Redirect href="/" />;
  return (
    <>
      <JobWatcher uid={user.uid} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />
    </>
  );
}

const when = (j: Job) => (j.confirmedSlot ? `${dayLabel(j.confirmedSlot.date)}, ${j.confirmedSlot.window}` : 'time to be confirmed');

/**
 * Phone notification when the office assigns a job, changes its booked time or moves it to someone else.
 * Same query as the home screen, so Firestore shares one listener. The first result is only remembered.
 */
function JobWatcher({ uid }: { uid: string }) {
  useEffect(() => {
    void notificationsReady();
    let known: Map<string, Job> | null = null;
    return onSnapshot(query(collection(db, 'jobs'), where('technicianId', '==', uid)), snap => {
      const now = new Map(snap.docs.map(d => [d.id, d.data() as Job]));
      if (known) {
        const notes: [string, string, string?][] = [];
        for (const [id, j] of now) {
          const was = known.get(id);
          if (!was) notes.push([`New job ${j.jobNo}`, `${j.appliance} · ${j.suburb} · ${when(j)}`, id]);
          else if (JSON.stringify(was.confirmedSlot ?? null) !== JSON.stringify(j.confirmedSlot ?? null))
            notes.push([`Time changed · ${j.jobNo}`, `${j.appliance} · ${j.suburb} · now ${when(j)}`, id]);
        }
        for (const [id, j] of known) if (!now.has(id)) notes.push([`Job ${j.jobNo} reassigned`, `${j.appliance} in ${j.suburb} is no longer on your list.`]);
        if (notes.length > 3) void phoneNotify('Your jobs changed', `${notes.length} updates from the office.`, '/tech');
        else notes.forEach(([title, body, id]) => void phoneNotify(title, body, id ? `/tech/job/${id}` : '/tech'));
      }
      known = now;
    }, err => console.error('[firestore] tech job watcher', err));
  }, [uid]);
  return null;
}
