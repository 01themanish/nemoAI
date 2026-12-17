import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import { monthKey, monthLabel, shiftMonth } from '@/utils/format';

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const isCurrent = month === monthKey();
  return (
    <View className="flex-row items-center">
      <Pressable onPress={() => onChange(shiftMonth(month, -1))} hitSlop={10} accessibilityLabel="Previous month" className="h-9 w-9 items-center justify-center rounded-full bg-white">
        <Ionicons name="chevron-back" size={18} color={colors.ink} />
      </Pressable>
      <Text className="mx-3 min-w-[120px] text-center font-semibold text-base text-ink">{monthLabel(month)}</Text>
      <Pressable onPress={() => !isCurrent && onChange(shiftMonth(month, 1))} disabled={isCurrent} hitSlop={10} accessibilityLabel="Next month" className={`h-9 w-9 items-center justify-center rounded-full bg-white ${isCurrent ? 'opacity-30' : ''}`}>
        <Ionicons name="chevron-forward" size={18} color={colors.ink} />
      </Pressable>
    </View>
  );
}
