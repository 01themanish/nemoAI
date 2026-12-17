import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Banner, Button, Card, Field, Row, Screen, Sheet } from '@/components/ui';
import { confirm } from '@/components/ui/Confirm';
import { Mascot } from '@/components/Mascot';
import { api, errorMessage } from '@/services/api';
import { cancelDailyReminder, unregisterPushToken } from '@/services/notifications';
import { useAuth } from '@/store/auth';
import { APP_VERSION } from '@/constants/config';

export default function Profile() {
  const router = useRouter();
  const qc = useQueryClient();
  const { user, logout } = useAuth();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    await unregisterPushToken(); // needs the token, so do this before logging out
    await cancelDailyReminder();
    qc.clear();
    await logout();
  };

  const deleteAccount = async () => {
    if (!password) return setError('Enter your password to confirm');
    setError('');
    setBusy(true);
    try {
      await api.post('/users/me/delete', { password });
      await cancelDailyReminder();
      qc.clear();
      setDeleteOpen(false);
      await logout();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Screen>
        <View className="mb-5 items-center">
          <Mascot size={84} mood="happy" />
          <Text className="mt-3 font-bold text-2xl text-ink">{user?.name}</Text>
          <Text className="font-sans text-sm text-ink-soft">{user?.email}</Text>
        </View>

        <Card className="py-1">
          <Row icon="person-outline" title="Edit profile" subtitle="Your name" onPress={() => router.push('/settings/edit-profile')} />
          <Row icon="wallet-outline" title="Financial information" subtitle="Income, spending, savings and goals" onPress={() => router.push('/onboarding/edit')} />
          <Row icon="flag-outline" title="Savings goals" onPress={() => router.push('/goals')} />
          <Row icon="document-text-outline" title="Import bank statement" subtitle="From a PDF" onPress={() => router.push('/import')} />
        </Card>

        <Card className="mt-4 py-1">
          <Row icon="notifications-outline" title="Notifications" onPress={() => router.push('/settings/notifications')} />
          <Row icon="cash-outline" title="Currency" subtitle="Indian Rupee (₹)" onPress={() => router.push('/settings/currency')} />
          <Row icon="lock-closed-outline" title="Change password" onPress={() => router.push('/settings/password')} />
          <Row icon="shield-checkmark-outline" title="Privacy" onPress={() => router.push('/settings/privacy')} />
        </Card>

        <Card className="mt-4 py-1">
          <Row icon="log-out-outline" title="Log out" onPress={() => confirm('Log out?', 'You will need to log in again.', 'Log out', signOut)} />
          <Row icon="trash-outline" title="Delete account" subtitle="Removes all your data for good" danger onPress={() => { setPassword(''); setError(''); setDeleteOpen(true); }} />
        </Card>
        <Text className="mt-5 text-center font-sans text-xs text-ink-mute">Nemo AI · version {APP_VERSION}</Text>
      </Screen>

      <Sheet visible={deleteOpen} onClose={() => setDeleteOpen(false)} title="Delete your account?">
        <Banner tone="warn" text="This permanently deletes your profile, transactions, budgets, goals and chats. It cannot be undone." />
        {error ? <Banner tone="error" text={error} /> : null}
        <Field label="Enter your password to confirm" value={password} onChangeText={setPassword} secure autoCapitalize="none" />
        <Button title="Delete everything" variant="danger" onPress={deleteAccount} loading={busy} />
        <View className="mt-2"><Button title="Keep my account" variant="ghost" onPress={() => setDeleteOpen(false)} /></View>
      </Sheet>
    </>
  );
}
