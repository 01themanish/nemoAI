import { Schema, model } from 'mongoose';

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    // "overall" is the whole-month budget; otherwise an expense category.
    category: { type: String, required: true, lowercase: true, trim: true, default: 'overall' },
    amount: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);

schema.index({ user: 1, month: 1, category: 1 }, { unique: true });

export const Budget = model('Budget', schema);
