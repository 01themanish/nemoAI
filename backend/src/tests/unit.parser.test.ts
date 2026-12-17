import { parseStatementText } from '../services/statementParser';
import { categorize } from '../services/categorizer';
import { extractAmount } from '../services/ai.context';
import { fingerprints } from '../services/import.service';
import { makePdf, STATEMENT_LINES } from './helpers';
import { extractPdfText } from '../services/pdfText';

describe('statement parser', () => {
  it('parses rows and decides debit/credit from the running balance', () => {
    const rows = parseStatementText(STATEMENT_LINES.join('\n'));
    expect(rows).toHaveLength(5);
    expect(rows[0]).toMatchObject({ type: 'expense', amount: 450, category: 'food' });
    expect(rows[1]).toMatchObject({ type: 'income', amount: 50000, category: 'salary' });
    expect(rows[2]).toMatchObject({ type: 'expense', amount: 1250.5, category: 'groceries' });
    expect(rows[4]).toMatchObject({ type: 'expense', amount: 15000, category: 'rent' });
    expect(rows[4].date.toISOString().slice(0, 10)).toBe('2025-12-10');
  });

  it('ignores opening balance and page footers', () => {
    const rows = parseStatementText(STATEMENT_LINES.join('\n'));
    expect(rows.some((r) => /opening|page/i.test(r.description))).toBe(false);
  });

  it('returns no rows for unrelated text', () => {
    expect(parseStatementText('Hello world\nThis is not a bank statement')).toEqual([]);
  });

  it('extracts text from a real PDF and parses it end to end', async () => {
    const text = await extractPdfText(makePdf(STATEMENT_LINES));
    const rows = parseStatementText(text);
    expect(rows.length).toBe(5);
    expect(rows.filter((r) => r.type === 'income')).toHaveLength(1);
  });

  it('finds no usable text in a blank PDF', async () => {
    const text = await extractPdfText(makePdf([]));
    expect(text.replace(/--\s*\d+ of \d+\s*--/g, '').trim().length).toBeLessThan(20);
  });
});

describe('categorizer', () => {
  it('maps known merchants', () => {
    expect(categorize('UPI/ZOMATO/123', 'expense')).toBe('food');
    expect(categorize('UBER TRIP', 'expense')).toBe('transport');
    expect(categorize('Random shop', 'expense')).toBe('other');
    expect(categorize('Interest paid', 'income')).toBe('interest');
  });
});

describe('fingerprints', () => {
  const row = { date: new Date('2025-12-05T06:30:00Z'), amount: 100, type: 'expense', description: 'Coffee' };
  it('is stable across calls and distinguishes same-day repeats', () => {
    const a = fingerprints('u1', [row, row]);
    const b = fingerprints('u1', [row, row]);
    expect(a).toEqual(b);
    expect(a[0]).not.toEqual(a[1]);
  });
  it('differs per user', () => {
    expect(fingerprints('u1', [row])[0]).not.toEqual(fingerprints('u2', [row])[0]);
  });
});

describe('extractAmount', () => {
  it.each([
    ['Can I afford a purchase of ₹5,000?', 5000],
    ['can i buy a phone for Rs. 12000', 12000],
    ['I want to spend 5k on shoes', 5000],
    ['is 2500 rupees okay', 2500],
    ['How much is left this month?', null],
  ])('%s', (msg, expected) => {
    expect(extractAmount(msg)).toBe(expected);
  });
});
