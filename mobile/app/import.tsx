import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Button, Card, Chip, Field, Header, ProgressBar, Screen, Segmented, Sheet } from '@/components/ui';
import { DateField } from '@/components/ui/DateField';
import { Mascot } from '@/components/Mascot';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, categoryLabel } from '@/constants/categories';
import { colors } from '@/constants/theme';
import { useInvalidateFinance } from '@/hooks/queries';
import { api, errorMessage } from '@/services/api';
import { uploadPdf } from '@/services/upload';
import { formatINR, formatShortDate, parseAmount } from '@/utils/format';
import type { ImportRow } from '@/types';

type Stage = 'pick' | 'uploading' | 'review' | 'done';
interface Picked { uri: string; name: string; size?: number; mimeType?: string }

const fmtSize = (b?: number) => (b === undefined ? '' : b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const MAX_MB = 10;

export default function ImportStatement() {
  const router = useRouter();
  const invalidate = useInvalidateFinance();
  const [stage, setStage] = useState<Stage>('pick');
  const [file, setFile] = useState<Picked | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [importId, setImportId] = useState('');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [alreadyImported, setAlreadyImported] = useState(false);
  const [editing, setEditing] = useState<ImportRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ imported: number; skippedDuplicates: number } | null>(null);

  const pick = async () => {
    setError('');
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
    if (res.canceled) return;
    const a = res.assets[0];
    if (!a.name.toLowerCase().endsWith('.pdf')) return setError('Please choose a PDF file.');
    if (a.size && a.size > MAX_MB * 1024 * 1024) return setError(`That file is larger than ${MAX_MB} MB. Try downloading a shorter date range from your bank.`);
    setFile({ uri: a.uri, name: a.name, size: a.size, mimeType: a.mimeType });
  };

  const upload = async () => {
    if (!file) return;
    setError('');
    setProgress(0);
    setStage('uploading');
    try {
      const res = await uploadPdf<{ import: { id: string; rows: ImportRow[] }; alreadyImported: boolean }>('/imports', file, setProgress);
      setImportId(res.import.id);
      setRows(res.import.rows);
      setAlreadyImported(res.alreadyImported);
      // Rows that look like duplicates start unticked so nothing is double counted by accident.
      setSelected(new Set(res.import.rows.filter((r) => !r.duplicate).map((r) => r.id)));
      setStage('review');
    } catch (e) {
      setError(errorMessage(e));
      setStage('pick');
    }
  };

  const totals = useMemo(() => {
    const chosen = rows.filter((r) => selected.has(r.id));
    return { count: chosen.length, income: chosen.filter((r) => r.type === 'income').reduce((a, r) => a + r.amount, 0), expense: chosen.filter((r) => r.type === 'expense').reduce((a, r) => a + r.amount, 0) };
  }, [rows, selected]);

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const removeRow = (id: string) => { setRows((r) => r.filter((x) => x.id !== id)); setSelected((s) => { const n = new Set(s); n.delete(id); return n; }); };

  const confirmImport = async () => {
    setError('');
    setBusy(true);
    try {
      const chosen = rows.filter((r) => selected.has(r.id)).map((r) => ({ id: r.id, date: r.date, description: r.description, type: r.type, amount: r.amount, category: r.category }));
      const res = await api.post<{ imported: number; skippedDuplicates: number }>(`/imports/${importId}/confirm`, { rows: chosen });
      await invalidate();
      setResult(res);
      setStage('done');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    if (importId) await api.delete(`/imports/${importId}`).catch(() => undefined);
    router.back();
  };

  return (
    <>
      <Screen>
        <Header title="Import statement" subtitle="From a PDF bank statement" onBack={stage === 'review' ? discard : () => router.back()} />
        {error ? <Banner tone="error" text={error} /> : null}

        {stage === 'pick' && (
          <>
            <Card className="items-center py-6">
              <Mascot size={72} mood="happy" />
              <Text className="mt-3 text-center font-sans text-sm leading-5 text-ink-soft">Choose a PDF statement you downloaded from your bank. You will review every transaction before anything is saved.</Text>
            </Card>
            <View className="mt-4">
              {file ? (
                <Card className="mb-4 flex-row items-center">
                  <View className="mr-3 h-12 w-12 items-center justify-center rounded-2xl bg-danger-soft"><Ionicons name="document-text" size={26} color={colors.danger} /></View>
                  <View className="flex-1"><Text className="font-semibold text-base text-ink" numberOfLines={2}>{file.name}</Text><Text className="font-sans text-xs text-ink-mute">PDF · {fmtSize(file.size)}</Text></View>
                  <Pressable onPress={() => setFile(null)} hitSlop={10} accessibilityLabel="Remove file"><Ionicons name="close-circle" size={22} color={colors.inkMute} /></Pressable>
                </Card>
              ) : null}
              <Button title={file ? 'Choose a different file' : 'Choose PDF'} icon="document-attach-outline" variant={file ? 'secondary' : 'primary'} onPress={pick} />
              {file ? <View className="mt-3"><Button title="Upload and read" icon="cloud-upload-outline" onPress={upload} /></View> : null}
            </View>
            <Text className="mt-5 font-sans text-xs leading-5 text-ink-mute">Works best with text-based PDFs from Indian banks. Scanned photos of statements cannot be read. The file is read on our server and is not stored. If anything goes wrong you can always add transactions by hand.</Text>
            <View className="mt-4"><Button title="Add transactions manually instead" variant="ghost" onPress={() => router.replace('/transaction/new')} /></View>
          </>
        )}

        {stage === 'uploading' && (
          <Card className="items-center py-8">
            <Mascot size={80} mood="thinking" />
            <Text className="mb-4 mt-4 font-semibold text-lg text-ink">{progress < 100 ? 'Uploading…' : 'Reading your statement…'}</Text>
            <View className="w-full"><ProgressBar percent={progress} /></View>
            <Text className="mt-2 font-sans text-sm text-ink-soft">{progress}%</Text>
          </Card>
        )}

        {stage === 'review' && (
          <>
            {alreadyImported ? <Banner tone="warn" text="You have imported this exact file before. Rows that match existing transactions are marked and left unticked." /> : null}
            <Banner tone="info" text={`We found ${rows.length} transactions. Check them carefully: tap one to fix it, or remove anything that looks wrong. Nothing is saved until you confirm.`} />
            <View className="mb-3 flex-row items-center justify-between">
              <Pressable onPress={() => setSelected(selected.size === rows.length ? new Set() : new Set(rows.map((r) => r.id)))} hitSlop={8}><Text className="font-medium text-sm text-brand">{selected.size === rows.length ? 'Untick all' : 'Tick all'}</Text></Pressable>
              <Text className="font-sans text-sm text-ink-soft">{totals.count} selected</Text>
            </View>
            {rows.map((r) => (
              <Card key={r.id} className={`mb-2 flex-row items-center p-3 ${selected.has(r.id) ? '' : 'opacity-60'}`}>
                <Pressable onPress={() => toggle(r.id)} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: selected.has(r.id) }} accessibilityLabel={`Include ${r.description}`}>
                  <Ionicons name={selected.has(r.id) ? 'checkbox' : 'square-outline'} size={26} color={selected.has(r.id) ? colors.brand : colors.inkMute} />
                </Pressable>
                <Pressable onPress={() => setEditing(r)} className="mx-3 flex-1" accessibilityLabel="Edit transaction">
                  <Text className="font-medium text-sm text-ink" numberOfLines={2}>{r.description || 'Bank transaction'}</Text>
                  <Text className="mt-0.5 font-sans text-xs text-ink-mute">{formatShortDate(r.date)} · {categoryLabel(r.category)}{r.duplicate ? ' · Possible duplicate' : ''}</Text>
                </Pressable>
                <View className="items-end">
                  <Text className={`font-semibold text-sm ${r.type === 'income' ? 'text-brand-dark' : 'text-ink'}`}>{r.type === 'income' ? '+' : '-'}{formatINR(r.amount)}</Text>
                  <Pressable onPress={() => removeRow(r.id)} hitSlop={8} accessibilityLabel="Remove this row"><Text className="mt-1 font-sans text-xs text-danger">Remove</Text></Pressable>
                </View>
              </Card>
            ))}
            <Card className="mb-4 mt-3">
              <View className="flex-row justify-between"><Text className="font-sans text-sm text-ink-soft">Income to add</Text><Text className="font-semibold text-sm text-brand-dark">{formatINR(totals.income)}</Text></View>
              <View className="mt-1 flex-row justify-between"><Text className="font-sans text-sm text-ink-soft">Spending to add</Text><Text className="font-semibold text-sm text-ink">{formatINR(totals.expense)}</Text></View>
            </Card>
            <Button title={`Import ${totals.count} transaction${totals.count === 1 ? '' : 's'}`} onPress={confirmImport} loading={busy} disabled={totals.count === 0} />
            <View className="mt-2"><Button title="Cancel" variant="ghost" onPress={discard} /></View>
          </>
        )}

        {stage === 'done' && result && (
          <Card className="items-center py-8">
            <Mascot size={96} mood="celebrate" />
            <Text className="mt-4 font-bold text-xl text-ink">{result.imported} transaction{result.imported === 1 ? '' : 's'} imported</Text>
            {result.skippedDuplicates > 0 ? <Text className="mt-1 text-center font-sans text-sm text-ink-soft">{result.skippedDuplicates} already existed and were skipped.</Text> : null}
            <View className="mt-6 w-full"><Button title="View transactions" onPress={() => router.replace('/(tabs)/transactions')} /></View>
          </Card>
        )}
      </Screen>

      <RowEditor row={editing} onClose={() => setEditing(null)} onSave={(u) => { setRows((r) => r.map((x) => (x.id === u.id ? u : x))); setEditing(null); }} />
    </>
  );
}

function RowEditor({ row, onClose, onSave }: { row: ImportRow | null; onClose: () => void; onSave: (r: ImportRow) => void }) {
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState('other');
  const [date, setDate] = useState<Date>(new Date());
  const [err, setErr] = useState('');
  const [loadedId, setLoadedId] = useState('');
  if (row && row.id !== loadedId) {
    setLoadedId(row.id);
    setDesc(row.description);
    setAmount(String(row.amount));
    setType(row.type);
    setCategory(row.category);
    setDate(new Date(row.date));
    setErr('');
  }
  const cats = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
  return (
    <Sheet visible={!!row} onClose={onClose} title="Fix transaction">
      {err ? <Banner tone="error" text={err} /> : null}
      <Segmented value={type} onChange={(t) => { setType(t); setCategory('other'); }} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} />
      <Field label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" prefix="₹" />
      <Field label="Description" value={desc} onChangeText={setDesc} maxLength={300} />
      <DateField label="Date" value={date} onChange={(d) => d && setDate(d)} />
      <Text className="mb-2 font-medium text-sm text-ink-soft">Category</Text>
      <View className="mb-3 flex-row flex-wrap">{cats.map((c) => <Chip key={c.key} label={c.label} selected={category === c.key} onPress={() => setCategory(c.key)} />)}</View>
      <Button title="Done" onPress={() => {
        const v = parseAmount(amount);
        if (Number.isNaN(v) || v <= 0) return setErr('Enter a valid amount');
        onSave({ ...row!, description: desc.trim(), amount: v, type, category, date: date.toISOString() });
      }} />
    </Sheet>
  );
}
