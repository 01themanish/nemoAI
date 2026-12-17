import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Banner, Button, Chip, Field, Loading, Screen } from '@/components/ui';
import { Mascot, Mood } from '@/components/Mascot';
import { api, errorMessage } from '@/services/api';
import { useAuth } from '@/store/auth';
import { useProfile, useSaveProfile } from '@/hooks/queries';
import { parseAmount } from '@/utils/format';
import type { User } from '@/types';

const AGE_RANGES = ['Under 18', '18-24', '25-34', '35-44', '45-54', '55+'];
const EMPLOYMENT = [['employed', 'Employed'], ['self_employed', 'Self-employed'], ['student', 'Student'], ['unemployed', 'Not working'], ['retired', 'Retired'], ['other', 'Other']] as const;
const FREQUENCY = [['monthly', 'Monthly'], ['biweekly', 'Every 2 weeks'], ['weekly', 'Weekly'], ['irregular', 'Irregular']] as const;
const EXPENSE_FIELDS = [['rent', 'Rent'], ['groceries', 'Groceries'], ['transport', 'Transport'], ['utilities', 'Electricity and bills'], ['shopping', 'Shopping'], ['entertainment', 'Entertainment'], ['subscriptions', 'Subscriptions'], ['healthcare', 'Healthcare'], ['other', 'Other expenses']] as const;
const GOALS = [['emergency_savings', 'Build emergency savings'], ['reduce_expenses', 'Reduce expenses'], ['pay_off_debt', 'Pay off debt'], ['major_purchase', 'Save for a major purchase'], ['improve_habits', 'Improve financial habits']] as const;
const CHALLENGES = [['difficulty_saving', 'Difficulty saving'], ['overspending', 'Overspending'], ['managing_income', 'Managing monthly income'], ['tracking_expenses', 'Tracking expenses'], ['lack_of_planning', 'Lack of financial planning']] as const;

const STEPS: { title: string; sub: string; mood: Mood }[] = [
  { title: 'About you', sub: 'Just a few basics so Nemo can say hello properly.', mood: 'happy' },
  { title: 'Your income', sub: 'Roughly is fine. You can change this any time.', mood: 'happy' },
  { title: 'Monthly spending', sub: 'About how much do you spend each month? Leave blank anything you are unsure of.', mood: 'thinking' },
  { title: 'Savings and loans', sub: 'This helps Nemo give realistic tips. Skip what you like.', mood: 'thinking' },
  { title: 'Your goals', sub: 'Pick everything that matters to you right now.', mood: 'celebrate' },
  { title: 'What is hard right now?', sub: 'Nemo will keep these in mind. No judgement here.', mood: 'happy' },
];

const toNum = (s: string) => {
  const n = parseAmount(s);
  return Number.isNaN(n) ? undefined : n;
};
const str = (n?: number) => (n === undefined || n === null ? '' : String(n));

export function OnboardingFlow({ editing = false }: { editing?: boolean }) {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const { data, isLoading, error, refetch } = useProfile();
  const save = useSaveProfile();

  const [step, setStep] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [err, setErr] = useState('');
  const [name, setName] = useState(user?.name ?? '');
  const [ageRange, setAgeRange] = useState('');
  const [employment, setEmployment] = useState('');
  const [occupation, setOccupation] = useState('');
  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [primarySource, setPrimarySource] = useState('');
  const [frequency, setFrequency] = useState('');
  const [extraName, setExtraName] = useState('');
  const [extraAmount, setExtraAmount] = useState('');
  const [extras, setExtras] = useState<{ name: string; amount?: number }[]>([]);
  const [expenses, setExpenses] = useState<Record<string, string>>({});
  const [currentSavings, setCurrentSavings] = useState('');
  const [totalDebt, setTotalDebt] = useState('');
  const [repayments, setRepayments] = useState('');
  const [otherCommit, setOtherCommit] = useState('');
  const [goals, setGoals] = useState<string[]>([]);
  const [challenges, setChallenges] = useState<string[]>([]);

  // Resume where the user left off (or load answers for editing).
  useEffect(() => {
    const p = data?.profile;
    if (!p || hydrated) return;
    setAgeRange(p.personal?.ageRange ?? '');
    setEmployment(p.personal?.employmentStatus ?? '');
    setOccupation(p.personal?.occupation ?? '');
    setMonthlyIncome(str(p.income?.monthlyIncome));
    setPrimarySource(p.income?.primarySource ?? '');
    setFrequency(p.income?.salaryFrequency ?? '');
    setExtras(p.income?.additionalSources ?? []);
    setExpenses(Object.fromEntries(Object.entries(p.expenses ?? {}).map(([k, v]) => [k, str(v)])));
    setCurrentSavings(str(p.savings?.currentSavings));
    setTotalDebt(str(p.savings?.totalDebt));
    setRepayments(str(p.savings?.monthlyRepayments));
    setOtherCommit(str(p.savings?.otherCommitments));
    setGoals(p.goals ?? []);
    setChallenges(p.challenges ?? []);
    if (!editing && p.onboardingStep && p.onboardingStep < STEPS.length) setStep(p.onboardingStep);
    setHydrated(true);
  }, [data, hydrated, editing]);

  const payloadFor = (s: number): Record<string, unknown> => {
    switch (s) {
      case 0: return { personal: { ...(ageRange ? { ageRange } : {}), ...(employment ? { employmentStatus: employment } : {}), ...(occupation.trim() ? { occupation: occupation.trim() } : {}) } };
      case 1: return { income: { ...(toNum(monthlyIncome) !== undefined ? { monthlyIncome: toNum(monthlyIncome) } : {}), ...(primarySource.trim() ? { primarySource: primarySource.trim() } : {}), ...(frequency ? { salaryFrequency: frequency } : {}), additionalSources: extras } };
      case 2: return { expenses: Object.fromEntries(EXPENSE_FIELDS.flatMap(([k]) => (toNum(expenses[k] ?? '') !== undefined ? [[k, toNum(expenses[k])]] : []))) };
      case 3: return { savings: { ...(toNum(currentSavings) !== undefined ? { currentSavings: toNum(currentSavings) } : {}), ...(toNum(totalDebt) !== undefined ? { totalDebt: toNum(totalDebt) } : {}), ...(toNum(repayments) !== undefined ? { monthlyRepayments: toNum(repayments) } : {}), ...(toNum(otherCommit) !== undefined ? { otherCommitments: toNum(otherCommit) } : {}) } };
      case 4: return { goals };
      default: return { challenges };
    }
  };

  const validate = (s: number): string => {
    const numeric: [string, string][] = s === 1 ? [[monthlyIncome, 'Monthly income']] : s === 2 ? EXPENSE_FIELDS.map(([k, l]) => [expenses[k] ?? '', l] as [string, string]) : s === 3 ? [[currentSavings, 'Current savings'], [totalDebt, 'Total debt'], [repayments, 'Monthly repayments'], [otherCommit, 'Other commitments']] : [];
    for (const [v, label] of numeric) if (v.trim() && Number.isNaN(parseAmount(v))) return `${label}: enter a valid amount, like 2500`;
    if (s === 0 && !name.trim()) return 'Please enter your name';
    return '';
  };

  const next = async (skip: boolean) => {
    setErr('');
    if (!skip) {
      const v = validate(step);
      if (v) return setErr(v);
    }
    const last = step === STEPS.length - 1;
    try {
      // Skipped steps save nothing but still advance. Answers are saved on every "Next" so progress is never lost.
      const body: Record<string, unknown> = skip ? {} : payloadFor(step);
      if (!skip && step === 0 && name.trim() && name.trim() !== user?.name) {
        const res = await api.patch<{ user: User }>('/users/me', { name: name.trim() });
        setUser(res.user);
      }
      await save.mutateAsync({ ...body, onboardingStep: Math.min(step + 1, STEPS.length), ...(last ? { completed: true } : {}) });
      if (last) {
        if (user) setUser({ ...user, onboardingCompleted: true });
        router.replace(editing ? '/(tabs)/profile' : '/(tabs)');
      } else setStep(step + 1);
    } catch (e) {
      setErr(errorMessage(e));
    }
  };

  const toggle = (list: string[], set: (v: string[]) => void, key: string) => set(list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
  const progress = useMemo(() => ((step + 1) / STEPS.length) * 100, [step]);

  if (isLoading) return <Screen><Loading /></Screen>;
  if (error) return <Screen><Banner tone="error" text={errorMessage(error)} /><Button title="Try again" onPress={() => refetch()} /></Screen>;

  const cfg = STEPS[step];
  const money = (label: string, value: string, set: (s: string) => void, hint?: string) => (
    <Field key={label} label={label} value={value} onChangeText={set} keyboardType="decimal-pad" prefix="₹" placeholder="0" hint={hint} />
  );

  return (
    <Screen>
      <View className="mb-1 flex-row items-center justify-between">
        <Text className="font-medium text-sm text-ink-mute">Step {step + 1} of {STEPS.length}</Text>
        {step > 0 ? <Pressable onPress={() => { setErr(''); setStep(step - 1); }} hitSlop={10}><Text className="font-medium text-sm text-ink-soft">Back</Text></Pressable> : editing ? <Pressable onPress={() => router.back()} hitSlop={10}><Text className="font-medium text-sm text-ink-soft">Close</Text></Pressable> : <View />}
      </View>
      <View className="mb-5 h-2 overflow-hidden rounded-full bg-line"><View style={{ width: `${progress}%` }} className="h-full rounded-full bg-brand" /></View>
      <View className="mb-5 flex-row items-center">
        <Mascot size={64} mood={cfg.mood} />
        <View className="ml-3 flex-1">
          <Text className="font-bold text-2xl text-ink">{cfg.title}</Text>
          <Text className="mt-0.5 font-sans text-sm leading-5 text-ink-soft">{cfg.sub}</Text>
        </View>
      </View>

      {err ? <Banner tone="error" text={err} /> : null}

      {step === 0 && (
        <>
          <Field label="Your name" value={name} onChangeText={setName} placeholder="Name" />
          <Text className="mb-2 font-medium text-sm text-ink-soft">Age range (optional)</Text>
          <View className="mb-3 flex-row flex-wrap">{AGE_RANGES.map((a) => <Chip key={a} label={a} selected={ageRange === a} onPress={() => setAgeRange(ageRange === a ? '' : a)} />)}</View>
          <Text className="mb-2 font-medium text-sm text-ink-soft">What do you do? (optional)</Text>
          <View className="mb-3 flex-row flex-wrap">{EMPLOYMENT.map(([k, l]) => <Chip key={k} label={l} selected={employment === k} onPress={() => setEmployment(employment === k ? '' : k)} />)}</View>
          <Field label="Occupation (optional)" value={occupation} onChangeText={setOccupation} placeholder="Teacher, designer, shop owner…" />
        </>
      )}
      {step === 1 && (
        <>
          {money('Monthly income (take home)', monthlyIncome, setMonthlyIncome, 'After tax, what reaches your account')}
          <Field label="Main source of income" value={primarySource} onChangeText={setPrimarySource} placeholder="Salary, business, freelancing…" />
          <Text className="mb-2 font-medium text-sm text-ink-soft">How often are you paid?</Text>
          <View className="mb-3 flex-row flex-wrap">{FREQUENCY.map(([k, l]) => <Chip key={k} label={l} selected={frequency === k} onPress={() => setFrequency(frequency === k ? '' : k)} />)}</View>
          <Text className="mb-2 mt-1 font-medium text-sm text-ink-soft">Other income (optional)</Text>
          {extras.map((x, i) => (
            <View key={`${x.name}-${i}`} className="mb-2 flex-row items-center justify-between rounded-2xl bg-white px-4 py-3">
              <Text className="flex-1 font-sans text-base text-ink">{x.name}{x.amount !== undefined ? ` · ₹${x.amount}` : ''}</Text>
              <Pressable onPress={() => setExtras(extras.filter((_, j) => j !== i))} hitSlop={10} accessibilityLabel={`Remove ${x.name}`}><Text className="font-medium text-sm text-danger">Remove</Text></Pressable>
            </View>
          ))}
          <View className="flex-row gap-3">
            <View className="flex-[1.4]"><Field label="Source" value={extraName} onChangeText={setExtraName} placeholder="Rent, side gig…" /></View>
            <View className="flex-1"><Field label="Per month" value={extraAmount} onChangeText={setExtraAmount} keyboardType="decimal-pad" prefix="₹" placeholder="0" /></View>
          </View>
          <Button title="Add this income" variant="secondary" small onPress={() => {
            if (!extraName.trim()) return setErr('Enter a name for the extra income');
            if (extraAmount.trim() && Number.isNaN(parseAmount(extraAmount))) return setErr('Enter a valid amount');
            setErr(''); setExtras([...extras, { name: extraName.trim(), amount: toNum(extraAmount) }]); setExtraName(''); setExtraAmount('');
          }} />
        </>
      )}
      {step === 2 && EXPENSE_FIELDS.map(([k, l]) => money(l, expenses[k] ?? '', (t) => setExpenses({ ...expenses, [k]: t })))}
      {step === 3 && (
        <>
          {money('Savings you have right now', currentSavings, setCurrentSavings, 'Bank, cash, fixed deposits… your own estimate')}
          {money('Total loans or debt', totalDebt, setTotalDebt)}
          {money('Monthly loan repayments (EMI)', repayments, setRepayments)}
          {money('Other fixed monthly commitments', otherCommit, setOtherCommit, 'Insurance, chit funds, family support…')}
        </>
      )}
      {step === 4 && <View className="flex-row flex-wrap">{GOALS.map(([k, l]) => <Chip key={k} label={l} selected={goals.includes(k)} onPress={() => toggle(goals, setGoals, k)} />)}</View>}
      {step === 5 && <View className="flex-row flex-wrap">{CHALLENGES.map(([k, l]) => <Chip key={k} label={l} selected={challenges.includes(k)} onPress={() => toggle(challenges, setChallenges, k)} />)}</View>}

      <View className="mt-5">
        <Button title={step === STEPS.length - 1 ? (editing ? 'Save' : 'Finish') : 'Next'} onPress={() => next(false)} loading={save.isPending} />
        {step > 0 && step < STEPS.length ? <View className="mt-2"><Button title="Skip this step" variant="ghost" onPress={() => next(true)} disabled={save.isPending} /></View> : null}
      </View>
      <Text className="mt-4 text-center font-sans text-xs text-ink-mute">Your answers are saved as you go. These are your own estimates, not bank records.</Text>
    </Screen>
  );
}
