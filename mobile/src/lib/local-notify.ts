/**
 * Phone notifications on the Spark plan: LOCAL notifications raised by the app's own Firestore listeners while it is
 * open or recently used. No push server, no FCM key, no device tokens — true background push needs Cloud Functions
 * (Blaze), so a closed app only catches up the next time it opens (the in-app list is always complete).
 * Expo Go (SDK 53+) refuses to load expo-notifications at all, so there it is skipped: in-app alerts only.
 * Phone notifications need our own build (`npx expo run:android` or the EAS APK).
 */
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import type { NotificationResponse } from 'expo-notifications';

type NotificationsModule = typeof import('expo-notifications');
let Notifications: NotificationsModule | null = null;
if (Constants.executionEnvironment !== ExecutionEnvironment.StoreClient) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    Notifications = require('expo-notifications');
  } catch (e) {
    console.warn('[notify] notifications unavailable', e);
  }
}

const CHANNEL = 'job-updates';

Notifications?.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let ready: Promise<boolean> | null = null;
/** Creates the Android channel and asks once for permission (Android 13+ needs it). Resolves false if refused. */
export function notificationsReady(): Promise<boolean> {
  const N = Notifications;
  if (!N) return Promise.resolve(false);
  ready ??= (async () => {
    if (Platform.OS === 'android')
      await N.setNotificationChannelAsync(CHANNEL, { name: 'Job updates', importance: N.AndroidImportance.HIGH });
    const now = await N.getPermissionsAsync();
    if (now.granted) return true;
    if (!now.canAskAgain) return false;
    return (await N.requestPermissionsAsync()).granted;
  })().catch(e => { console.warn('[notify] setup failed', e); ready = null; return false; });
  return ready;
}

/** Shows a notification now. `open` is the screen a tap goes to. Silently does nothing without permission. */
export async function phoneNotify(title: string, body: string, open?: string): Promise<void> {
  if (!Notifications || !(await notificationsReady())) return;
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: open ? { open } : {} },
    trigger: Platform.OS === 'android' ? { channelId: CHANNEL } : null,
  }).catch(e => console.warn('[notify] not shown', e));
}

/** Root layout: a tap on a notification opens its screen (the area layouts still check the role). */
export function useNotificationTaps(): void {
  useEffect(() => {
    const N = Notifications;
    if (!N) return;
    const go = (r: NotificationResponse | null) => {
      const open = r?.notification.request.content.data?.open;
      if (typeof open === 'string' && open.startsWith('/')) router.push(open as Href);
    };
    const cold = setTimeout(() => go(N.getLastNotificationResponse()), 0);   // after the navigator mounts
    const sub = N.addNotificationResponseReceivedListener(go);
    return () => { clearTimeout(cold); sub.remove(); };
  }, []);
}

/**
 * Turns a live list into "what's new": the first batch is only remembered (no flood of old items on sign-in), then each
 * later batch reports the items not seen before. More than `max` at once (e.g. after a day offline) → one summary.
 */
export function newItemTracker<T>(id: (t: T) => string, max = 3) {
  let seen: Set<string> | null = null;
  return (items: T[]): { fresh: T[]; summary: boolean } => {
    const fresh = seen ? items.filter(t => !seen!.has(id(t))) : [];
    seen = new Set([...(seen ?? []), ...items.map(id)]);
    return { fresh, summary: fresh.length > max };
  };
}
