import { Schema, model } from 'mongoose';

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['income', 'expense'], required: true },
    amount: { type: Number, required: true, min: 0.01 },
    category: { type: String, required: true, trim: true, lowercase: true, maxlength: 50 },
    // For income this is the source (e.g. "Salary"); for expenses it is optional.
    source: { type: String, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    date: { type: Date, required: true },
    origin: { type: String, enum: ['manual', 'import'], default: 'manual' },
    importId: { type: Schema.Types.ObjectId, ref: 'BankStatementImport' },
    // Used to avoid importing the same statement row twice.
    fingerprint: { type: String },
  },
  { timestamps: true },
);

schema.index({ user: 1, date: -1 });
schema.index({ user: 1, type: 1, category: 1, date: -1 });
schema.index({ user: 1, fingerprint: 1 }, { unique: true, partialFilterExpression: { fingerprint: { $type: 'string' } } });

export const Transaction = model('Transaction', schema);
