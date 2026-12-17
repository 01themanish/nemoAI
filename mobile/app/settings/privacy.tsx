import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Header, Screen } from '@/components/ui';

const items: [string, string][] = [
  ['What we store', 'Your account details, the financial information you enter, your transactions, budgets, goals and Nemo chats. These are saved in a cloud database and linked only to your account.'],
  ['Who can see it', 'Only you, when you are logged in. Every request is checked against your account on the server.'],
  ['Bank statements', 'A PDF you upload is read on our server to find transactions, then discarded. Only the transactions you confirm are saved. We never ask for your bank login or card details.'],
  ['Nemo and AI', 'To answer you, Nemo sends your question and a summary of your own figures (totals, budgets, goals, recent transactions) to Google Gemini. Do not type passwords or card numbers into chat.'],
  ['Passwords', 'Passwords are stored as a one-way hash, never in plain text.'],
  ['Notifications', 'If you turn on alerts, your device sends us a push token so we can notify you. You can turn each type off in Notifications.'],
  ['Your control', 'You can edit or delete any record, delete chats, and delete your whole account from the Profile tab. Deleting your account removes all your data.'],
];

export default function Privacy() {
  const router = useRouter();
  return (
    <Screen>
      <Header title="Privacy" onBack={() => router.back()} />
      {items.map(([t, b]) => (
        <Card key={t} className="mb-3">
          <Text className="mb-1 font-semibold text-base text-ink">{t}</Text>
          <Text className="font-sans text-sm leading-5 text-ink-soft">{b}</Text>
        </Card>
      ))}
      <Text className="mt-1 text-center font-sans text-xs leading-4 text-ink-mute">Nemo gives general guidance based on your own numbers. It is not a certified financial advisor and cannot promise investment returns.</Text>
    </Screen>
  );
}
