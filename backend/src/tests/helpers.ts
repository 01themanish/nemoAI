import { execFileSync } from 'child_process';

/**
 * Builds a text PDF with one line of text per entry (empty array gives a PDF with no text).
 * Generated in a plain Node subprocess to avoid pdfkit/Jest sandbox (cross-realm Buffer) issues.
 */
export function makePdf(lines: string[]): Buffer {
  const code = `
    const PDFDocument = require(${JSON.stringify(require.resolve('pdfkit'))});
    const lines = JSON.parse(process.argv[1]);
    const doc = new PDFDocument({ size: 'A4', margin: 30 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => process.stdout.write(Buffer.concat(chunks)));
    doc.font('Helvetica').fontSize(9);
    if (lines.length === 0) doc.text(' ');
    for (const l of lines) doc.text(l, { lineGap: 4 });
    doc.end();`;
  return execFileSync(process.execPath, ['-e', code, JSON.stringify(lines)], { maxBuffer: 50 * 1024 * 1024 });
}

export const STATEMENT_LINES = [
  'ACME BANK Statement of Account',
  'Opening Balance 25,000.00',
  'Date Narration Withdrawal Deposit Balance',
  '01/12/2025 UPI/SWIGGY/ORDER123 450.00 24,550.00',
  '03/12/2025 SALARY CREDIT ACME LTD 50,000.00 74,550.00',
  '05/12/2025 UPI/BIGBASKET GROCERY 1,250.50 73,299.50',
  '05/12/2025 UPI/BIGBASKET GROCERY 1,250.50 72,049.00',
  '10 Dec 2025 NEFT HOUSING SOCIETY RENT 15,000.00 57,049.00',
  'Page 1 of 1',
];
