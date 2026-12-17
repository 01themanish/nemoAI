import crypto from 'crypto';
import mongoose from 'mongoose';
import { BankStatementImport } from '../models/BankStatementImport';
import { Transaction } from '../models/Transaction';
import { badRequest, notFound, AppError } from '../utils/errors';
import { parseStatementText } from './statementParser';
import { round2 } from '../utils/money';

import { extractPdfText } from './pdfText';

const dayKey = (d: Date) => d.toISOString().slice(0, 10);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);

export function fingerprints(userId: string, rows: { date: Date; amount: number; type: string; description: string }[]) {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const base = `${userId}|${dayKey(r.date)}|${r.type}|${round2(r.amount)}|${norm(r.description)}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    // Sequence number keeps genuine same-day repeats (two identical coffees) distinct.
    return crypto.createHash('sha1').update(`${base}|${n}`).digest('hex');
  });
}

export async function createImportFromPdf(userId: string, file: { buffer: Buffer; originalname: string }) {
  // Magic-byte check: do not trust the extension or mimetype alone.
  if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') throw badRequest('This file is not a valid PDF');
  const fileHash = crypto.createHash('sha256').update(file.buffer).digest('hex');

  let text = '';
  try {
    text = await extractPdfText(file.buffer);
  } catch (e: any) {
    const msg = /password|encrypt/i.test(`${e?.name} ${e?.message}`)
      ? 'This PDF is password protected. Please remove the password and try again.'
      : 'We could not read this PDF. It may be damaged.';
    await BankStatementImport.create({ user: userId, fileName: file.originalname.slice(0, 200), fileHash, status: 'failed', error: msg });
    throw new AppError(422, msg, 'PDF_UNREADABLE');
  }
  if (text.trim().length < 20) {
    const msg = 'This PDF has no readable text (it may be a scan). You can add your transactions manually instead.';
    await BankStatementImport.create({ user: userId, fileName: file.originalname.slice(0, 200), fileHash, status: 'failed', error: msg });
    throw new AppError(422, msg, 'PDF_NO_TEXT');
  }

  const parsed = parseStatementText(text);
  if (parsed.length === 0) {
    const msg = 'We could not find any transactions in this PDF. Its layout may not be supported yet. You can add transactions manually.';
    await BankStatementImport.create({ user: userId, fileName: file.originalname.slice(0, 200), fileHash, status: 'failed', error: msg });
    throw new AppError(422, msg, 'PDF_NO_TRANSACTIONS');
  }

  const fps = fingerprints(userId, parsed);
  const existing = await Transaction.find({ user: userId, fingerprint: { $in: fps } }, { fingerprint: 1 }).lean();
  const existingSet = new Set(existing.map((e) => e.fingerprint));
  const previous = await BankStatementImport.exists({ user: userId, fileHash, status: 'imported' });

  const doc = await BankStatementImport.create({
    user: userId,
    fileName: file.originalname.slice(0, 200),
    fileHash,
    status: 'review',
    rows: parsed.map((r, i) => ({ ...r, duplicate: existingSet.has(fps[i]) })),
  });
  return { import: view(doc), alreadyImported: Boolean(previous) };
}

export function view(doc: any) {
  return {
    id: String(doc._id),
    fileName: doc.fileName,
    status: doc.status,
    importedCount: doc.importedCount,
    error: doc.error,
    createdAt: doc.createdAt,
    rows: (doc.rows ?? []).map((r: any) => ({
      id: String(r._id),
      date: r.date,
      description: r.description,
      type: r.type,
      amount: r.amount,
      category: r.category,
      duplicate: r.duplicate,
    })),
  };
}

export async function getImport(userId: string, id: string) {
  const doc = await BankStatementImport.findOne({ _id: id, user: userId });
  if (!doc) throw notFound('Import not found');
  return doc;
}

export async function confirmImport(
  userId: string,
  id: string,
  rows: { id: string; date: Date; description: string; type: 'income' | 'expense'; amount: number; category: string }[],
) {
  const doc = await getImport(userId, id);
  if (doc.status !== 'review') throw badRequest('This import has already been completed');
  // Only accept rows that belong to this import (ignore anything else the client sends).
  const allowed = new Set(doc.rows.map((r) => String(r._id)));
  const chosen = rows.filter((r) => allowed.has(r.id));
  if (!chosen.length) throw badRequest('No valid transactions selected');

  const fps = fingerprints(userId, chosen.map((r) => ({ ...r, date: new Date(r.date) })));
  const docs = chosen.map((r, i) => ({
    user: new mongoose.Types.ObjectId(userId),
    type: r.type,
    amount: round2(r.amount),
    category: r.category,
    description: r.description,
    date: new Date(r.date),
    origin: 'import' as const,
    importId: doc._id,
    fingerprint: fps[i],
  }));

  // Skip rows already imported earlier (same fingerprint), then insert the rest.
  const existing = await Transaction.find({ user: userId, fingerprint: { $in: fps } }, { fingerprint: 1 }).lean();
  const seen = new Set(existing.map((e) => e.fingerprint));
  const fresh = docs.filter((d) => !seen.has(d.fingerprint));
  if (fresh.length) {
    try {
      await Transaction.insertMany(fresh, { ordered: false });
    } catch (e: any) {
      // Only a duplicate-key race (two confirms at once) is tolerated; the count below stays accurate.
      if (!(e?.code === 11000 || e?.writeErrors)) throw e;
    }
  }
  const inserted = await Transaction.countDocuments({ user: userId, importId: doc._id });
  doc.status = 'imported';
  doc.importedCount = inserted;
  await doc.save();
  return { imported: inserted, skippedDuplicates: chosen.length - inserted };
}
