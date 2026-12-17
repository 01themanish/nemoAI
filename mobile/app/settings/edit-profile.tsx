import { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Button, Field, Header, Screen } from '@/components/ui';
import { api, errorMessage } from '@/services/api';
import { useAuth } from '@/store/auth';
import type { User } from '@/types';

export default function EditProfile() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name.trim()) return setError('Please enter your name');
    setError('');
    setBusy(true);
    try {
      const res = await api.patch<{ user: User }>('/users/me', { name: name.trim() });
      setUser(res.user);
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <Header title="Edit profile" onBack={() => router.back()} />
      {error ? <Banner tone="error" text={error} /> : null}
      <Field label="Name" value={name} onChangeText={setName} maxLength={80} />
      <Field label="Email" value={user?.email ?? ''} editable={false} hint="Email cannot be changed in this version" />
      <Button title="Save" onPress={save} loading={busy} />
    </Screen>
  );
}
