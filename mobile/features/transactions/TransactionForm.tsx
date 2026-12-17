import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Banner, Button, Chip, ErrorState, Field, Header, Loading, Screen, Segmented } from '@/components/ui';
import { DateField } from '@/components/ui/DateField';
import { confirm } from '@/components/ui/Confirm';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/constants/categories';
import { useDeleteTransaction, useSaveTransaction } from '@/hooks/queries';
import { api, errorMessage } from '@/services/api';
import { parseAmount } from '@/utils/format';
import type { Transaction } from '@/types';

export function TransactionForm({ id }: { id?: string }) {
  const router = useRouter();
  const save = useSaveTransaction();
  const del = useDeleteTransaction();
  const existing = useQuery({ queryKey: ['transaction', id], enabled: !!id, queryFn: () => api.get<{ item: Transaction }>(`/transactions/${id}`) });

  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [source, setSource] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState<Date>(new Date());
  const [error, setError] = useState('');
  const [hydrated, setHydrated] = useState(!id);

  useEffect(() => {
    const t = existing.data?.item;
    if (!t || hydrated) return;
    setType(t.type);
    setAmount(String(t.amount));
    setCategory(t.category);
    setSource(t.source && t.source !== t.category ? t.source : '');
    setDescription(t.description ?? '');
    setDate(new Date(t.date));
    setHydrated(true);
  }, [existing.data, hydrated]);

  const cats = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const submit = async () => {
    setError('');
    const value = parseAmount(amount);
    if (Number.isNaN(value) || value <= 0) return setError('Enter an amount more than 0, like 250 or 1,200.50');
    if (!category) return setError(type === 'expense' ? 'Pick a category' : 'Pick where this income came from');
    try {
      await save.mutateAsync({ id, type, amount: value, category, description: description.trim(), date: date.toISOString(), ...(type === 'income' ? { source: source.trim() || category } : {}) });
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const remove = () =>
    confirm('Delete this transaction?', 'This cannot be undone.', 'Delete', async () => {
      try {
        await del.mutateAsync(id!);
        router.back();
      } catch (e) {
        setError(errorMessage(e));
      }
    });

  if (id && existing.isLoading) return <Screen><Loading /></Screen>;
  if (id && existing.error) return <Screen><Header title="Transaction" onBack={() => router.back()} /><ErrorState message={errorMessage(existing.error)} onRetry={() => existing.refetch()} /></Screen>;

  return (
    <Screen>
      <Header title={id ? 'Edit transaction' : 'Add transaction'} onBack={() => router.back()} />
      {error ? <Banner tone="error" text={error} /> : null}
      <Segmented value={type} onChange={(t) => { setType(t); setCategory(''); }} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
      <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" prefix="₹" placeholder="0" autoFocus={!id} />
      <Text className="mb-2 font-medium text-sm text-ink-soft">{type === 'expense' ? 'Category' : 'Source'}</Text>
      <View className="mb-2 flex-row flex-wrap">
        {cats.map((c) => <Chip key={c.key} label={c.label} icon={c.icon} selected={category === c.key} onPress={() => setCategory(c.key)} />)}
      </View>
      {type === 'income' ? <Field label="Source name (optional)" value={source} onChangeText={setSource} placeholder="Employer or client name" /> : null}
      <Field label="Note (optional)" value={description} onChangeText={setDescription} placeholder={type === 'expense' ? 'What was it for?' : 'Any details'} maxLength={300} />
      <DateField label="Date" value={date} onChange={(d) => d && setDate(d)} maximumDate={new Date(Date.now() + 86_400_000)} />
      <Button title={id ? 'Save changes' : 'Save'} onPress={submit} loading={save.isPending} />
      {id ? <View className="mt-3"><Button title="Delete" variant="ghost" onPress={remove} loading={del.isPending} /></View> : null}
    </Screen>
  );
}
