const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 });

/** ₹1,25,000 style (Indian digit grouping). Intl may be missing en-IN on some Android builds, so fall back manually. */
export function formatINR(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);
  let s = inr.format(abs);
  if (!s.includes(',') && abs >= 1000) s = manualIndian(abs);
  return `${sign}₹${s}`;
}

function manualIndian(n: number): string {
  const [int, dec] = n.toFixed(2).split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  const body = rest ? `${rest},${last3}` : last3;
  return dec === '00' ? body : `${body}.${dec}`;
}

export function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
export function monthLabel(key: string) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}
export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split('-').map(Number);
  return monthKey(new Date(y, m - 1 + delta, 1));
}
export function formatDate(iso: string | Date) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function formatShortDate(iso: string | Date) {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
/** Parses a user typed amount like "1,250.50". Returns NaN if invalid. */
export function parseAmount(text: string): number {
  const cleaned = text.replace(/[₹,\s]/g, '');
  if (!/^\d*\.?\d{0,2}$/.test(cleaned) || cleaned === '' || cleaned === '.') return NaN;
  return parseFloat(cleaned);
}
