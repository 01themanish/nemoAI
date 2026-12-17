import { Router } from 'express';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validate';
import { authLimiter, aiLimiter } from '../middleware/rateLimit';
import { pdfUpload } from '../middleware/upload';
import * as authV from '../validators/auth.validators';
import * as finV from '../validators/finance.validators';
import * as aiV from '../validators/ai.validators';
import * as auth from '../controllers/auth.controller';
import * as profile from '../controllers/profile.controller';
import * as tx from '../controllers/transaction.controller';
import * as budget from '../controllers/budget.controller';
import * as goal from '../controllers/goal.controller';
import * as dash from '../controllers/dashboard.controller';
import * as imp from '../controllers/import.controller';
import * as chat from '../controllers/chat.controller';
import * as notif from '../controllers/notification.controller';
import { z } from 'zod';
import { monthStr } from '../validators/common';

const r = Router();
const monthQuery = z.object({ month: monthStr.optional() });

// ---- Public auth ----
r.post('/auth/signup', authLimiter, validateBody(authV.signupSchema), auth.signup);
r.post('/auth/login', authLimiter, validateBody(authV.loginSchema), auth.login);
r.post('/auth/forgot-password', authLimiter, validateBody(authV.forgotSchema), auth.forgot);
r.post('/auth/reset-password', authLimiter, validateBody(authV.resetSchema), auth.reset);

// ---- Everything below requires a valid token ----
r.use(requireAuth);

r.get('/users/me', auth.me);
r.patch('/users/me', validateBody(authV.updateUserSchema), auth.updateMe);
r.post('/users/me/change-password', authLimiter, validateBody(authV.changePasswordSchema), auth.changePassword);
r.post('/users/me/delete', authLimiter, validateBody(authV.deleteAccountSchema), auth.deleteMe);
r.post('/users/me/push-token', validateBody(authV.pushTokenSchema), auth.registerPushToken);
r.delete('/users/me/push-token', validateBody(authV.pushTokenSchema), auth.removePushToken);

r.get('/profile', profile.getProfile);
r.put('/profile', validateBody(finV.profileSchema), profile.updateProfile);
r.get('/income-sources', profile.listIncomeSources);
r.post('/income-sources', validateBody(finV.incomeSourceSchema), profile.createIncomeSource);
r.patch('/income-sources/:id', validateBody(finV.incomeSourceSchema.partial()), profile.updateIncomeSource);
r.delete('/income-sources/:id', profile.deleteIncomeSource);

r.get('/dashboard', validateQuery(monthQuery), dash.dashboard);

r.get('/transactions', validateQuery(finV.listTransactionsQuery), tx.list);
r.get('/transactions/summary', validateQuery(finV.summaryQuery), tx.summary);
r.post('/transactions', validateBody(finV.createTransactionSchema), tx.create);
r.get('/transactions/:id', tx.getOne);
r.patch('/transactions/:id', validateBody(finV.updateTransactionSchema), tx.update);
r.delete('/transactions/:id', tx.remove);

r.get('/budgets', validateQuery(monthQuery), budget.list);
r.post('/budgets', validateBody(finV.budgetSchema), budget.create);
r.patch('/budgets/:id', validateBody(finV.updateBudgetSchema), budget.update);
r.delete('/budgets/:id', budget.remove);

r.get('/goals', goal.list);
r.post('/goals', validateBody(finV.goalSchema), goal.create);
r.patch('/goals/:id', validateBody(finV.updateGoalSchema), goal.update);
r.post('/goals/:id/contribute', validateBody(finV.contributeSchema), goal.contribute);
r.delete('/goals/:id', goal.remove);

r.post('/imports', pdfUpload.single('file'), imp.upload);
r.get('/imports', imp.list);
r.get('/imports/:id', imp.get);
r.post('/imports/:id/confirm', validateBody(aiV.confirmImportSchema), imp.confirm);
r.delete('/imports/:id', imp.discard);

r.get('/chats', chat.list);
r.post('/chats/message', aiLimiter, validateBody(aiV.sendMessageSchema), chat.send);
r.get('/chats/:id', chat.get);
r.delete('/chats/:id', chat.remove);

r.get('/notifications/preferences', notif.get);
r.put('/notifications/preferences', validateBody(aiV.notificationPrefsSchema), notif.update);

export default r;
