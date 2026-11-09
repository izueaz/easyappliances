/** Customer home (port of web F04 dashboard): book, next appointment, active jobs, notifications, history. */
import { markAlertRead, unreadCount } from '@core/alerts';
import { dayLabel, money } from '@core/time';
import type { Job } from '@shared/types';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../data/auth';
import { useCustomer } from '../../data/customer';
import { FUL, OPEN, STATUS, ago, firstName, jobTotal } from '../../data/domain';
import { useMinuteTick, type WithId } from '../../data/live';
import { Banner, Body, Button, Card, H1, H2, Loading, Pill, Row, Screen, Small, SyncBanner, Wordmark } from '../../ui/kit';
import { colors, font, radius, space } from '../../ui/theme';
import { VerifyEmailCard } from '../../ui/VerifyEmail';

export default function CustomerHome() {
  const { name, signOut } = useAuth();
  const { me, jobs, alerts, orders, cart } = useCustomer();
  useMinuteTick();
  const active = jobs.data.filter(OPEN).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const done = jobs.data.filter(j => !OPEN(j)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const next = active.filter(j => j.confirmedSlot).sort((a, b) => a.confirmedSlot!.date.localeCompare(b.confirmedSlot!.date))[0];
  const unread = unreadCount(alerts);
  const open = (j: WithId<Job>) => router.push({ pathname: '/customer/job/[id]', params: { id: j.id } });

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Wordmark size={18} />
        <Pressable onPress={() => router.push('/customer/alerts')} accessibilityRole="button" accessibilityLabel={`Notifications, ${unread} unread`} hitSlop={8} style={st.bell}>
          <Text style={st.bellIcon}>🔔</Text>
          {unread > 0 && <View style={st.badge}><Text style={st.badgeText}>{unread > 9 ? '9+' : unread}</Text></View>}
        </Pressable>
      </Row>
      <VerifyEmailCard />
      <View style={{ gap: 4 }}>
        <H1>Kia ora, {firstName(me.data?.name ?? name)}</H1>
        <Body muted>{jobs.loading ? 'Loading your jobs…' : `You have ${active.length} active job${active.length === 1 ? '' : 's'}${next ? ` and an appointment on ${dayLabel(next.confirmedSlot!.date)}` : ''}.`}</Body>
      </View>
      <SyncBanner offline={jobs.offline && !jobs.loading} pending={jobs.pending} />
      {!me.loading && !me.data && <Banner tone="warn">We couldn’t find your customer profile. Please finish your details on the website first.</Banner>}

      <Button title="＋  Book a repair" onPress={() => router.push('/customer/book')} disabled={!me.data} />
      <Button title={`🛒  Shop appliances${cart.count ? ` · ${cart.count} in cart` : ''}`} variant="secondary" onPress={() => router.push('/customer/shop')} />

      {next && (
        <Card>
          <H2>Next appointment</H2>
          <Row gap={2} style={{ flexWrap: 'nowrap' }}>
            <View style={st.date}>
              <Text style={st.dateSmall}>{new Date(next.confirmedSlot!.date + 'T12:00').toLocaleDateString('en-NZ', { weekday: 'short' })}</Text>
              <Text style={st.dateBig}>{new Date(next.confirmedSlot!.date + 'T12:00').getDate()}</Text>
              <Text style={st.dateSmall}>{new Date(next.confirmedSlot!.date + 'T12:00').toLocaleDateString('en-NZ', { month: 'short' })}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Body>{next.confirmedSlot!.window}</Body>
              <Small>{next.technicianName ?? 'Technician TBC'} · {next.appliance}</Small>
              <Small>{next.address}, {next.suburb}</Small>
            </View>
          </Row>
          <Button title="Track live" variant="secondary" small onPress={() => open(next)} />
        </Card>
      )}

      <H2>Active jobs</H2>
      {jobs.loading ? <Loading /> : active.length ? active.map(j => <JobCard key={j.id} job={j} onPress={() => open(j)} />)
        : <Card><Body muted>No active jobs. Book a repair when something needs fixing.</Body></Card>}

      <Row style={{ justifyContent: 'space-between' }}>
        <H2>Notifications</H2>
        {unread > 0 && <Pressable onPress={() => alerts.filter(a => a.channel === 'inapp' && a.read === false).forEach(a => void markAlertRead(a.id))} hitSlop={8} accessibilityRole="button">
          <Text style={st.link}>Mark {unread} as read</Text></Pressable>}
      </Row>
      <Card>
        {alerts.length ? alerts.slice(0, 4).map(a => (
          <View key={a.id} style={[st.alert, a.read === false && st.unread]}>
            <Body>{a.text}</Body><Small>{ago(a.at)}</Small>
          </View>
        )) : <Small>Updates about your jobs appear here.</Small>}
        {alerts.length > 4 && <Button title="See all notifications" variant="outline" small onPress={() => router.push('/customer/alerts')} />}
      </Card>

      {orders.data.length > 0 && <>
        <H2>My orders</H2>
        {orders.data.slice(0, 5).map(o => (
          <Pressable key={o.id} onPress={() => router.push({ pathname: '/customer/order/[id]', params: { id: o.id } })} accessibilityRole="button"
            accessibilityLabel={`Order ${o.orderNo}, ${money(o.total)}`}>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}><Body>{o.orderNo} · {money(o.total)}</Body>
                {o.payment.status === 'paid' ? <Pill label={FUL[o.fulfilment][0]} tone={FUL[o.fulfilment][1]} /> : <Pill label="Awaiting payment" tone="warn" />}</Row>
              <Small>{o.items.map(i => `${i.name} × ${i.qty}`).join(', ')}</Small>
            </Card>
          </Pressable>
        ))}
        <Button title={`See all my orders (${orders.data.length})`} variant="outline" small onPress={() => router.push('/customer/orders')} />
      </>}

      {done.length > 0 && <>
        <H2>Service history</H2>
        {done.map(j => (
          <Pressable key={j.id} onPress={() => open(j)} accessibilityRole="button">
            <Card>
              <Row style={{ justifyContent: 'space-between' }}><Body>{j.jobNo} · {j.appliance}</Body>
                {j.payment.status === 'paid' ? <Pill label="Paid" tone="ok" /> : <Pill label={STATUS[j.status][0]} tone={STATUS[j.status][1]} />}</Row>
              <Small>{j.technicianName ?? '—'} · {money(jobTotal(j))}</Small>
            </Card>
          </Pressable>
        ))}
      </>}

      <Button title="My details & notifications" variant="secondary" onPress={() => router.push('/customer/settings')} />
      <Button title="Sign out" variant="outline" onPress={() => void signOut()} />
    </Screen>
  );
}

const STEP = (j: Job) => j.status === 'new' ? 0 : j.status === 'assigned' ? 1 : j.status === 'completed' ? 3 : 2;

function JobCard({ job: j, onPress }: { job: WithId<Job>; onPress: () => void }) {
  const [label, tone] = STATUS[j.status];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Job ${j.jobNo}, ${j.appliance}, ${label}`} style={({ pressed }) => [pressed && { opacity: 0.85 }]}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={st.title}>{j.appliance}</Text><Pill label={label} tone={tone} />
        </Row>
        <Small>Job {j.jobNo || 'pending'} · {j.technicianName ?? 'Awaiting technician'}</Small>
        <View style={st.bar}><View style={[st.barFill, { width: `${(STEP(j) + 1) * 25}%` }]} /></View>
      </Card>
    </Pressable>
  );
}

const st = StyleSheet.create({
  bell: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.extra, alignItems: 'center', justifyContent: 'center' },
  bellIcon: { fontSize: 20 },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.bad, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#FFFFFF', fontFamily: font.bold, fontSize: 11 },
  date: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: space(1), paddingHorizontal: space(2), alignItems: 'center' },
  dateSmall: { color: colors.secondary, fontFamily: font.semibold, fontSize: 12, textTransform: 'uppercase' },
  dateBig: { color: '#FFFFFF', fontFamily: font.bold, fontSize: 28, lineHeight: 32 },
  title: { fontFamily: font.semibold, fontSize: 16, color: colors.ink },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.extraLight, overflow: 'hidden' },
  barFill: { height: 6, backgroundColor: colors.primary, borderRadius: 3 },
  link: { fontFamily: font.semibold, color: colors.primary, fontSize: 14 },
  alert: { gap: 2, paddingVertical: space(0.5), paddingLeft: space(1), borderLeftWidth: 3, borderLeftColor: 'transparent', borderRadius: radius.control / 2 },
  unread: { borderLeftColor: colors.primary, backgroundColor: colors.secondaryLight },
});
