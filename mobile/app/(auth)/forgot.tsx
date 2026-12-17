import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, Button, Field, Header, Screen } from '@/components/ui';
import { api, errorMessage } from '@/services/api';

export default function Forgot() {
  const router = useRouter();
  const [step, setStep] = useState<'email' | 'reset' | 'done'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email');
    run(async () => {
      await api.post('/auth/forgot-password', { email: email.trim() }, false);
      setStep('reset');
    });
  };
  const reset = () => {
    if (code.trim().length !== 6) return setError('Enter the 6 digit code');
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return setError('Password needs 8+ characters with a letter and a number');
    run(async () => {
      await api.post('/auth/reset-password', { email: email.trim(), code: code.trim(), newPassword: password }, false);
      setStep('done');
    });
  };

  return (
    <Screen>
      <Header title="Reset password" onBack={() => router.back()} />
      {error ? <Banner tone="error" text={error} /> : null}
      {step === 'email' && (
        <>
          <Text className="mb-5 font-sans text-base leading-6 text-ink-soft">Enter your email and we will send you a 6 digit code.</Text>
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" />
          <Button title="Send code" onPress={sendCode} loading={busy} />
        </>
      )}
      {step === 'reset' && (
        <>
          <Banner tone="info" text="If an account exists for that email, a code is on its way. It expires in 15 minutes." />
          <Field label="6 digit code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" placeholder="123456" />
          <Field label="New password" value={password} onChangeText={setPassword} secure autoCapitalize="none" hint="At least 8 characters with a letter and a number" />
          <Button title="Update password" onPress={reset} loading={busy} />
          <View className="mt-3"><Button title="Use a different email" variant="ghost" onPress={() => setStep('email')} /></View>
        </>
      )}
      {step === 'done' && (
        <>
          <Banner tone="good" text="Password updated. You can log in now." />
          <Button title="Back to log in" onPress={() => router.replace('/(auth)/login')} />
        </>
      )}
    </Screen>
  );
}
