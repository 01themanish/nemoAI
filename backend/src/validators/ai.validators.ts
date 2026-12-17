import { z } from 'zod';

export const sendMessageSchema = z.object({
  chatId: z.string().optional(),
  message: z.string().trim().min(1, 'Type a message').max(2000),
});
export const notificationPrefsSchema = z
  .object({
    dailyReminder: z.boolean(),
    budgetAlerts: z.boolean(),
    goalReminders: z.boolean(),
    unusualSpending: z.boolean(),
    monthlySummary: z.boolean(),
    reminderHour: z.number().int().min(0).max(23),
  })
  .partial()
  .strict();

export const confirmImportSchema = z.object({
  rows: z
    .array(
      z.object({
        id: z.string(),
        date: z.coerce.date(),
        description: z.string().max(300).default(''),
        type: z.enum(['income', 'expense']),
        amount: z.coerce.number().positive().max(1_000_000_000),
        category: z.string().trim().toLowerCase().min(1).max(50),
      }),
    )
    .min(1, 'Select at least one transaction')
    .max(2000),
});
