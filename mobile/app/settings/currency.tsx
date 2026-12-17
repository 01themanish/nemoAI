import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Card, Header, Screen } from '@/components/ui';
import { colors } from '@/constants/theme';

export default function Currency() {
  const router = useRouter();
  return (
    <Screen>
      <Header title="Currency" onBack={() => router.back()} />
      <Card className="flex-row items-center">
        <View className="mr-3 h-11 w-11 items-center justify-center rounded-full bg-brand-soft"><Text className="font-bold text-lg text-brand-dark">₹</Text></View>
        <View className="flex-1"><Text className="font-semibold text-base text-ink">Indian Rupee (INR)</Text><Text className="font-sans text-xs text-ink-mute">Amounts use Indian grouping, like ₹1,25,000</Text></View>
        <Ionicons name="checkmark-circle" size={24} color={colors.brand} />
      </Card>
      <View className="mt-4"><Banner tone="info" text="Indian Rupee is the only currency in this version. All totals, budgets and Nemo's answers use ₹." /></View>
    </Screen>
  );
}
