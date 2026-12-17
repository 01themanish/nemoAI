import { Schema, model } from 'mongoose';

const schema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    dailyReminder: { type: Boolean, default: true },
    budgetAlerts: { type: Boolean, default: true },
    goalReminders: { type: Boolean, default: true },
    unusualSpending: { type: Boolean, default: true },
    monthlySummary: { type: Boolean, default: true },
    reminderHour: { type: Number, min: 0, max: 23, default: 20 },
    // Tracks what has been sent so budget alerts are not repeated.
    lastBudgetAlert: { type: Map, of: String, default: {} },
  },
  { timestamps: true },
);

export const NotificationPreference = model('NotificationPreference', schema);
