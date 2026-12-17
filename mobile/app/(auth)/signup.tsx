import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Banner, Button, Field, Screen } from '@/components/ui';
import { Mascot } from '@/components/Mascot';
import { api, errorMessage } from '@/services/api';
import { useAuth } from '@/store/auth';
import type { User } from '@/types';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80),
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email'),
  password: z.string().min(8, 'Use at least 8 characters').regex(/[A-Za-z]/, 'Add at least one letter').regex(/\d/, 'Add at least one number'),
});
type Form = z.infer<typeof schema>;

export default function Signup() {
  const setSession = useAuth((s) => s.setSession);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { control, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' } });

  const submit = handleSubmit(async (v) => {
    setError('');
    setBusy(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/signup', v, false);
      await setSession(res.token, res.user); // the route guard then sends new users to onboarding
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen>
      <View className="items-center pb-6 pt-6">
        <Mascot size={96} mood="celebrate" />
        <Text className="mt-4 font-bold text-3xl text-ink">Create your account</Text>
        <Text className="mt-1 text-center font-sans text-base text-ink-soft">Takes less than a minute. No bank login needed.</Text>
      </View>
      {error ? <Banner tone="error" text={error} /> : null}
      <Controller control={control} name="name" render={({ field }) => (
        <Field label="Your name" value={field.value} onChangeText={field.onChange} error={errors.name?.message} autoComplete="name" textContentType="name" placeholder="Asha" />
      )} />
      <Controller control={control} name="email" render={({ field }) => (
        <Field label="Email" value={field.value} onChangeText={field.onChange} error={errors.email?.message} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
      )} />
      <Controller control={control} name="password" render={({ field }) => (
        <Field label="Password" value={field.value} onChangeText={field.onChange} error={errors.password?.message} hint="At least 8 characters with a letter and a number" secure autoCapitalize="none" textContentType="newPassword" placeholder="Create a password" onSubmitEditing={submit} />
      )} />
      <Button title="Create account" onPress={submit} loading={busy} />
      <Text className="mt-4 text-center font-sans text-xs leading-4 text-ink-mute">Your data is private to your account. We never ask for your bank login.</Text>
      <View className="mt-5 flex-row justify-center">
        <Text className="font-sans text-sm text-ink-soft">Already have an account? </Text>
        <Link href="/(auth)/login" asChild><Pressable hitSlop={10}><Text className="font-semibold text-sm text-brand">Log in</Text></Pressable></Link>
      </View>
    </Screen>
  );
}
