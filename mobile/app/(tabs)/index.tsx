import { RefreshControl, Text, View, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Card, EmptyState, ErrorState, Loading, ProgressBar, Screen, SectionTitle, shadow } from '@/components/ui';
import { Donut } from '@/components/ui/Donut';
import { MonthSwitcher } from '@/components/MonthSwitcher';
import { TransactionRow } from '@/components/TransactionRow';
import { Mascot } from '@/components/Mascot';
import { categoryLabel } from '@/constants/categories';
import { colors } from '@/constants/theme';
import { useDashboard } from '@/hooks/queries';
import { errorMessage } from '@/services/api';
import { useAuth } from '@/store/auth';
import { useUi } from '@/store/ui';
import { formatINR } from '@/utils/format';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

function Stat({ label, value, tag }: { label: string; value: number; tag?: string }) {
  return (
    <View className="flex-1">
      <Text className="font-sans text-xs text-ink-mute">{label}</Text>
      <Text className="mt-0.5 font-bold text-lg text-ink">{formatINR(value)}</Text>
      {tag ? <Text className="font-sans text-[10px] text-warn">{tag}</Text> : null}
    </View>
  );
}

export default function Home() {
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const { month, setMonth } = useUi();
  const { data, isLoading, error, refetch, isRefetching } = useDashboard(month);

  const addTx = () => router.push('/transaction/new');
  const body = () => {
    if (isLoading) return <Loading label="Getting your numbers…" />;
    if (error || !data) return <ErrorState message={errorMessage(error)} onRetry={() => refetch()} />;
    const d = data;
    const estimated = d.income.basis === 'estimated';
    return (
      <>
        <Card className="bg-white">
          <Text className="font-sans text-sm text-ink-soft">Money left this month</Text>
          <Text className={`mt-1 font-bold text-4xl ${d.balance.value < 0 ? 'text-danger' : 'text-ink'}`} accessibilityLabel={`Money left ${formatINR(d.balance.value)}`}>{formatINR(d.balance.value)}</Text>
          <Text className="mt-1 font-sans text-xs text-ink-mute">Income you added minus what you spent</Text>
          <View className="my-4 h-px bg-line" />
          <View className="flex-row">
            <Stat label="Income" value={d.income.value} tag={estimated ? 'Your estimate' : undefined} />
            <Stat label="Spent" value={d.expense.value} />
            <Stat label="Savings" value={(d.savings.current ?? 0) + d.savings.inGoals} tag={d.savings.current != null ? 'Your estimate' : undefined} />
          </View>
        </Card>
        {estimated ? <View className="mt-3"><Banner tone="info" text="Income shows what you told us during setup. Add your income as a transaction to track it for real." /></View> : null}

        {d.transactionCount === 0 ? (
          <EmptyState title="Nothing here yet" message="Add your first expense or income and Nemo will start building your picture." actionLabel="Add a transaction" onAction={addTx} />
        ) : null}

        {d.insights.length > 0 && d.transactionCount > 0 ? (
          <>
            <SectionTitle>Nemo says</SectionTitle>
            <Card>
              <View className="flex-row">
                <Mascot size={48} mood={d.insights.some((i) => i.tone === 'warn') ? 'worried' : 'happy'} animate={false} />
                <View className="ml-3 flex-1">
                  {d.insights.map((i) => (
                    <Text key={i.id} className="mb-1.5 font-sans text-sm leading-5 text-ink">• {i.text}</Text>
                  ))}
                </View>
              </View>
              <Pressable onPress={() => router.push('/(tabs)/nemo')} hitSlop={8} className="mt-1 self-start"><Text className="font-medium text-sm text-brand">Ask Nemo more</Text></Pressable>
            </Card>
          </>
        ) : null}

        <SectionTitle action="Set up" onAction={() => router.push('/(tabs)/budgets')}>Monthly budget</SectionTitle>
        {d.budget ? (
          <Card>
            <View className="mb-2 flex-row items-end justify-between">
              <Text className="font-bold text-xl text-ink">{formatINR(d.budget.spent)} <Text className="font-sans text-sm text-ink-mute">of {formatINR(d.budget.amount)}</Text></Text>
              <Text className={`font-semibold text-sm ${d.budget.status === 'over' ? 'text-danger' : 'text-ink-soft'}`}>{d.budget.percent}%</Text>
            </View>
            <ProgressBar percent={d.budget.percent} status={d.budget.status} />
            <Text className="mt-2 font-sans text-sm text-ink-soft">{d.budget.remaining >= 0 ? `${formatINR(d.budget.remaining)} left to spend` : `Over budget by ${formatINR(-d.budget.remaining)}`}</Text>
          </Card>
        ) : (
          <Card onPress={() => router.push('/(tabs)/budgets')}>
            <View className="flex-row items-center">
              <Ionicons name="pie-chart-outline" size={22} color={colors.brand} />
              <Text className="ml-3 flex-1 font-sans text-sm text-ink-soft">Set a monthly budget to see how you are doing.</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMute} />
            </View>
          </Card>
        )}

        {d.byCategory.length > 0 ? (
          <>
            <SectionTitle>Where your money went</SectionTitle>
            <Card><Donut data={d.byCategory} total={d.expense.value} /></Card>
          </>
        ) : null}

        <SectionTitle action={d.goals.length ? 'See all' : 'Add goal'} onAction={() => router.push('/goals')}>Savings goals</SectionTitle>
        {d.goals.length === 0 ? (
          <Card onPress={() => router.push('/goals')}>
            <View className="flex-row items-center">
              <Ionicons name="flag-outline" size={22} color={colors.brand} />
              <Text className="ml-3 flex-1 font-sans text-sm text-ink-soft">Create a goal, like an emergency fund, and add money to it over time.</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.inkMute} />
            </View>
          </Card>
        ) : (
          d.goals.map((g) => (
            <Card key={g.id} className="mb-3" onPress={() => router.push('/goals')}>
              <View className="mb-2 flex-row justify-between"><Text className="font-semibold text-base text-ink" numberOfLines={1}>{g.name}</Text><Text className="font-semibold text-sm text-brand-dark">{g.percent}%</Text></View>
              <ProgressBar percent={g.percent} />
              <Text className="mt-2 font-sans text-xs text-ink-soft">{formatINR(g.savedAmount)} saved of {formatINR(g.targetAmount)}</Text>
            </Card>
          ))
        )}

        <SectionTitle action={d.recent.length ? 'See all' : undefined} onAction={() => router.push('/(tabs)/transactions')}>Recent activity</SectionTitle>
        {d.recent.length === 0 ? (
          <Text className="font-sans text-sm text-ink-mute">No transactions yet.</Text>
        ) : (
          <Card className="py-1">
            {d.recent.map((t, i) => (
              <View key={t.id} className={i > 0 ? 'border-t border-line' : ''}><TransactionRow tx={t} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: t.id } })} /></View>
            ))}
          </Card>
        )}
        {d.byCategory[0] ? <Text className="mt-4 text-center font-sans text-xs text-ink-mute">Biggest spend: {categoryLabel(d.byCategory[0].category)}</Text> : null}
      </>
    );
  };

  return (
    <View className="flex-1 bg-canvas">
      <Screen refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={colors.brand} />} bottomPad={110}>
        <View className="mb-4 flex-row items-center justify-between">
          <View className="flex-1">
            <Text className="font-sans text-sm text-ink-soft">{greeting()},</Text>
            <Text className="font-bold text-2xl text-ink" numberOfLines={1}>{user?.name?.split(' ')[0] ?? 'there'}</Text>
          </View>
          <MonthSwitcher month={month} onChange={setMonth} />
        </View>
        {body()}
      </Screen>
      <Pressable onPress={addTx} accessibilityRole="button" accessibilityLabel="Add transaction" style={shadow} className="absolute bottom-5 right-5 flex-row items-center rounded-full bg-brand px-5 py-4 active:opacity-80">
        <Ionicons name="add" size={22} color="#fff" />
        <Text className="ml-1.5 font-semibold text-base text-white">Add</Text>
      </Pressable>
    </View>
  );
}
