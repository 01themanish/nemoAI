import { useEffect, useState } from 'react';
import { Linking, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Device from 'expo-device';
import { Banner, Card, Chip, ErrorState, Header, Loading, Screen } from '@/components/ui';
import { colors } from '@/constants/theme';
import { useNotificationPrefs, useSaveNotificationPrefs } from '@/hooks/queries';
import { errorMessage } from '@/services/api';
import { cancelDailyReminder, registerPushToken, requestPermission, scheduleDailyReminder } from '@/services/notifications';
import type { NotificationPrefs } from '@/types';

const TYPES: { key: keyof Omit<NotificationPrefs, 'reminderHour'>; title: string; sub: string }[] = [
  { key: 'dailyReminder', title: 'Daily reminder', sub: 'A nudge to add what you spent today' },
  { key: 'budgetAlerts', title: 'Budget alerts', sub: 'When you are close to or over a budget' },
  { key: 'goalReminders', title: 'Savings goal reminders', sub: 'A weekly nudge to add to your goals' },
  { key: 'unusualSpending', title: 'Unusual spending', sub: 'When a purchase is much bigger than usual' },
  { key: 'monthlySummary', title: 'Monthly summary', sub: 'A recap on the 1st of each month' },
];
const HOURS = [[8, '8 am'], [12, '12 pm'], [18, '6 pm'], [20, '8 pm'], [21, '9 pm']] as const;

export default function NotificationSettings() {
  const router = useRouter();
  const { data, isLoading, error, refetch } = useNotificationPrefs();
  const save = useSaveNotificationPrefs();
  const [message, setMessage] = useState<{ tone: 'info' | 'warn' | 'error' | 'good'; text: string } | null>(null);
  const prefs = data?.preferences;

  // Keep the on-device daily reminder in line with the saved setting.
  useEffect(() => {
    if (!prefs) return;
    if (prefs.dailyReminder) requestPermission().then(async (ok) => { if (ok) await scheduleDailyReminder(prefs.reminderHour); }).catch(() => undefined);
    else cancelDailyReminder();
  }, [prefs?.dailyReminder, prefs?.reminderHour]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = async (patch: Partial<NotificationPrefs>) => {
    setMessage(null);
    try {
      const turningOn = Object.values(patch).some((v) => v === true);
      if (turningOn) {
        const granted = await requestPermission();
        if (!granted) {
          setMessage({ tone: 'warn', text: 'Notifications are blocked for this app. Turn them on in your phone settings to get reminders.' });
          return;
        }
        const reg = await registerPushToken();
        if (reg === 'unsupported' && !Device.isDevice) setMessage({ tone: 'info', text: 'Alerts from the server need a real phone. Emulators cannot receive them.' });
      }
      await save.mutateAsync(patch);
    } catch (e) {
      setMessage({ tone: 'error', text: errorMessage(e) });
    }
  };

  return (
    <Screen>
      <Header title="Notifications" onBack={() => router.back()} />
      {isLoading ? <Loading /> : error || !prefs ? <ErrorState message={errorMessage(error)} onRetry={() => refetch()} /> : (
        <>
          {message ? <Banner tone={message.tone} text={message.text} /> : null}
          <Card className="py-1">
            {TYPES.map((t, i) => (
              <View key={t.key} className={`flex-row items-center py-3.5 ${i > 0 ? 'border-t border-line' : ''}`}>
                <View className="mr-3 flex-1"><Text className="font-medium text-base text-ink">{t.title}</Text><Text className="mt-0.5 font-sans text-xs text-ink-mute">{t.sub}</Text></View>
                <Switch value={prefs[t.key]} onValueChange={(v) => change({ [t.key]: v })} trackColor={{ true: colors.brand, false: colors.line }} thumbColor="#fff" accessibilityLabel={t.title} />
              </View>
            ))}
          </Card>
          {prefs.dailyReminder ? (
            <>
              <Text className="mb-2 mt-5 font-medium text-sm text-ink-soft">Reminder time</Text>
              <View className="flex-row flex-wrap">{HOURS.map(([h, l]) => <Chip key={h} label={l} selected={prefs.reminderHour === h} onPress={() => change({ reminderHour: h })} />)}</View>
            </>
          ) : null}
          <Text onPress={() => Linking.openSettings()} className="mt-5 text-center font-medium text-sm text-brand">Open phone notification settings</Text>
        </>
      )}
    </Screen>
  );
}
