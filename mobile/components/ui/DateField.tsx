import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import { formatDate } from '@/utils/format';

export function DateField({ label, value, onChange, allowClear, minimumDate, maximumDate }: { label: string; value: Date | null; onChange: (d: Date | null) => void; allowClear?: boolean; minimumDate?: Date; maximumDate?: Date }) {
  const [open, setOpen] = useState(false);
  const handle = (e: DateTimePickerEvent, d?: Date) => {
    if (Platform.OS === 'android') setOpen(false);
    if (e.type === 'set' && d) {
      // Noon avoids a timezone shift moving the date to the previous/next day.
      onChange(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0));
    }
  };
  return (
    <View className="mb-4">
      <Text className="mb-1.5 font-medium text-sm text-ink-soft">{label}</Text>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={`${label}: ${value ? formatDate(value) : 'not set'}`} className="flex-row items-center rounded-2xl border border-line bg-white px-4 py-3.5">
        <Ionicons name="calendar-outline" size={20} color={colors.inkSoft} />
        <Text className={`ml-3 flex-1 font-sans text-base ${value ? 'text-ink' : 'text-ink-mute'}`}>{value ? formatDate(value) : 'Choose a date'}</Text>
        {allowClear && value ? (
          <Pressable onPress={() => onChange(null)} hitSlop={10} accessibilityLabel="Clear date"><Ionicons name="close-circle" size={20} color={colors.inkMute} /></Pressable>
        ) : null}
      </Pressable>
      {open ? <DateTimePicker value={value ?? new Date()} mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'} onChange={handle} minimumDate={minimumDate} maximumDate={maximumDate} /> : null}
    </View>
  );
}
