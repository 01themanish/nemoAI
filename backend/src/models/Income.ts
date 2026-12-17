import { Schema, model } from 'mongoose';
import { SALARY_FREQUENCIES } from '../config/constants';

/** A recurring income source (e.g. monthly salary). One-off income lives in Transaction. */
const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    source: { type: String, required: true, trim: true, maxlength: 100 },
    amount: { type: Number, required: true, min: 0 },
    frequency: { type: String, enum: SALARY_FREQUENCIES, default: 'monthly' },
    dayOfMonth: { type: Number, min: 1, max: 31 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Income = model('Income', schema);
