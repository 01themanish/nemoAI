import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Card, Chip, EmptyState, ErrorState, Loading, Segmented, shadow } from '@/components/ui';
import { MonthSwitcher } from '@/components/MonthSwitcher';
import { TransactionRow } from '@/components/TransactionRow';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/constants/categories';
import { colors } from '@/constants/theme';
import { useSummary, useTransactions } from '@/hooks/queries';
import { errorMessage } from '@/services/api';
import { useUi } from '@/store/ui';
import { formatINR } from '@/utils/format';
import type { Transaction } from '@/types';

export default function Transactions() {
  const router = useRouter();
  const { month, setMonth } = useUi();
  const [type, setType] = useState<'all' | 'income' | 'expense'>('all');
  const [category, setCategory] = useState('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Wait for the user to stop typing before searching.
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchText.trim()), 350);
    return () => clearTimeout(t);
  }, [searchText]);

  const filters = useMemo(() => ({ month, ...(type !== 'all' ? { type } : {}), ...(category ? { category } : {}), ...(search ? { search } : {}) }), [month, type, category, search]);
  const list = useTransactions(filters);
  const summary = useSummary(month);
  const items: Transaction[] = list.data?.pages.flatMap((p) => p.items) ?? [];
  const cats = type === 'income' ? INCOME_CATEGORIES : type === 'expense' ? EXPENSE_CATEGORIES : [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES.filter((c) => !EXPENSE_CATEGORIES.some((e) => e.key === c.key))];
  const activeFilters = (category ? 1 : 0) + (type !== 'all' ? 1 : 0);

  const header = (
    <View className="px-5 pt-4">
      <View className="mb-4 flex-row items-center justify-between">
        <Text className="font-bold text-2xl text-ink">Transactions</Text>
        <MonthSwitcher month={month} onChange={setMonth} />
      </View>
      <View className="mb-4 flex-row gap-3">
        <Card className="flex-1 p-3"><Text className="font-sans text-xs text-ink-mute">Income</Text><Text className="mt-0.5 font-bold text-lg text-brand-dark">{formatINR(summary.data?.income ?? 0)}</Text></Card>
        <Card className="flex-1 p-3"><Text className="font-sans text-xs text-ink-mute">Spent</Text><Text className="mt-0.5 font-bold text-lg text-ink">{formatINR(summary.data?.expense ?? 0)}</Text></Card>
      </View>
      <View className="mb-3 flex-row items-center gap-2">
        <View className="flex-1 flex-row items-center rounded-2xl border border-line bg-white px-3">
          <Ionicons name="search" size={18} color={colors.inkMute} />
          <TextInput value={searchText} onChangeText={setSearchText} placeholder="Search notes or category" placeholderTextColor={colors.inkMute} className="ml-2 flex-1 py-3 font-sans text-base text-ink" returnKeyType="search" accessibilityLabel="Search transactions" />
          {searchText ? <Pressable onPress={() => setSearchText('')} hitSlop={10} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={18} color={colors.inkMute} /></Pressable> : null}
        </View>
        <Pressable onPress={() => setShowFilters((s) => !s)} accessibilityLabel="Filters" className={`h-12 w-12 items-center justify-center rounded-2xl ${activeFilters ? 'bg-brand' : 'bg-white border border-line'}`}>
          <Ionicons name="options-outline" size={22} color={activeFilters ? '#fff' : colors.ink} />
        </Pressable>
      </View>
      {showFilters ? (
        <View className="mb-2">
          <Segmented value={type} onChange={(t) => { setType(t); setCategory(''); }} options={[{ value: 'all', label: 'All' }, { value: 'expense', label: 'Expenses' }, { value: 'income', label: 'Income' }]} />
          <View className="flex-row flex-wrap">
            <Chip label="All categories" selected={!category} onPress={() => setCategory('')} />
            {cats.map((c) => <Chip key={c.key} label={c.label} selected={category === c.key} onPress={() => setCategory(category === c.key ? '' : c.key)} />)}
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top']}>
      <FlatList
        data={items}
        keyExtractor={(t) => t.id}
        ListHeaderComponent={header}
        renderItem={({ item, index }) => (
          <View className="mx-5 bg-white px-4" style={[index === 0 ? { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 4 } : null, index === items.length - 1 ? { borderBottomLeftRadius: 24, borderBottomRightRadius: 24, paddingBottom: 4 } : null]}>
            <View className={index > 0 ? 'border-t border-line' : ''}><TransactionRow tx={item} onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: item.id } })} /></View>
          </View>
        )}
        ListEmptyComponent={
          list.isLoading ? <Loading /> : list.error ? <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} /> : search || category || type !== 'all' ? (
            <EmptyState title="No matches" message="Try a different search or clear the filters." mood="thinking" />
          ) : (
            <EmptyState title="No transactions this month" message="Add one with the + button, or import a bank statement PDF." actionLabel="Add a transaction" onAction={() => router.push('/transaction/new')} />
          )
        }
        ListFooterComponent={list.isFetchingNextPage ? <ActivityIndicator color={colors.brand} style={{ margin: 16 }} /> : <View style={{ height: 120 }} />}
        onEndReached={() => list.hasNextPage && !list.isFetchingNextPage && list.fetchNextPage()}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={list.isRefetching && !list.isFetchingNextPage} onRefresh={() => { list.refetch(); summary.refetch(); }} tintColor={colors.brand} />}
        keyboardShouldPersistTaps="handled"
      />
      <View className="absolute bottom-5 right-5 items-end gap-3">
        <Pressable onPress={() => router.push('/import')} style={shadow} accessibilityRole="button" accessibilityLabel="Import bank statement" className="flex-row items-center rounded-full bg-white px-4 py-3 active:opacity-80">
          <Ionicons name="document-text-outline" size={20} color={colors.brandDark} />
          <Text className="ml-2 font-semibold text-sm text-brand-dark">Import PDF</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/transaction/new')} style={shadow} accessibilityRole="button" accessibilityLabel="Add transaction" className="flex-row items-center rounded-full bg-brand px-5 py-4 active:opacity-80">
          <Ionicons name="add" size={22} color="#fff" />
          <Text className="ml-1.5 font-semibold text-base text-white">Add</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
