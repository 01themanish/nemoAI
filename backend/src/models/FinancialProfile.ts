import { Schema, model } from 'mongoose';
import { EMPLOYMENT_STATUSES, SALARY_FREQUENCIES, FINANCIAL_GOALS, CHALLENGES } from '../config/constants';

const money = { type: Number, min: 0, default: undefined };

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    personal: {
      age: { type: Number, min: 10, max: 120 },
      ageRange: String,
      employmentStatus: { type: String, enum: EMPLOYMENT_STATUSES },
      occupation: { type: String, maxlength: 100 },
    },
    income: {
      monthlyIncome: money,
      primarySource: { type: String, maxlength: 100 },
      additionalSources: [{ name: { type: String, maxlength: 100 }, amount: money }],
      salaryFrequency: { type: String, enum: SALARY_FREQUENCIES },
    },
    // Estimated monthly spend per category, entered by the user during onboarding.
    expenses: {
      rent: money,
      groceries: money,
      transport: money,
      utilities: money,
      shopping: money,
      entertainment: money,
      subscriptions: money,
      healthcare: money,
      other: money,
    },
    savings: {
      currentSavings: money,
      totalDebt: money,
      monthlyRepayments: money,
      otherCommitments: money,
    },
    goals: [{ type: String, enum: FINANCIAL_GOALS }],
    challenges: [{ type: String, enum: CHALLENGES }],
    onboardingStep: { type: Number, default: 0 },
    completed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const FinancialProfile = model('FinancialProfile', schema);
