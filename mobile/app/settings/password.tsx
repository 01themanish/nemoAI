import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Button, Field, Header, Screen } from '@/components/ui';
import { api, errorMessage } from '@/services/api';

export default function ChangePassword() {
  const router = useRouter();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!current) return setError('Enter your current password');
    if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next)) return setError('New password needs 8+ characters with a letter and a number');
    setError('');
    setBusy(true);
    try {
      await api.post('/users/me/change-password', { currentPassword: current, newPassword: next });
      setDone(true);
      setCurrent('');
      setNext('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <Header title="Change password" onBack={() => router.back()} />
      {error ? <Banner tone="error" text={error} /> : null}
      {done ? <Banner tone="good" text="Your password has been changed." /> : null}
      <Field label="Current password" value={current} onChangeText={setCurrent} secure autoCapitalize="none" />
      <Field label="New password" value={next} onChangeText={setNext} secure autoCapitalize="none" hint="At least 8 characters with a letter and a number" />
      <Button title="Update password" onPress={save} loading={busy} />
    </Screen>
  );
}
