import { isProd } from '../config/env';
import { logger } from '../utils/logger';

/**
 * Password reset delivery.
 * No email provider is wired in by default. In development (and tests) the code is logged to the
 * server console so the flow can be exercised. In production, plug an email provider in here
 * (SMTP / Resend / SES) before relying on "Forgot password".
 */
export async function sendResetCode(email: string, code: string): Promise<{ delivered: boolean }> {
  if (!isProd) {
    logger.info(`[dev] Password reset code for ${email}: ${code}`);
    return { delivered: true };
  }
  logger.warn('Password reset requested but no email provider is configured (see mail.service.ts).');
  return { delivered: false };
}
