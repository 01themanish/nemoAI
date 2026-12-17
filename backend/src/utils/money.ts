/** Round to 2 decimal places (rupees and paise). */
export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function monthKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Start (inclusive) and end (exclusive) of a "YYYY-MM" month. */
export function monthRange(key: string): { start: Date; end: Date } {
  const [y, m] = key.split('-').map(Number);
  return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
}

export const formatINR = (n: number) =>
  '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(round2(n));
