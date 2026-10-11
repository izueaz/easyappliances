/** All notifications. Opening this screen marks the unread ones as read (rules let a customer change only `read`). */
import { markAlertRead } from '@core/alerts';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useCustomer } from '../../data/customer';
import { ago } from '../../data/domain';
import { useMinuteTick } from '../../data/live';
import { Body, Button, Card, H1, Screen, Small } from '../../ui/kit';
import { colors, space } from '../../ui/theme';

export default function Alerts() {
  const { alerts, jobs } = useCustomer();
  useMinuteTick();
  const unreadIds = alerts.filter(a => a.channel === 'inapp' && a.read === false).map(a => a.id).join(',');
  useEffect(() => {
    if (!unreadIds) return;
    const t = setTimeout(() => unreadIds.split(',').forEach(id => void markAlertRead(id).catch(() => undefined)), 1500);
    return () => clearTimeout(t);
  }, [unreadIds]);

  return (
    <Screen>
      <Button title="‹ Home" variant="outline" small onPress={() => (router.canGoBack() ? router.back() : router.replace('/customer'))} />
      <H1>Notifications</H1>
      <Card>
        {alerts.length ? alerts.map(a => {
          const job = a.jobNo ? jobs.data.find(j => j.jobNo === a.jobNo) : undefined;
          return (
            <Pressable key={a.id} disabled={!job} onPress={() => job && router.push({ pathname: '/customer/job/[id]', params: { id: job.id } })}
              accessibilityRole={job ? 'link' : undefined}>
              <View style={[st.row, a.read === false && st.unread]}>
                <Body>{a.text}</Body>
                <Small>{ago(a.at)}{job ? ' · tap to open the job' : ''}</Small>
              </View>
            </Pressable>
          );
        }) : <Small>Updates about your jobs appear here.</Small>}
      </Card>
    </Screen>
  );
}

const st = StyleSheet.create({
  row: { gap: 2, paddingVertical: space(1), paddingLeft: space(1), borderLeftWidth: 3, borderLeftColor: 'transparent', borderBottomWidth: 1, borderBottomColor: colors.extraLight },
  unread: { borderLeftColor: colors.primary, backgroundColor: colors.secondaryLight },
});
