import { useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Button, Card, Chip, EmptyState, ErrorState, Field, Loading, ProgressBar, Screen, SectionTitle, Sheet } from '@/components/ui';
import { confirm } from '@/components/ui/Confirm';
import { MonthSwitcher } from '@/components/MonthSwitcher';
import { EXPENSE_CATEGORIES, categoryIcon, categoryLabel } from '@/constants/categories';
import { colors } from '@/constants/theme';
import { useBudgets, useDeleteBudget, useSaveBudget } from '@/hooks/queries';
import { errorMessage } from '@/services/api';
import { useUi } from '@/store/ui';
import { formatINR, parseAmount } from '@/utils/format';
import type { BudgetItem } from '@/types';

export default function Budgets() {
  const router = useRouter();
  const { month, setMonth } = useUi();
  const { data, isLoading, error, refetch, isRefetching } = useBudgets(month);
  const saveBudget = useSaveBudget();
  const deleteBudget = useDeleteBudget();

  const [editing, setEditing] = useState<{ id?: string; category: string } | null>(null);
  const [amount, setAmount] = useState('');
  const [formError, setFormError] = useState('');

  const items = data?.items ?? [];
  const overall = items.find((b) => b.category === 'overall');
  const cats = items.filter((b) => b.category !== 'overall');
  const unused = [{ key: 'overall', label: 'Whole month' }, ...EXPENSE_CATEGORIES].filter((c) => !items.some((b) => b.category === c.key));
  const alerts = items.filter((b) => b.status !== 'ok');

  const open = (b?: BudgetItem, category?: string) => {
    setFormError('');
    setEditing({ id: b?.id, category: b?.category ?? category ?? 'overall' });
    setAmount(b ? String(b.amount) : '');
  };
  const submit = async () => {
    const v = parseAmount(amount);
    if (Number.isNaN(v) || v < 1) return setFormError('Enter a budget amount, like 15000');
    try {
      await saveBudget.mutateAsync({ id: editing!.id, month, category: editing!.category, amount: v });
      setEditing(null);
    } catch (e) {
      setFormError(errorMessage(e));
    }
  };
  const remove = (b: BudgetItem) => confirm('Delete this budget?', `${b.category === 'overall' ? 'Your monthly' : categoryLabel(b.category)} budget will be removed.`, 'Delete', () => deleteBudget.mutate(b.id));

  const card = (b: BudgetItem) => (
    <Card key={b.id} className="mb-3">
      <View className="mb-3 flex-row items-center">
        <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-brand-soft">
          <Ionicons name={b.category === 'overall' ? 'wallet-outline' : categoryIcon(b.category)} size={20} color={colors.brand} />
        </View>
        <View className="flex-1">
          <Text className="font-semibold text-base text-ink">{b.category === 'overall' ? 'Whole month' : categoryLabel(b.category)}</Text>
          <Text className="font-sans text-xs text-ink-mute">Budget {formatINR(b.amount)}</Text>
        </View>
        <Pressable onPress={() => open(b)} hitSlop={8} accessibilityLabel="Edit budget" className="mr-3"><Ionicons name="create-outline" size={20} color={colors.inkSoft} /></Pressable>
        <Pressable onPress={() => remove(b)} hitSlop={8} accessibilityLabel="Delete budget"><Ionicons name="trash-outline" size={20} color={colors.danger} /></Pressable>
      </View>
      <ProgressBar percent={b.percent} status={b.status} />
      <View className="mt-2 flex-row justify-between">
        <Text className="font-sans text-sm text-ink-soft">Spent {formatINR(b.spent)}</Text>
        <Text className={`font-semibold text-sm ${b.status === 'over' ? 'text-danger' : b.status === 'near' ? 'text-warn' : 'text-brand-dark'}`}>{b.remaining >= 0 ? `${formatINR(b.remaining)} left` : `${formatINR(-b.remaining)} over`}</Text>
      </View>
    </Card>
  );

  return (
    <>
      <Screen refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={colors.brand} />}>
        <View className="mb-4 flex-row items-center justify-between">
          <Text className="font-bold text-2xl text-ink">Budgets</Text>
          <MonthSwitcher month={month} onChange={setMonth} />
        </View>

        {isLoading ? <Loading /> : error ? <ErrorState message={errorMessage(error)} onRetry={() => refetch()} /> : (
          <>
            {alerts.map((b) => (
              <Banner key={b.id} tone="warn" text={b.status === 'over' ? `You are over your ${b.category === 'overall' ? 'monthly' : categoryLabel(b.category)} budget by ${formatINR(-b.remaining)}.` : `You have used ${b.percent}% of your ${b.category === 'overall' ? 'monthly' : categoryLabel(b.category)} budget.`} />
            ))}
            {items.length === 0 ? (
              <EmptyState title="No budgets yet" message="A budget is the most you want to spend. Start with one for the whole month." actionLabel="Create a budget" onAction={() => open(undefined, 'overall')} />
            ) : (
              <>
                {overall ? card(overall) : null}
                {cats.length ? <SectionTitle>By category</SectionTitle> : null}
                {cats.map(card)}
              </>
            )}
            {items.length > 0 && unused.length > 0 ? (
              <>
                <SectionTitle>Add a budget</SectionTitle>
                <View className="flex-row flex-wrap">{unused.map((c) => <Chip key={c.key} label={c.label} onPress={() => open(undefined, c.key)} icon="add" />)}</View>
              </>
            ) : null}

            <SectionTitle action="See all" onAction={() => router.push('/goals')}>Savings goals</SectionTitle>
            <Card onPress={() => router.push('/goals')}>
              <View className="flex-row items-center">
                <Ionicons name="flag-outline" size={22} color={colors.brand} />
                <Text className="ml-3 flex-1 font-sans text-sm text-ink-soft">Set goals and add money to them over time.</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.inkMute} />
              </View>
            </Card>
          </>
        )}
      </Screen>

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit budget' : 'New budget'}>
        {formError ? <Banner tone="error" text={formError} /> : null}
        <Text className="mb-3 font-sans text-sm text-ink-soft">{editing?.category === 'overall' ? 'Whole month' : categoryLabel(editing?.category ?? '')} · {month}</Text>
        <Field label="Budget amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" prefix="₹" placeholder="15000" autoFocus />
        <Button title="Save budget" onPress={submit} loading={saveBudget.isPending} />
      </Sheet>
    </>
  );
}
