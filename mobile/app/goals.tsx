import { useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Button, Card, EmptyState, ErrorState, Field, Header, Loading, ProgressBar, Screen, Sheet } from '@/components/ui';
import { DateField } from '@/components/ui/DateField';
import { confirm } from '@/components/ui/Confirm';
import { colors } from '@/constants/theme';
import { useContribute, useDeleteGoal, useGoals, useSaveGoal } from '@/hooks/queries';
import { errorMessage } from '@/services/api';
import { formatDate, formatINR, parseAmount } from '@/utils/format';
import type { Goal } from '@/types';

export default function Goals() {
  const router = useRouter();
  const { data, isLoading, error, refetch, isRefetching } = useGoals();
  const saveGoal = useSaveGoal();
  const contribute = useContribute();
  const deleteGoal = useDeleteGoal();

  const [form, setForm] = useState<{ id?: string } | null>(null);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [date, setDate] = useState<Date | null>(null);
  const [addTo, setAddTo] = useState<Goal | null>(null);
  const [addAmount, setAddAmount] = useState('');
  const [formError, setFormError] = useState('');

  const openForm = (g?: Goal) => {
    setFormError('');
    setForm({ id: g?.id });
    setName(g?.name ?? '');
    setTarget(g ? String(g.targetAmount) : '');
    setDate(g?.targetDate ? new Date(g.targetDate) : null);
  };
  const submitGoal = async () => {
    const t = parseAmount(target);
    if (!name.trim()) return setFormError('Give your goal a name');
    if (Number.isNaN(t) || t < 1) return setFormError('Enter a target amount, like 50000');
    try {
      await saveGoal.mutateAsync({ id: form?.id, name: name.trim(), targetAmount: t, ...(date ? { targetDate: date.toISOString() } : {}) });
      setForm(null);
    } catch (e) {
      setFormError(errorMessage(e));
    }
  };
  const submitAdd = async () => {
    const v = parseAmount(addAmount);
    if (Number.isNaN(v) || v <= 0) return setFormError('Enter an amount more than 0');
    try {
      await contribute.mutateAsync({ id: addTo!.id, amount: v });
      setAddTo(null);
      setAddAmount('');
    } catch (e) {
      setFormError(errorMessage(e));
    }
  };

  const goals = data?.items ?? [];
  return (
    <>
      <Screen refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => refetch()} tintColor={colors.brand} />}>
        <Header title="Savings goals" subtitle="Small steps add up" onBack={() => router.back()} right={<Button title="New" icon="add" small onPress={() => openForm()} />} />
        {isLoading ? <Loading /> : error ? <ErrorState message={errorMessage(error)} onRetry={() => refetch()} /> : goals.length === 0 ? (
          <EmptyState title="No goals yet" message="Try an emergency fund, a new phone, or a trip. Add money whenever you can." actionLabel="Create a goal" onAction={() => openForm()} />
        ) : (
          goals.map((g) => (
            <Card key={g.id} className="mb-3">
              <View className="mb-2 flex-row items-center justify-between">
                <View className="flex-1 pr-2"><Text className="font-semibold text-lg text-ink" numberOfLines={1}>{g.name}</Text>{g.completed ? <Text className="font-medium text-xs text-brand-dark">Goal reached 🎉</Text> : null}</View>
                <Pressable onPress={() => openForm(g)} hitSlop={8} accessibilityLabel="Edit goal" className="mr-3"><Ionicons name="create-outline" size={20} color={colors.inkSoft} /></Pressable>
                <Pressable onPress={() => confirm('Delete this goal?', 'The saved progress for this goal will be removed.', 'Delete', () => deleteGoal.mutate(g.id))} hitSlop={8} accessibilityLabel="Delete goal"><Ionicons name="trash-outline" size={20} color={colors.danger} /></Pressable>
              </View>
              <ProgressBar percent={g.percent} />
              <View className="mt-2 flex-row justify-between">
                <Text className="font-sans text-sm text-ink-soft">Saved {formatINR(g.savedAmount)}</Text>
                <Text className="font-semibold text-sm text-ink">{g.percent}%</Text>
              </View>
              <Text className="mt-0.5 font-sans text-sm text-ink-soft">{g.completed ? `Target ${formatINR(g.targetAmount)}` : `${formatINR(g.remaining)} to go of ${formatINR(g.targetAmount)}`}</Text>
              {g.targetDate && !g.completed ? (
                <Text className="mt-2 font-sans text-xs leading-4 text-ink-mute">
                  Target date {formatDate(g.targetDate)}
                  {g.daysLeft !== null && g.daysLeft > 0 && g.monthlyNeeded ? ` · saving about ${formatINR(g.monthlyNeeded)} a month would get you there (a simple estimate, not a promise)` : g.daysLeft !== null && g.daysLeft <= 0 ? ' · this date has passed, you can edit it' : ''}
                </Text>
              ) : null}
              {!g.completed ? <View className="mt-3"><Button title="Add money" icon="add" variant="secondary" small onPress={() => { setFormError(''); setAddAmount(''); setAddTo(g); }} /></View> : null}
            </Card>
          ))
        )}
        <Text className="mt-2 text-center font-sans text-xs text-ink-mute">Goals only track what you add. They do not move real money.</Text>
      </Screen>

      <Sheet visible={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit goal' : 'New goal'}>
        {formError ? <Banner tone="error" text={formError} /> : null}
        <Field label="Goal name" value={name} onChangeText={setName} placeholder="Emergency fund" maxLength={100} />
        <Field label="Target amount" value={target} onChangeText={setTarget} keyboardType="decimal-pad" prefix="₹" placeholder="50000" />
        <DateField label="Target date (optional)" value={date} onChange={setDate} allowClear minimumDate={new Date()} />
        <Button title="Save goal" onPress={submitGoal} loading={saveGoal.isPending} />
      </Sheet>
      <Sheet visible={!!addTo} onClose={() => setAddTo(null)} title={`Add to ${addTo?.name ?? 'goal'}`}>
        {formError ? <Banner tone="error" text={formError} /> : null}
        <Field label="Amount" value={addAmount} onChangeText={setAddAmount} keyboardType="decimal-pad" prefix="₹" placeholder="1000" autoFocus />
        <Button title="Add" onPress={submitAdd} loading={contribute.isPending} />
      </Sheet>
    </>
  );
}
