import { categorize } from './categorizer';

export interface ParsedRow {
  date: Date;
  description: string;
  debit: number;
  credit: number;
  type: 'income' | 'expense';
  amount: number;
  category: string;
}

const MONTHS: Record<string, number> = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

// Date at the start of a line: 01/02/2025, 01-02-25, 01 Feb 2025, 01-Feb-2025
const DATE_RE = /^\s*(\d{1,2})[\/\-. ](\d{1,2}|[A-Za-z]{3,9})[\/\-. ,]+(\d{2,4})\b/;
// Money with exactly two decimals, optionally with Indian grouping and Dr/Cr suffix.
const AMOUNT_RE = /(?<![\d.])(\d{1,3}(?:,\d{2,3})*|\d+)\.\d{2}(?!\d)\s*(Dr|Cr|DR|CR)?/g;

function parseDate(m: RegExpMatchArray): Date | null {
  const day = parseInt(m[1], 10);
  let month: number;
  if (/^\d+$/.test(m[2])) month = parseInt(m[2], 10) - 1;
  else {
    const k = m[2].slice(0, 3).toLowerCase();
    if (!(k in MONTHS)) return null;
    month = MONTHS[k];
  }
  let year = parseInt(m[3], 10);
  if (year < 100) year += 2000;
  if (month < 0 || month > 11 || day < 1 || day > 31 || year < 2000 || year > 2100) return null;
  const d = new Date(Date.UTC(year, month, day, 6, 30)); // 12:00 IST, avoids timezone day shifts
  return d.getUTCDate() === day ? d : null;
}

const num = (s: string) => parseFloat(s.replace(/,/g, ''));

interface Raw {
  date: Date;
  text: string;
}

/**
 * Heuristic parser for text based Indian bank statements.
 * Strategy: a row starts at a line that begins with a date; following lines without a date are
 * treated as the description continuation. The last amount on a row is the running balance, the
 * one before it is the transaction amount. Debit vs credit is decided from the change in running
 * balance when possible, otherwise from Dr/Cr markers and keywords.
 * Scanned (image only) PDFs have no text layer and cannot be parsed.
 */
export function parseStatementText(text: string): ParsedRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l && !/^--\s*\d+\s+of\s+\d+\s*--$/.test(l)); // page markers added by the PDF extractor
  const raws: Raw[] = [];
  for (const line of lines) {
    const m = line.match(DATE_RE);
    const d = m ? parseDate(m) : null;
    if (d) raws.push({ date: d, text: line.slice(m![0].length).trim() });
    else if (raws.length) {
      // Skip obvious page headers/footers.
      if (/^(page \d+|statement of account|opening balance|closing balance|date\b.*(narration|description))/i.test(line)) continue;
      raws[raws.length - 1].text += ' ' + line;
    }
  }

  const rows: ParsedRow[] = [];
  // Seed the running balance from "Opening Balance" if the statement prints one.
  const opening = text.match(/opening\s+balance[^\d\n]{0,20}((?:\d{1,3}(?:,\d{2,3})*|\d+)\.\d{2})/i);
  let prevBalance: number | null = opening ? num(opening[1]) : null;

  for (const raw of raws) {
    // Balance summary lines are not transactions.
    if (/^(b\/f|brought forward|opening balance|closing balance|balance (b\/f|c\/f))/i.test(raw.text)) continue;
    const matches = [...raw.text.matchAll(AMOUNT_RE)];
    if (matches.length === 0) continue;
    const amounts = matches.map((m) => ({ value: num(m[0].replace(/\s*(Dr|Cr)$/i, '')), marker: m[2]?.toUpperCase(), index: m.index ?? 0, len: m[0].length }));

    // Description = text before the first amount (strip value-date and ref numbers lightly).
    const first = amounts[0].index;
    let description = raw.text.slice(0, first).replace(/\b\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\b/g, '').trim();
    description = description.replace(/\s+/g, ' ').slice(0, 280);
    if (!description) description = 'Bank transaction';

    let debit = 0;
    let credit = 0;
    let balance: number | null = null;

    if (amounts.length >= 3) {
      // withdrawal, deposit, balance columns
      const [w, d, b] = amounts.slice(-3);
      balance = b.value;
      if (w.value > 0 && d.value === 0) debit = w.value;
      else if (d.value > 0 && w.value === 0) credit = d.value;
      else if (w.value > 0 && d.value > 0) debit = w.value; // ambiguous, user reviews
    } else if (amounts.length === 2) {
      const [t, b] = amounts;
      balance = b.value;
      const delta = prevBalance != null ? Math.round((b.value - prevBalance) * 100) / 100 : null;
      if (delta != null && Math.abs(delta - t.value) < 0.011) credit = t.value;
      else if (delta != null && Math.abs(delta + t.value) < 0.011) debit = t.value;
      else if (t.marker === 'CR') credit = t.value;
      else if (t.marker === 'DR') debit = t.value;
      else if (/\b(cr|credit|deposit|salary|refund|reversal|interest|received)\b/i.test(description)) credit = t.value;
      else debit = t.value;
    } else {
      const t = amounts[0];
      if (t.marker === 'CR' || /\b(credit|deposit|salary|refund|received)\b/i.test(description)) credit = t.value;
      else debit = t.value;
    }

    if (balance != null) prevBalance = balance;
    if (debit === 0 && credit === 0) continue;
    const type = credit > 0 ? 'income' : 'expense';
    const amount = credit > 0 ? credit : debit;
    rows.push({ date: raw.date, description, debit, credit, type, amount, category: categorize(description, type) });
  }
  return rows;
}
