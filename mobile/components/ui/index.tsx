import { ReactNode, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControlProps, ScrollView, Text, TextInput, TextInputProps, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import { Mascot, Mood } from '../Mascot';

export const shadow = { shadowColor: '#0B1B33', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 } as const;

/** Standard screen: safe area + optional scroll + consistent padding. */
export function Screen({ children, scroll = true, refreshControl, padded = true, bottomPad = 24 }: { children: ReactNode; scroll?: boolean; refreshControl?: React.ReactElement<RefreshControlProps>; padded?: boolean; bottomPad?: number }) {
  const body = scroll ? (
    <ScrollView refreshControl={refreshControl} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: padded ? 20 : 0, paddingBottom: bottomPad }} showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View className="flex-1" style={{ padding: padded ? 20 : 0 }}>{children}</View>
  );
  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>{body}</KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Header({ title, subtitle, right, onBack }: { title: string; subtitle?: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <View className="mb-4 flex-row items-center justify-between">
      <View className="flex-1 flex-row items-center">
        {onBack && (
          <Pressable onPress={onBack} accessibilityLabel="Go back" hitSlop={10} className="-ml-1 mr-2 h-10 w-10 items-center justify-center rounded-full">
            <Ionicons name="chevron-back" size={24} color={colors.ink} />
          </Pressable>
        )}
        <View className="flex-1">
          <Text className="font-bold text-2xl text-ink">{title}</Text>
          {subtitle ? <Text className="mt-0.5 font-sans text-sm text-ink-soft">{subtitle}</Text> : null}
        </View>
      </View>
      {right}
    </View>
  );
}

export function Card({ children, className = '', onPress }: { children: ReactNode; className?: string; onPress?: () => void }) {
  const Comp: any = onPress ? Pressable : View;
  return (
    <Comp onPress={onPress} style={shadow} className={`rounded-3xl bg-white p-4 ${className}`}>
      {children}
    </Comp>
  );
}

export function SectionTitle({ children, action, onAction }: { children: string; action?: string; onAction?: () => void }) {
  return (
    <View className="mb-3 mt-6 flex-row items-center justify-between">
      <Text className="font-semibold text-lg text-ink">{children}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text className="font-medium text-sm text-brand">{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

type BtnVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export function Button({ title, onPress, variant = 'primary', loading, disabled, icon, small }: { title: string; onPress: () => void; variant?: BtnVariant; loading?: boolean; disabled?: boolean; icon?: keyof typeof Ionicons.glyphMap; small?: boolean }) {
  const styles: Record<BtnVariant, { box: string; text: string; spinner: string }> = {
    primary: { box: 'bg-brand', text: 'text-white', spinner: '#fff' },
    secondary: { box: 'bg-brand-soft', text: 'text-brand-dark', spinner: colors.brand },
    danger: { box: 'bg-danger', text: 'text-white', spinner: '#fff' },
    ghost: { box: 'bg-transparent', text: 'text-ink-soft', spinner: colors.inkSoft },
  };
  const s = styles[variant];
  const off = disabled || loading;
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!loading }} className={`flex-row items-center justify-center rounded-2xl ${small ? 'px-4 py-2.5' : 'px-5 py-4'} ${s.box} ${off ? 'opacity-50' : 'active:opacity-80'}`}>
      {loading ? <ActivityIndicator color={s.spinner} /> : (
        <>
          {icon ? <Ionicons name={icon} size={18} color={variant === 'primary' || variant === 'danger' ? '#fff' : colors.brandDark} style={{ marginRight: 8 }} /> : null}
          <Text className={`font-semibold ${small ? 'text-sm' : 'text-base'} ${s.text}`}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
  prefix?: string;
  secure?: boolean;
}
export function Field({ label, error, hint, prefix, secure, ...rest }: FieldProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(!!secure);
  return (
    <View className="mb-4">
      <Text className="mb-1.5 font-medium text-sm text-ink-soft">{label}</Text>
      <View className={`flex-row items-center rounded-2xl border bg-white px-4 ${error ? 'border-danger' : focused ? 'border-brand' : 'border-line'}`}>
        {prefix ? <Text className="mr-1 font-semibold text-base text-ink-soft">{prefix}</Text> : null}
        <TextInput
          {...rest}
          secureTextEntry={hidden}
          onFocus={(e) => { setFocused(true); rest.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); rest.onBlur?.(e); }}
          placeholderTextColor={colors.inkMute}
          accessibilityLabel={label}
          className="flex-1 py-3.5 font-sans text-base text-ink"
        />
        {secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.inkMute} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text className="mt-1 font-sans text-xs text-danger">{error}</Text> : hint ? <Text className="mt-1 font-sans text-xs text-ink-mute">{hint}</Text> : null}
    </View>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!selected }} className={`mb-2 mr-2 flex-row items-center rounded-full border px-4 py-2.5 ${selected ? 'border-brand bg-brand' : 'border-line bg-white'}`}>
      {icon ? <Ionicons name={icon} size={16} color={selected ? '#fff' : colors.inkSoft} style={{ marginRight: 6 }} /> : null}
      <Text className={`font-medium text-sm ${selected ? 'text-white' : 'text-ink-soft'}`}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View className="mb-4 flex-row rounded-2xl bg-line/60 p-1">
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} className={`flex-1 items-center rounded-xl py-2.5 ${value === o.value ? 'bg-white' : ''}`} style={value === o.value ? shadow : undefined} accessibilityRole="button" accessibilityState={{ selected: value === o.value }}>
          <Text className={`font-semibold text-sm ${value === o.value ? 'text-ink' : 'text-ink-mute'}`}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function ProgressBar({ percent, status = 'ok' }: { percent: number; status?: 'ok' | 'near' | 'over' }) {
  const color = status === 'over' ? colors.danger : status === 'near' ? colors.warn : colors.brand;
  return (
    <View className="h-2.5 overflow-hidden rounded-full bg-line" accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.min(100, Math.max(0, percent)) }}>
      <View style={{ width: `${Math.min(100, Math.max(0, percent))}%`, backgroundColor: color }} className="h-full rounded-full" />
    </View>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View className="items-center justify-center py-16">
      <Mascot size={72} mood="thinking" />
      <Text className="mt-3 font-sans text-sm text-ink-soft">{label}</Text>
    </View>
  );
}

export function EmptyState({ title, message, mood = 'happy', actionLabel, onAction }: { title: string; message: string; mood?: Mood; actionLabel?: string; onAction?: () => void }) {
  return (
    <View className="items-center px-6 py-10">
      <Mascot size={84} mood={mood} />
      <Text className="mt-4 text-center font-semibold text-lg text-ink">{title}</Text>
      <Text className="mb-5 mt-1.5 text-center font-sans text-sm leading-5 text-ink-soft">{message}</Text>
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} small /> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <EmptyState title="Oops, that did not work" message={message} mood="worried" actionLabel={onRetry ? 'Try again' : undefined} onAction={onRetry} />;
}

export function Banner({ tone, text }: { tone: 'info' | 'warn' | 'good' | 'error'; text: string }) {
  const map = { info: ['bg-brand-soft', 'text-brand-dark', 'information-circle'], good: ['bg-brand-soft', 'text-brand-dark', 'checkmark-circle'], warn: ['bg-warn-soft', 'text-ink', 'alert-circle'], error: ['bg-danger-soft', 'text-danger', 'close-circle'] } as const;
  const [bg, fg, icon] = map[tone];
  const iconColor = tone === 'error' ? colors.danger : tone === 'warn' ? colors.warn : colors.brand;
  return (
    <View className={`mb-3 flex-row items-start rounded-2xl p-3 ${bg}`}>
      <Ionicons name={icon as any} size={20} color={iconColor} style={{ marginTop: 1 }} />
      <Text className={`ml-2 flex-1 font-sans text-sm leading-5 ${fg}`}>{text}</Text>
    </View>
  );
}

/** Bottom sheet style modal for forms. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable className="flex-1 bg-black/40" onPress={onClose} accessibilityLabel="Close" />
        <View className="max-h-[88%] rounded-t-3xl bg-canvas px-5 pb-8 pt-4">
          <View className="mb-3 flex-row items-center justify-between">
            <Text className="font-bold text-xl text-ink">{title}</Text>
            <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close"><Ionicons name="close" size={24} color={colors.inkSoft} /></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Row({ icon, title, subtitle, right, onPress, danger }: { icon: keyof typeof Ionicons.glyphMap; title: string; subtitle?: string; right?: ReactNode; onPress?: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} className="flex-row items-center py-3.5 active:opacity-70" accessibilityRole={onPress ? 'button' : undefined}>
      <View className={`mr-3 h-10 w-10 items-center justify-center rounded-full ${danger ? 'bg-danger-soft' : 'bg-brand-soft'}`}>
        <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.brand} />
      </View>
      <View className="flex-1">
        <Text className={`font-medium text-base ${danger ? 'text-danger' : 'text-ink'}`}>{title}</Text>
        {subtitle ? <Text className="mt-0.5 font-sans text-xs text-ink-mute">{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.inkMute} /> : null)}
    </Pressable>
  );
}
