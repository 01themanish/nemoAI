import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { User } from '../models/User';
import { FinancialProfile } from '../models/FinancialProfile';
import { Income } from '../models/Income';
import { Transaction } from '../models/Transaction';
import { Budget } from '../models/Budget';
import { SavingsGoal } from '../models/SavingsGoal';
import { Chat } from '../models/Chat';
import { NotificationPreference } from '../models/NotificationPreference';
import { BankStatementImport } from '../models/BankStatementImport';
import { signToken } from '../utils/jwt';
import { badRequest, conflict, unauthorized } from '../utils/errors';
import { env } from '../config/env';
import { sendResetCode } from './mail.service';

const ROUNDS = 12;

export const publicUser = (u: any) => ({
  id: String(u._id),
  name: u.name,
  email: u.email,
  currency: u.currency,
  onboardingCompleted: u.onboardingCompleted,
  createdAt: u.createdAt,
});

export async function signup(input: { name: string; email: string; password: string }) {
  if (await User.exists({ email: input.email })) throw conflict('An account with this email already exists');
  const passwordHash = await bcrypt.hash(input.password, ROUNDS);
  const user = await User.create({ name: input.name, email: input.email, passwordHash });
  await Promise.all([
    FinancialProfile.create({ user: user._id }),
    NotificationPreference.create({ user: user._id }),
  ]);
  return { user: publicUser(user), token: signToken(String(user._id)) };
}

export async function login(input: { email: string; password: string }) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  // Same message for unknown email and wrong password.
  const ok = user ? await bcrypt.compare(input.password, user.passwordHash) : false;
  if (!user || !ok) throw unauthorized('Incorrect email or password');
  return { user: publicUser(user), token: signToken(String(user._id)) };
}

const hashCode = (code: string) => crypto.createHash('sha256').update(code + env.JWT_SECRET).digest('hex');

export async function forgotPassword(email: string) {
  const user = await User.findOne({ email });
  // Always respond the same way so emails cannot be probed.
  if (!user) return;
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  user.resetCodeHash = hashCode(code);
  user.resetCodeExpires = new Date(Date.now() + env.RESET_CODE_TTL_MINUTES * 60_000);
  user.resetAttempts = 0;
  await user.save();
  await sendResetCode(email, code);
}

export async function resetPassword(input: { email: string; code: string; newPassword: string }) {
  const user = await User.findOne({ email: input.email }).select('+resetCodeHash +resetCodeExpires +resetAttempts');
  const invalid = badRequest('That code is invalid or has expired');
  if (!user || !user.resetCodeHash || !user.resetCodeExpires) throw invalid;
  if (user.resetCodeExpires < new Date() || (user.resetAttempts ?? 0) >= 5) throw invalid;
  if (hashCode(input.code) !== user.resetCodeHash) {
    user.resetAttempts = (user.resetAttempts ?? 0) + 1;
    await user.save();
    throw invalid;
  }
  user.passwordHash = await bcrypt.hash(input.newPassword, ROUNDS);
  user.resetCodeHash = undefined;
  user.resetCodeExpires = undefined;
  user.resetAttempts = 0;
  await user.save();
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) throw badRequest('Current password is incorrect');
  user.passwordHash = await bcrypt.hash(newPassword, ROUNDS);
  await user.save();
}

export async function deleteAccount(userId: string, password: string) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw badRequest('Password is incorrect');
  const id = new mongoose.Types.ObjectId(userId);
  await Promise.all([
    FinancialProfile.deleteMany({ user: id }),
    Income.deleteMany({ user: id }),
    Transaction.deleteMany({ user: id }),
    Budget.deleteMany({ user: id }),
    SavingsGoal.deleteMany({ user: id }),
    Chat.deleteMany({ user: id }),
    NotificationPreference.deleteMany({ user: id }),
    BankStatementImport.deleteMany({ user: id }),
  ]);
  await User.deleteOne({ _id: id });
}
