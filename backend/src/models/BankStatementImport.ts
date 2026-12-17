import { Schema, model } from 'mongoose';

const rowSchema = new Schema(
  {
    date: { type: Date, required: true },
    description: { type: String, default: '' },
    debit: { type: Number, default: 0 },
    credit: { type: Number, default: 0 },
    type: { type: String, enum: ['income', 'expense'], required: true },
    amount: { type: Number, required: true },
    category: { type: String, default: 'other' },
    duplicate: { type: Boolean, default: false },
  },
  { _id: true },
);

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    fileName: { type: String, required: true, maxlength: 200 },
    fileHash: { type: String, required: true },
    status: { type: String, enum: ['review', 'imported', 'failed'], default: 'review' },
    rows: [rowSchema],
    importedCount: { type: Number, default: 0 },
    error: String,
  },
  { timestamps: true },
);

schema.index({ user: 1, createdAt: -1 });
schema.index({ user: 1, fileHash: 1 });

export const BankStatementImport = model('BankStatementImport', schema);
