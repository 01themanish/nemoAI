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
  email: z.string().trim().min(1, 'Enter your email').email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});
type Form = z.infer<typeof schema>;

export default function Login() {
  const setSession = useAuth((s) => s.setSession);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { control, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const submit = handleSubmit(async (v) => {
    setError('');
    setBusy(true);
    try {
      const res = await api.post<{ token: string; user: User }>('/auth/login', { email: v.email, password: v.password }, false);
      await setSession(res.token, res.user);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen>
      <View className="items-center pb-6 pt-8">
        <Mascot size={110} mood="happy" />
        <Text className="mt-4 font-bold text-3xl text-ink">Welcome back</Text>
        <Text className="mt-1 font-sans text-base text-ink-soft">Log in to see your money at a glance.</Text>
      </View>
      {error ? <Banner tone="error" text={error} /> : null}
      <Controller control={control} name="email" render={({ field }) => (
        <Field label="Email" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.email?.message} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
      )} />
      <Controller control={control} name="password" render={({ field }) => (
        <Field label="Password" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.password?.message} secure autoCapitalize="none" autoComplete="password" textContentType="password" placeholder="Your password" onSubmitEditing={submit} />
      )} />
      <View className="-mt-2 mb-5 items-end">
        <Link href="/(auth)/forgot" asChild><Pressable hitSlop={10}><Text className="font-medium text-sm text-brand">Forgot password?</Text></Pressable></Link>
      </View>
      <Button title="Log in" onPress={submit} loading={busy} />
      <View className="mt-6 flex-row justify-center">
        <Text className="font-sans text-sm text-ink-soft">New to Nemo AI? </Text>
        <Link href="/(auth)/signup" asChild><Pressable hitSlop={10}><Text className="font-semibold text-sm text-brand">Create an account</Text></Pressable></Link>
      </View>
    </Screen>
  );
}
