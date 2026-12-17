import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import { categoryIcon, categoryLabel } from '@/constants/categories';
import { formatINR, formatShortDate } from '@/utils/format';
import type { Transaction } from '@/types';

export function TransactionRow({ tx, onPress }: { tx: Transaction; onPress?: () => void }) {
  const income = tx.type === 'income';
  const title = tx.description?.trim() || (income ? tx.source || categoryLabel(tx.category) : categoryLabel(tx.category));
  return (
    <Pressable onPress={onPress} className="flex-row items-center py-3 active:opacity-70" accessibilityRole="button" accessibilityLabel={`${income ? 'Income' : 'Expense'} ${formatINR(tx.amount)}, ${title}`}>
      <View className={`mr-3 h-11 w-11 items-center justify-center rounded-2xl ${income ? 'bg-brand-soft' : 'bg-canvas'}`}>
        <Ionicons name={categoryIcon(tx.category)} size={20} color={income ? colors.brand : colors.inkSoft} />
      </View>
      <View className="flex-1 pr-2">
        <Text className="font-medium text-base text-ink" numberOfLines={1}>{title}</Text>
        <Text className="mt-0.5 font-sans text-xs text-ink-mute">{categoryLabel(tx.category)} · {formatShortDate(tx.date)}{tx.origin === 'import' ? ' · Imported' : ''}</Text>
      </View>
      <Text className={`font-semibold text-base ${income ? 'text-brand-dark' : 'text-ink'}`}>{income ? '+' : '-'}{formatINR(tx.amount)}</Text>
    </Pressable>
  );
}
