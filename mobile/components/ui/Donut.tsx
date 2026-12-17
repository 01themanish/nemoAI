import { Text, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { chartShades, colors } from '@/constants/theme';
import { categoryLabel } from '@/constants/categories';
import { formatINR } from '@/utils/format';

/** Simple donut + legend. Colours are shades of the single brand hue. */
export function Donut({ data, total }: { data: { category: string; amount: number; percent: number }[]; total: number }) {
  const size = 132;
  const stroke = 20;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const top = data.slice(0, 5);
  const restAmount = data.slice(5).reduce((a, d) => a + d.amount, 0);
  const slices = restAmount > 0 ? [...top, { category: 'more', amount: restAmount, percent: Math.round((restAmount / total) * 100) }] : top;

  return (
    <View className="flex-row items-center">
      <View style={{ width: size, height: size }} accessibilityLabel={`Spending breakdown, total ${formatINR(total)}`}>
        <Svg width={size} height={size}>
          <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.line} strokeWidth={stroke} fill="none" />
            {slices.map((s, i) => {
              const len = (s.amount / total) * c;
              const el = <Circle key={s.category} cx={size / 2} cy={size / 2} r={r} stroke={chartShades[i % chartShades.length]} strokeWidth={stroke} fill="none" strokeDasharray={`${Math.max(0, len - 2)} ${c - Math.max(0, len - 2)}`} strokeDashoffset={-offset} />;
              offset += len;
              return el;
            })}
          </G>
        </Svg>
        <View className="absolute inset-0 items-center justify-center">
          <Text className="font-sans text-xs text-ink-mute">Spent</Text>
          <Text className="font-bold text-base text-ink">{formatINR(total)}</Text>
        </View>
      </View>
      <View className="ml-4 flex-1">
        {slices.map((s, i) => (
          <View key={s.category} className="mb-1.5 flex-row items-center">
            <View className="mr-2 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: chartShades[i % chartShades.length] }} />
            <Text className="flex-1 font-sans text-sm text-ink-soft" numberOfLines={1}>{s.category === 'more' ? 'Others' : categoryLabel(s.category)}</Text>
            <Text className="font-semibold text-sm text-ink">{s.percent}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
