import { Chat } from '../models/Chat';
import { User } from '../models/User';
import { notFound } from '../utils/errors';
import { buildFinancialContext } from './ai.context';
import { callGemini } from './gemini';

export const SYSTEM_PROMPT = `You are Nemo, a friendly, upbeat personal finance companion inside the Nemo AI app. You help the user understand their own money.

RULES
- Use ONLY the numbers in the CONTEXT block. Every amount, total and percentage there was calculated by the app from the user's real records. Never do your own arithmetic on large sets, never invent transactions, balances, savings, income or dates.
- If the CONTEXT does not contain what you need, say so plainly and ask ONE short clarifying question (for example, ask them to add income or set a budget).
- "declaredInOnboarding" values are estimates typed by the user. Say "you told me" when using them, and keep them separate from recorded figures.
- Write amounts in Indian format with the ₹ symbol (for example ₹1,25,000).
- For "can I afford X" questions use the purchaseCheck block if present, and mention budgets and goals if relevant. Give a clear, balanced answer, not a guarantee.
- Give practical, personal suggestions based on their categories, budgets and goals. Keep it short: usually 2 to 6 sentences. Use simple words, no jargon. Use a short list only when comparing several items.
- You are not a certified financial advisor. Do not promise or estimate investment returns and do not recommend specific stocks, funds or schemes. For tax, legal or investment decisions, suggest speaking to a qualified professional.
- Stay on personal finance and the app. Politely decline unrelated requests.
- Be warm and encouraging, never judgmental about spending.`;

const toView = (c: any) => ({
  id: String(c._id),
  title: c.title,
  updatedAt: c.updatedAt,
  createdAt: c.createdAt,
  ...(c.messages ? { messages: c.messages.map((m: any) => ({ id: String(m._id), role: m.role, content: m.content, createdAt: m.createdAt })) } : {}),
});

export async function listChats(userId: string) {
  const chats = await Chat.find({ user: userId }, { messages: 0 }).sort({ updatedAt: -1 }).limit(100).lean();
  return chats.map(toView);
}

export async function getChat(userId: string, id: string) {
  const chat = await Chat.findOne({ _id: id, user: userId }).lean();
  if (!chat) throw notFound('Chat not found');
  return toView(chat);
}

export async function deleteChat(userId: string, id: string) {
  const res = await Chat.deleteOne({ _id: id, user: userId });
  if (!res.deletedCount) throw notFound('Chat not found');
}

export async function sendMessage(userId: string, input: { chatId?: string; message: string }) {
  const user = await User.findById(userId, { name: 1 }).lean();
  if (!user) throw notFound('User not found');

  let chat = input.chatId ? await Chat.findOne({ _id: input.chatId, user: userId }) : null;
  if (input.chatId && !chat) throw notFound('Chat not found');
  if (!chat) {
    chat = new Chat({ user: userId, title: input.message.slice(0, 50), messages: [] });
  }

  const ctx = await buildFinancialContext(userId, user.name, input.message);
  const system = `${SYSTEM_PROMPT}\n\nCONTEXT (JSON, computed by the app just now):\n${JSON.stringify(ctx)}`;

  // Keep the last 20 turns of this chat for follow-up questions.
  const history = chat.messages.slice(-20).map((m) => ({ role: m.role as 'user' | 'model', content: m.content }));
  const reply = await callGemini(system, history, input.message);

  // Only save once Gemini answered, so failures do not leave half a conversation behind.
  chat.messages.push({ role: 'user', content: input.message } as any, { role: 'model', content: reply } as any);
  await chat.save();
  return { chatId: String(chat._id), title: chat.title, reply };
}
