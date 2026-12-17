import { Request, Response } from 'express';
import * as auth from '../services/auth.service';
import { User } from '../models/User';
import { notFound } from '../utils/errors';

export const signup = async (req: Request, res: Response) => res.status(201).json(await auth.signup(req.body));
export const login = async (req: Request, res: Response) => res.json(await auth.login(req.body));

export const forgot = async (req: Request, res: Response) => {
  await auth.forgotPassword(req.body.email);
  res.json({ message: 'If an account exists for that email, a reset code has been sent.' });
};
export const reset = async (req: Request, res: Response) => {
  await auth.resetPassword(req.body);
  res.json({ message: 'Password updated. You can log in now.' });
};

export const me = async (req: Request, res: Response) => {
  const user = await User.findById(req.userId);
  if (!user) throw notFound('User not found');
  res.json({ user: auth.publicUser(user) });
};

export const updateMe = async (req: Request, res: Response) => {
  const user = await User.findByIdAndUpdate(req.userId, { $set: req.body }, { new: true, runValidators: true });
  if (!user) throw notFound('User not found');
  res.json({ user: auth.publicUser(user) });
};

export const changePassword = async (req: Request, res: Response) => {
  await auth.changePassword(req.userId, req.body.currentPassword, req.body.newPassword);
  res.json({ message: 'Password changed' });
};

export const deleteMe = async (req: Request, res: Response) => {
  await auth.deleteAccount(req.userId, req.body.password);
  res.json({ message: 'Your account and data have been deleted' });
};

export const registerPushToken = async (req: Request, res: Response) => {
  await User.updateOne({ _id: req.userId }, { $addToSet: { expoPushTokens: req.body.token } });
  res.json({ message: 'Registered' });
};
export const removePushToken = async (req: Request, res: Response) => {
  await User.updateOne({ _id: req.userId }, { $pull: { expoPushTokens: req.body.token } });
  res.json({ message: 'Removed' });
};
