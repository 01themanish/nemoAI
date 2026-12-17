import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../config/env';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

export interface HistoryItem {
  role: 'user' | 'model';
  content: string;
}

const FALLBACK_MODEL = 'gemini-flash-lite-latest';

async function generateWithModel(modelName: string, systemInstruction: string, history: HistoryItem[], message: string): Promise<string> {
  const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction,
    generationConfig: { temperature: 0.5, maxOutputTokens: 2048 },
  });
  const chat = model.startChat({ history: history.map((h) => ({ role: h.role, parts: [{ text: h.content }] })) });
  const result = await chat.sendMessage(message);
  const text = result.response.text().trim();
  if (!text) throw new Error('empty response');
  return text;
}

/** Thin wrapper around Gemini so it can be mocked in tests. The key only ever lives on the server. */
export async function callGemini(systemInstruction: string, history: HistoryItem[], message: string): Promise<string> {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(503, 'Nemo is not available right now. The AI service has not been set up yet.', 'AI_NOT_CONFIGURED');
  }
  const models = env.GEMINI_MODEL === FALLBACK_MODEL ? [env.GEMINI_MODEL] : [env.GEMINI_MODEL, FALLBACK_MODEL];
  let lastError: any;
  for (let i = 0; i < models.length; i++) {
    try {
      return await generateWithModel(models[i], systemInstruction, history, message);
    } catch (e: any) {
      lastError = e;
      const status = e?.status ?? e?.response?.status;
      if (i < models.length - 1 && (status === 404 || status === 503)) {
        logger.warn('Primary Gemini model unavailable, retrying fallback', { model: models[i], fallback: models[i + 1], status });
        continue;
      }
      break;
    }
  }
  if (lastError instanceof AppError) throw lastError;
  const status = lastError?.status ?? lastError?.response?.status;
  logger.error('Gemini request failed', { status, message: String(lastError?.message).slice(0, 200) });
  if (status === 429) throw new AppError(429, 'Nemo is a bit busy. Please try again in a moment.', 'AI_RATE_LIMITED');
  throw new AppError(502, 'Nemo could not answer right now. Please try again.', 'AI_FAILED');
}
