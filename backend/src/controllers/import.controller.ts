import { Request, Response } from 'express';
import { BankStatementImport } from '../models/BankStatementImport';
import * as svc from '../services/import.service';
import { badRequest, notFound } from '../utils/errors';

export const upload = async (req: Request, res: Response) => {
  if (!req.file) throw badRequest('Please choose a PDF file');
  res.status(201).json(await svc.createImportFromPdf(req.userId, req.file));
};

export const list = async (req: Request, res: Response) => {
  const items = await BankStatementImport.find({ user: req.userId }, { rows: 0 }).sort({ createdAt: -1 }).limit(30).lean();
  res.json({ items: items.map((i) => ({ id: String(i._id), fileName: i.fileName, status: i.status, importedCount: i.importedCount, error: i.error, createdAt: i.createdAt })) });
};

export const get = async (req: Request, res: Response) => res.json({ import: svc.view(await svc.getImport(req.userId, String(req.params.id))) });

export const confirm = async (req: Request, res: Response) => res.json(await svc.confirmImport(req.userId, String(req.params.id), req.body.rows));

export const discard = async (req: Request, res: Response) => {
  const r = await BankStatementImport.deleteOne({ _id: req.params.id, user: req.userId, status: { $ne: 'imported' } });
  if (!r.deletedCount) throw notFound('Import not found');
  res.json({ message: 'Discarded' });
};
