import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { api } from './api';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const DAILY_ID = 'nemo-daily-reminder';

async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Nemo reminders', importance: Notifications.AndroidImportance.DEFAULT, lightColor: '#0F9D8A' });
  }
}

/** Asks for permission (once) and returns whether notifications are allowed. */
export async function requestPermission(): Promise<boolean> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

/** Registers this device for server pushes (budget alerts etc.). Needs a real device and an EAS project id. */
export async function registerPushToken(): Promise<'ok' | 'denied' | 'unsupported'> {
  if (!Device.isDevice) return 'unsupported';
  if (!(await requestPermission())) return 'denied';
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return 'unsupported';
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.post('/users/me/push-token', { token: data });
    return 'ok';
  } catch {
    return 'unsupported';
  }
}

export async function unregisterPushToken() {
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId || !Device.isDevice) return;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.delete('/users/me/push-token', { token: data });
  } catch {}
}

/** Local daily reminder. Works offline and without a server, so it is the reliable one. */
export async function scheduleDailyReminder(hour: number) {
  await cancelDailyReminder();
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_ID,
    content: { title: 'Quick money check', body: 'Did you spend anything today? Add it in a few taps.', data: { screen: 'add' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: 'default' },
  });
}
export async function cancelDailyReminder() {
  await Notifications.cancelScheduledNotificationAsync(DAILY_ID).catch(() => undefined);
}
