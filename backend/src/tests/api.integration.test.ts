import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../app';
import { makePdf, STATEMENT_LINES } from './helpers';

jest.mock('../services/mail.service', () => ({ sendResetCode: jest.fn(async () => ({ delivered: true })) }));
jest.mock('../services/gemini', () => ({ callGemini: jest.fn(async () => 'Hi! I am Nemo.') }));

import { sendResetCode } from '../services/mail.service';
import { callGemini } from '../services/gemini';

const dbReady = process.env.TEST_DB_READY === '1';
const d = dbReady ? describe : describe.skip;

const app = createApp();
const api = () => request(app);

// A date inside the current month, built in local time to match the server's month boundaries.
const thisMonth = (day = 2) => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), day, 12, 0, 0).toISOString();
};
const monthStr = () => {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
};

let counter = 0;
async function newUser(name = 'Asha') {
  const email = `user${Date.now()}_${counter++}@example.com`;
  const res = await api().post('/api/auth/signup').send({ name, email, password: 'Passw0rdOK' });
  expect(res.status).toBe(201);
  return { email, token: res.body.token as string, id: res.body.user.id as string, auth: { Authorization: `Bearer ${res.body.token}` } };
}

const addTx = (auth: any, body: any) => api().post('/api/transactions').set(auth).send(body);

beforeAll(async () => {
  if (dbReady) await mongoose.connect(process.env.TEST_MONGODB_URI!);
});
afterAll(async () => {
  await new Promise((r) => setTimeout(r, 300)); // let fire-and-forget notification checks finish
  if (dbReady) {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});

d('auth', () => {
  it('signs up, rejects duplicates, logs in and rejects bad passwords', async () => {
    const u = await newUser();
    const dup = await api().post('/api/auth/signup').send({ name: 'X', email: u.email, password: 'Passw0rdOK' });
    expect(dup.status).toBe(409);

    const ok = await api().post('/api/auth/login').send({ email: u.email.toUpperCase(), password: 'Passw0rdOK' });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTruthy();
    expect(ok.body.user.passwordHash).toBeUndefined();

    const bad = await api().post('/api/auth/login').send({ email: u.email, password: 'wrongpass1' });
    expect(bad.status).toBe(401);
    const unknown = await api().post('/api/auth/login').send({ email: 'nobody@example.com', password: 'Passw0rdOK' });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.message).toBe(bad.body.error.message);
  });

  it('keeps the session valid for /users/me (token persistence)', async () => {
    const u = await newUser('Ravi');
    const me = await api().get('/api/users/me').set(u.auth);
    expect(me.status).toBe(200);
    expect(me.body.user.name).toBe('Ravi');
    expect(me.body.user.onboardingCompleted).toBe(false);
  });

  it('stores passwords hashed', async () => {
    const u = await newUser();
    const raw = await mongoose.connection.collection('users').findOne({ email: u.email });
    expect(raw!.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(raw!.passwordHash).not.toContain('Passw0rdOK');
  });

  it('supports forgot and reset password', async () => {
    const u = await newUser();
    const mocked = sendResetCode as jest.Mock;
    mocked.mockClear();
    const res = await api().post('/api/auth/forgot-password').send({ email: u.email });
    expect(res.status).toBe(200);
    const code = mocked.mock.calls[0][1] as string;
    expect(code).toMatch(/^\d{6}$/);

    const wrong = await api().post('/api/auth/reset-password').send({ email: u.email, code: '000000' === code ? '111111' : '000000', newPassword: 'NewPassw0rd1' });
    expect(wrong.status).toBe(400);
    const ok = await api().post('/api/auth/reset-password').send({ email: u.email, code, newPassword: 'NewPassw0rd1' });
    expect(ok.status).toBe(200);
    expect((await api().post('/api/auth/login').send({ email: u.email, password: 'NewPassw0rd1' })).status).toBe(200);
    expect((await api().post('/api/auth/login').send({ email: u.email, password: 'Passw0rdOK' })).status).toBe(401);
    // the code cannot be reused
    const reuse = await api().post('/api/auth/reset-password').send({ email: u.email, code, newPassword: 'Another1Pass' });
    expect(reuse.status).toBe(400);
  });

  it('does not reveal whether an email exists on forgot-password', async () => {
    const res = await api().post('/api/auth/forgot-password').send({ email: 'ghost@example.com' });
    expect(res.status).toBe(200);
  });

  it('changes password only with the right current password', async () => {
    const u = await newUser();
    const bad = await api().post('/api/users/me/change-password').set(u.auth).send({ currentPassword: 'nope12345', newPassword: 'Brand9NewPass' });
    expect(bad.status).toBe(400);
    const ok = await api().post('/api/users/me/change-password').set(u.auth).send({ currentPassword: 'Passw0rdOK', newPassword: 'Brand9NewPass' });
    expect(ok.status).toBe(200);
  });
});

d('onboarding / profile', () => {
  it('auto-saves steps without wiping earlier answers and marks completion', async () => {
    const u = await newUser();
    await api().put('/api/profile').set(u.auth).send({ personal: { employmentStatus: 'employed', occupation: 'Teacher' }, onboardingStep: 1 }).expect(200);
    await api().put('/api/profile').set(u.auth).send({ income: { monthlyIncome: 40000, salaryFrequency: 'monthly' }, onboardingStep: 2 }).expect(200);
    const res = await api().put('/api/profile').set(u.auth).send({ expenses: { rent: 9000 }, savings: { currentSavings: 15000 }, completed: true }).expect(200);
    expect(res.body.profile.personal.occupation).toBe('Teacher');
    expect(res.body.profile.income.monthlyIncome).toBe(40000);
    expect(res.body.profile.expenses.rent).toBe(9000);
    expect(res.body.profile.onboardingStep).toBe(2);

    const me = await api().get('/api/users/me').set(u.auth);
    expect(me.body.user.onboardingCompleted).toBe(true);

    // editing later
    const edit = await api().put('/api/profile').set(u.auth).send({ income: { monthlyIncome: 45000 } }).expect(200);
    expect(edit.body.profile.income.monthlyIncome).toBe(45000);
    expect(edit.body.profile.income.salaryFrequency).toBe('monthly');
  });

  it('rejects invalid or unknown profile fields', async () => {
    const u = await newUser();
    expect((await api().put('/api/profile').set(u.auth).send({ income: { monthlyIncome: -5 } })).status).toBe(400);
    expect((await api().put('/api/profile').set(u.auth).send({ user: 'someone-else' })).status).toBe(400);
  });
});

d('transactions + dashboard', () => {
  it('supports create, read, update, delete', async () => {
    const u = await newUser();
    const created = await addTx(u.auth, { type: 'expense', amount: 250.5, category: 'food', description: 'Lunch', date: thisMonth() });
    expect(created.status).toBe(201);
    const id = created.body.item.id;

    const upd = await api().patch(`/api/transactions/${id}`).set(u.auth).send({ amount: 300, description: 'Team lunch' });
    expect(upd.status).toBe(200);
    expect(upd.body.item.amount).toBe(300);
    expect(upd.body.item.category).toBe('food');

    expect((await api().get(`/api/transactions/${id}`).set(u.auth)).body.item.description).toBe('Team lunch');
    expect((await api().delete(`/api/transactions/${id}`).set(u.auth)).status).toBe(200);
    expect((await api().get(`/api/transactions/${id}`).set(u.auth)).status).toBe(404);
  });

  it('validates transaction input', async () => {
    const u = await newUser();
    expect((await addTx(u.auth, { type: 'expense', amount: 0, category: 'food', date: thisMonth() })).status).toBe(400);
    expect((await addTx(u.auth, { type: 'expense', amount: -5, category: 'food', date: thisMonth() })).status).toBe(400);
    expect((await addTx(u.auth, { type: 'bogus', amount: 5, category: 'food', date: thisMonth() })).status).toBe(400);
    expect((await addTx(u.auth, { type: 'expense', amount: 5, category: 'food', date: 'not-a-date' })).status).toBe(400);
  });

  it('filters, searches and paginates', async () => {
    const u = await newUser();
    for (let i = 0; i < 5; i++) await addTx(u.auth, { type: 'expense', amount: 100 + i, category: 'food', description: `Meal ${i}`, date: thisMonth(2 + i) });
    await addTx(u.auth, { type: 'expense', amount: 999, category: 'transport', description: 'Cab to airport', date: thisMonth(3) });
    await addTx(u.auth, { type: 'income', amount: 5000, category: 'salary', date: thisMonth(1) });

    const page1 = await api().get('/api/transactions?limit=3&page=1').set(u.auth);
    expect(page1.body.items).toHaveLength(3);
    expect(page1.body.total).toBe(7);
    expect(page1.body.hasMore).toBe(true);
    const page3 = await api().get('/api/transactions?limit=3&page=3').set(u.auth);
    expect(page3.body.items).toHaveLength(1);

    expect((await api().get('/api/transactions?category=food').set(u.auth)).body.total).toBe(5);
    expect((await api().get('/api/transactions?type=income').set(u.auth)).body.total).toBe(1);
    expect((await api().get('/api/transactions?search=airport').set(u.auth)).body.total).toBe(1);
    // regex characters are treated literally
    expect((await api().get('/api/transactions?search=.*').set(u.auth)).body.total).toBe(0);
    expect((await api().get(`/api/transactions?month=${monthStr()}`).set(u.auth)).body.total).toBe(7);
    expect((await api().get('/api/transactions?month=2001-01').set(u.auth)).body.total).toBe(0);
  });

  it('computes dashboard figures from real records and updates on every change', async () => {
    const u = await newUser();
    let dash = await api().get('/api/dashboard').set(u.auth);
    expect(dash.status).toBe(200);
    expect(dash.body.income.value).toBe(0);
    expect(dash.body.transactionCount).toBe(0);

    await addTx(u.auth, { type: 'income', amount: 50000, category: 'salary', date: thisMonth() });
    const food = await addTx(u.auth, { type: 'expense', amount: 3000, category: 'food', date: thisMonth() });
    await addTx(u.auth, { type: 'expense', amount: 1000, category: 'transport', date: thisMonth() });

    dash = await api().get('/api/dashboard').set(u.auth);
    expect(dash.body.income).toEqual({ value: 50000, basis: 'recorded' });
    expect(dash.body.expense.value).toBe(4000);
    expect(dash.body.balance.value).toBe(46000);
    expect(dash.body.byCategory).toEqual([
      { category: 'food', amount: 3000, percent: 75 },
      { category: 'transport', amount: 1000, percent: 25 },
    ]);
    expect(dash.body.recent).toHaveLength(3);

    await api().patch(`/api/transactions/${food.body.item.id}`).set(u.auth).send({ amount: 2000 });
    dash = await api().get('/api/dashboard').set(u.auth);
    expect(dash.body.expense.value).toBe(3000);
    expect(dash.body.balance.value).toBe(47000);

    await api().delete(`/api/transactions/${food.body.item.id}`).set(u.auth);
    dash = await api().get('/api/dashboard').set(u.auth);
    expect(dash.body.expense.value).toBe(1000);
    expect(dash.body.byCategory).toHaveLength(1);
  });

  it('labels onboarding values as estimates when no income is recorded', async () => {
    const u = await newUser();
    await api().put('/api/profile').set(u.auth).send({ income: { monthlyIncome: 30000 }, savings: { currentSavings: 12000 } });
    const dash = await api().get('/api/dashboard').set(u.auth);
    expect(dash.body.income).toEqual({ value: 30000, basis: 'estimated' });
    expect(dash.body.savings.current).toBe(12000);
    expect(dash.body.balance.basis).toBe('recorded');
  });

  it('only counts transactions from the requested month', async () => {
    const u = await newUser();
    await addTx(u.auth, { type: 'expense', amount: 700, category: 'food', date: '2001-01-15T12:00:00.000Z' });
    const dash = await api().get('/api/dashboard').set(u.auth);
    expect(dash.body.expense.value).toBe(0);
    const old = await api().get('/api/dashboard?month=2001-01').set(u.auth);
    expect(old.body.expense.value).toBe(700);
  });
});

d('budgets', () => {
  it('tracks spent, remaining and status', async () => {
    const u = await newUser();
    const overall = await api().post('/api/budgets').set(u.auth).send({ month: monthStr(), category: 'overall', amount: 10000 });
    expect(overall.status).toBe(201);
    const foodB = await api().post('/api/budgets').set(u.auth).send({ month: monthStr(), category: 'food', amount: 2000 });
    expect(foodB.status).toBe(201);

    await addTx(u.auth, { type: 'expense', amount: 1700, category: 'food', date: thisMonth() });
    let list = await api().get(`/api/budgets?month=${monthStr()}`).set(u.auth);
    let food = list.body.items.find((b: any) => b.category === 'food');
    expect(food).toMatchObject({ spent: 1700, remaining: 300, percent: 85, status: 'near' });
    expect(list.body.items.find((b: any) => b.category === 'overall')).toMatchObject({ spent: 1700, remaining: 8300, status: 'ok' });

    await addTx(u.auth, { type: 'expense', amount: 500, category: 'food', date: thisMonth() });
    list = await api().get(`/api/budgets?month=${monthStr()}`).set(u.auth);
    food = list.body.items.find((b: any) => b.category === 'food');
    expect(food).toMatchObject({ spent: 2200, remaining: -200, status: 'over' });

    const upd = await api().patch(`/api/budgets/${foodB.body.item.id}`).set(u.auth).send({ amount: 5000 });
    expect(upd.body.item).toMatchObject({ amount: 5000, status: 'ok' });

    const dash = await api().get('/api/dashboard').set(u.auth);
    expect(dash.body.budget).toMatchObject({ category: 'overall', spent: 2200 });

    expect((await api().delete(`/api/budgets/${foodB.body.item.id}`).set(u.auth)).status).toBe(200);
    list = await api().get(`/api/budgets?month=${monthStr()}`).set(u.auth);
    expect(list.body.items).toHaveLength(1);
  });

  it('rejects duplicate and invalid budgets', async () => {
    const u = await newUser();
    await api().post('/api/budgets').set(u.auth).send({ month: monthStr(), category: 'rent', amount: 9000 }).expect(201);
    expect((await api().post('/api/budgets').set(u.auth).send({ month: monthStr(), category: 'rent', amount: 8000 })).status).toBe(409);
    expect((await api().post('/api/budgets').set(u.auth).send({ month: '2025-13', category: 'rent', amount: 8000 })).status).toBe(400);
    expect((await api().post('/api/budgets').set(u.auth).send({ month: monthStr(), category: 'rent', amount: 0 })).status).toBe(400);
  });
});

d('savings goals', () => {
  it('creates, contributes and reports progress', async () => {
    const u = await newUser();
    const future = new Date(Date.now() + 200 * 86_400_000).toISOString();
    const g = await api().post('/api/goals').set(u.auth).send({ name: 'Emergency fund', targetAmount: 10000, targetDate: future });
    expect(g.status).toBe(201);
    expect(g.body.item).toMatchObject({ savedAmount: 0, remaining: 10000, percent: 0 });

    const c = await api().post(`/api/goals/${g.body.item.id}/contribute`).set(u.auth).send({ amount: 2500 });
    expect(c.body.item).toMatchObject({ savedAmount: 2500, remaining: 7500, percent: 25, completed: false });
    expect(c.body.item.monthlyNeeded).toBeGreaterThan(0);

    const done = await api().post(`/api/goals/${g.body.item.id}/contribute`).set(u.auth).send({ amount: 7500 });
    expect(done.body.item).toMatchObject({ percent: 100, completed: true, remaining: 0 });

    expect((await api().post(`/api/goals/${g.body.item.id}/contribute`).set(u.auth).send({ amount: -1 })).status).toBe(400);

    const dash = await api().get('/api/dashboard').set(u.auth);
    expect(dash.body.savings.inGoals).toBe(10000);
    expect((await api().delete(`/api/goals/${g.body.item.id}`).set(u.auth)).status).toBe(200);
    expect((await api().get('/api/goals').set(u.auth)).body.items).toHaveLength(0);
  });
});

d('user data isolation', () => {
  it("never lets one user read or change another user's records", async () => {
    const a = await newUser('A');
    const b = await newUser('B');

    const tx = await addTx(a.auth, { type: 'expense', amount: 500, category: 'food', date: thisMonth() });
    const budget = await api().post('/api/budgets').set(a.auth).send({ month: monthStr(), category: 'food', amount: 1000 });
    const goal = await api().post('/api/goals').set(a.auth).send({ name: 'Trip', targetAmount: 5000 });
    (callGemini as jest.Mock).mockResolvedValueOnce('hello');
    const chat = await api().post('/api/chats/message').set(a.auth).send({ message: 'How much did I spend?' });
    const imp = await api().post('/api/imports').set(a.auth).attach('file', makePdf(STATEMENT_LINES), { filename: 'a.pdf', contentType: 'application/pdf' });
    expect(imp.status).toBe(201);

    const txId = tx.body.item.id;
    expect((await api().get(`/api/transactions/${txId}`).set(b.auth)).status).toBe(404);
    expect((await api().patch(`/api/transactions/${txId}`).set(b.auth).send({ amount: 1 })).status).toBe(404);
    expect((await api().delete(`/api/transactions/${txId}`).set(b.auth)).status).toBe(404);
    expect((await api().patch(`/api/budgets/${budget.body.item.id}`).set(b.auth).send({ amount: 1 })).status).toBe(404);
    expect((await api().delete(`/api/budgets/${budget.body.item.id}`).set(b.auth)).status).toBe(404);
    expect((await api().post(`/api/goals/${goal.body.item.id}/contribute`).set(b.auth).send({ amount: 10 })).status).toBe(404);
    expect((await api().delete(`/api/goals/${goal.body.item.id}`).set(b.auth)).status).toBe(404);
    expect((await api().get(`/api/chats/${chat.body.chatId}`).set(b.auth)).status).toBe(404);
    expect((await api().delete(`/api/chats/${chat.body.chatId}`).set(b.auth)).status).toBe(404);
    expect((await api().get(`/api/imports/${imp.body.import.id}`).set(b.auth)).status).toBe(404);
    expect((await api().post(`/api/imports/${imp.body.import.id}/confirm`).set(b.auth).send({ rows: [{ id: imp.body.import.rows[0].id, date: thisMonth(), description: 'x', type: 'expense', amount: 1, category: 'other' }] })).status).toBe(404);
    // chatting into someone else's chat id must also fail
    expect((await api().post('/api/chats/message').set(b.auth).send({ chatId: chat.body.chatId, message: 'hi' })).status).toBe(404);

    expect((await api().get('/api/transactions').set(b.auth)).body.total).toBe(0);
    expect((await api().get(`/api/budgets?month=${monthStr()}`).set(b.auth)).body.items).toHaveLength(0);
    expect((await api().get('/api/goals').set(b.auth)).body.items).toHaveLength(0);
    expect((await api().get('/api/chats').set(b.auth)).body.items).toHaveLength(0);
    expect((await api().get('/api/dashboard').set(b.auth)).body.expense.value).toBe(0);

    // A's data is untouched
    expect((await api().get(`/api/transactions/${txId}`).set(a.auth)).body.item.amount).toBe(500);
  });

  it('ignores attempts to set ownership fields from the client', async () => {
    const a = await newUser('A');
    const b = await newUser('B');
    const res = await addTx(a.auth, { type: 'expense', amount: 10, category: 'food', date: thisMonth(), user: b.id });
    expect(res.status).toBe(201);
    expect((await api().get('/api/transactions').set(b.auth)).body.total).toBe(0);
    expect((await api().get('/api/transactions').set(a.auth)).body.total).toBe(1);
  });
});

d('bank statement import', () => {
  const upload = (auth: any, buf: Buffer, filename = 'statement.pdf', contentType = 'application/pdf') =>
    api().post('/api/imports').set(auth).attach('file', buf, { filename, contentType });

  it('parses a PDF, lets the user review, imports once, and flags duplicates on re-upload', async () => {
    const u = await newUser();
    const pdf = makePdf(STATEMENT_LINES);
    const up = await upload(u.auth, pdf);
    expect(up.status).toBe(201);
    const rows = up.body.import.rows as any[];
    expect(rows).toHaveLength(5);
    expect(rows.every((r) => r.duplicate === false)).toBe(true);
    expect(rows.find((r) => r.category === 'salary')).toMatchObject({ type: 'income', amount: 50000 });

    // Nothing is imported until the user confirms.
    expect((await api().get('/api/transactions').set(u.auth)).body.total).toBe(0);

    // User fixes one category and drops one row.
    const send = rows.slice(0, 4).map((r) => ({ id: r.id, date: r.date, description: r.description, type: r.type, amount: r.amount, category: r.category === 'food' ? 'entertainment' : r.category }));
    const conf = await api().post(`/api/imports/${up.body.import.id}/confirm`).set(u.auth).send({ rows: send });
    expect(conf.status).toBe(200);
    expect(conf.body).toEqual({ imported: 4, skippedDuplicates: 0 });
    const all = await api().get('/api/transactions').set(u.auth);
    expect(all.body.total).toBe(4);
    expect(all.body.items.some((t: any) => t.category === 'entertainment')).toBe(true);
    expect(all.body.items.every((t: any) => t.origin === 'import')).toBe(true);

    // Cannot confirm the same import twice
    expect((await api().post(`/api/imports/${up.body.import.id}/confirm`).set(u.auth).send({ rows: send })).status).toBe(400);

    // Re-uploading the same statement: already-imported rows are flagged, the unimported one is not
    const again = await upload(u.auth, pdf);
    expect(again.body.alreadyImported).toBe(true);
    const dupFlags = (again.body.import.rows as any[]).map((r) => r.duplicate);
    expect(dupFlags.filter(Boolean)).toHaveLength(4);
    expect(dupFlags.filter((x) => !x)).toHaveLength(1);

    // Even if the user selects everything, duplicates are skipped, not double counted
    const rows2 = (again.body.import.rows as any[]).map((r) => ({ id: r.id, date: r.date, description: r.description, type: r.type, amount: r.amount, category: r.category }));
    const conf2 = await api().post(`/api/imports/${again.body.import.id}/confirm`).set(u.auth).send({ rows: rows2 });
    expect(conf2.body).toEqual({ imported: 1, skippedDuplicates: 4 });
    expect((await api().get('/api/transactions').set(u.auth)).body.total).toBe(5);
  });

  it('keeps genuine same-day repeat transactions as separate rows', async () => {
    const u = await newUser();
    const up = await upload(u.auth, makePdf(STATEMENT_LINES));
    const rows = (up.body.import.rows as any[]).map((r) => ({ id: r.id, date: r.date, description: r.description, type: r.type, amount: r.amount, category: r.category }));
    const conf = await api().post(`/api/imports/${up.body.import.id}/confirm`).set(u.auth).send({ rows });
    expect(conf.body.imported).toBe(5); // two identical BIGBASKET rows both kept
  });

  it('ignores row ids that do not belong to the import', async () => {
    const u = await newUser();
    const up = await upload(u.auth, makePdf(STATEMENT_LINES));
    const bogus = [{ id: new mongoose.Types.ObjectId().toString(), date: thisMonth(), description: 'fake', type: 'expense', amount: 1, category: 'other' }];
    expect((await api().post(`/api/imports/${up.body.import.id}/confirm`).set(u.auth).send({ rows: bogus })).status).toBe(400);
  });

  it('returns clear errors for bad uploads and lets manual entry keep working', async () => {
    const u = await newUser();
    const notPdf = await upload(u.auth, Buffer.from('hello world'), 'notes.txt', 'text/plain');
    expect(notPdf.status).toBe(400);

    const fake = await upload(u.auth, Buffer.from('this is not really a pdf at all'), 'fake.pdf', 'application/pdf');
    expect(fake.status).toBe(400);
    expect(fake.body.error.message).toMatch(/valid PDF/i);

    const blank = await upload(u.auth, makePdf([]));
    expect(blank.status).toBe(422);
    expect(blank.body.error.code).toBe('PDF_NO_TEXT');

    const unrelated = await upload(u.auth, makePdf(['Dear customer,', 'Thank you for banking with us.', 'Your cheque book has been dispatched to your address.']));
    expect(unrelated.status).toBe(422);
    expect(unrelated.body.error.code).toBe('PDF_NO_TRANSACTIONS');

    const none = await api().post('/api/imports').set(u.auth);
    expect(none.status).toBe(400);

    expect((await addTx(u.auth, { type: 'expense', amount: 99, category: 'food', date: thisMonth() })).status).toBe(201);
  });
});

d('Nemo AI chat', () => {
  beforeEach(() => (callGemini as jest.Mock).mockClear());

  it("sends Gemini the user's real, backend-computed figures", async () => {
    const u = await newUser('Meera');
    await addTx(u.auth, { type: 'income', amount: 40000, category: 'salary', date: thisMonth() });
    await addTx(u.auth, { type: 'expense', amount: 6000, category: 'groceries', date: thisMonth() });
    await addTx(u.auth, { type: 'expense', amount: 2500, category: 'food', date: thisMonth() });
    await api().post('/api/budgets').set(u.auth).send({ month: monthStr(), category: 'overall', amount: 20000 });

    const res = await api().post('/api/chats/message').set(u.auth).send({ message: 'Can I afford a purchase of ₹5,000?' });
    expect(res.status).toBe(200);
    expect(res.body.reply).toBe('Hi! I am Nemo.');

    const [system, history, message] = (callGemini as jest.Mock).mock.calls[0];
    expect(message).toBe('Can I afford a purchase of ₹5,000?');
    expect(history).toEqual([]);
    const ctx = JSON.parse(system.split('CONTEXT (JSON, computed by the app just now):\n')[1]);
    expect(ctx.userName).toBe('Meera');
    expect(ctx.thisMonth).toMatchObject({ incomeRecorded: 40000, expensesRecorded: 8500, balanceRecorded: 31500 });
    expect(ctx.thisMonth.foodSpend).toEqual({ groceries: 6000, eatingOut: 2500, total: 8500 });
    expect(ctx.purchaseCheck).toMatchObject({ amount: 5000, balanceBefore: 31500, balanceAfterPurchase: 26500, overallBudgetRemainingAfter: 6500 });
    expect(ctx.budgets[0]).toMatchObject({ category: 'overall', budget: 20000, spent: 8500, remaining: 11500 });
    expect(system).toMatch(/not a certified financial advisor/i);
    expect(system).not.toContain('test-key-not-real'); // API key never goes into prompts
  });

  it('flags missing data instead of letting the model guess', async () => {
    const u = await newUser();
    await api().post('/api/chats/message').set(u.auth).send({ message: 'How much do I have left this month?' });
    const system = (callGemini as jest.Mock).mock.calls[0][0] as string;
    const ctx = JSON.parse(system.split('CONTEXT (JSON, computed by the app just now):\n')[1]);
    expect(ctx.dataGaps).toEqual(expect.arrayContaining([expect.stringMatching(/No transactions/), expect.stringMatching(/No budgets/)]));
    expect(ctx.purchaseCheck).toBeUndefined();
  });

  it('saves history, supports follow-ups, listing, reopening and deleting', async () => {
    const u = await newUser();
    const first = await api().post('/api/chats/message').set(u.auth).send({ message: 'Where am I spending the most?' });
    const chatId = first.body.chatId;
    expect(first.body.title).toBe('Where am I spending the most?');

    (callGemini as jest.Mock).mockResolvedValueOnce('Mostly food.');
    const second = await api().post('/api/chats/message').set(u.auth).send({ chatId, message: 'And how can I reduce it?' });
    expect(second.body.chatId).toBe(chatId);
    const history = (callGemini as jest.Mock).mock.calls[1][1];
    expect(history).toEqual([
      { role: 'user', content: 'Where am I spending the most?' },
      { role: 'model', content: 'Hi! I am Nemo.' },
    ]);

    const other = await api().post('/api/chats/message').set(u.auth).send({ message: 'Start a new chat please' });
    expect(other.body.chatId).not.toBe(chatId);

    const list = await api().get('/api/chats').set(u.auth);
    expect(list.body.items).toHaveLength(2);
    expect(list.body.items[0].messages).toBeUndefined();

    const opened = await api().get(`/api/chats/${chatId}`).set(u.auth);
    expect(opened.body.chat.messages.map((m: any) => m.role)).toEqual(['user', 'model', 'user', 'model']);

    expect((await api().delete(`/api/chats/${chatId}`).set(u.auth)).status).toBe(200);
    expect((await api().get(`/api/chats/${chatId}`).set(u.auth)).status).toBe(404);
    expect((await api().get('/api/chats').set(u.auth)).body.items).toHaveLength(1);
  });

  it('does not save a half conversation when the AI fails', async () => {
    const u = await newUser();
    const { AppError } = await import('../utils/errors');
    (callGemini as jest.Mock).mockRejectedValueOnce(new AppError(502, 'Nemo could not answer right now.', 'AI_FAILED'));
    const res = await api().post('/api/chats/message').set(u.auth).send({ message: 'Hello?' });
    expect(res.status).toBe(502);
    expect((await api().get('/api/chats').set(u.auth)).body.items).toHaveLength(0);
  });

  it('validates the message', async () => {
    const u = await newUser();
    expect((await api().post('/api/chats/message').set(u.auth).send({ message: '   ' })).status).toBe(400);
    expect((await api().post('/api/chats/message').set(u.auth).send({ message: 'x'.repeat(2001) })).status).toBe(400);
  });
});

d('notifications + settings', () => {
  it('reads and updates notification preferences', async () => {
    const u = await newUser();
    const def = await api().get('/api/notifications/preferences').set(u.auth);
    expect(def.body.preferences).toMatchObject({ dailyReminder: true, budgetAlerts: true, goalReminders: true, unusualSpending: true, monthlySummary: true });
    const upd = await api().put('/api/notifications/preferences').set(u.auth).send({ budgetAlerts: false, reminderHour: 9 });
    expect(upd.body.preferences).toMatchObject({ budgetAlerts: false, reminderHour: 9, dailyReminder: true });
    expect((await api().put('/api/notifications/preferences').set(u.auth).send({ reminderHour: 30 })).status).toBe(400);
    expect((await api().put('/api/notifications/preferences').set(u.auth).send({ user: 'x' })).status).toBe(400);
  });

  it('registers and removes push tokens', async () => {
    const u = await newUser();
    const token = 'ExponentPushToken[abcdefghijklmnop]';
    await api().post('/api/users/me/push-token').set(u.auth).send({ token }).expect(200);
    await api().post('/api/users/me/push-token').set(u.auth).send({ token }).expect(200);
    let raw = await mongoose.connection.collection('users').findOne({ email: u.email });
    expect(raw!.expoPushTokens).toEqual([token]);
    await api().delete('/api/users/me/push-token').set(u.auth).send({ token }).expect(200);
    raw = await mongoose.connection.collection('users').findOne({ email: u.email });
    expect(raw!.expoPushTokens).toEqual([]);
  });

  it('updates profile name and rejects bad currency codes', async () => {
    const u = await newUser();
    const ok = await api().patch('/api/users/me').set(u.auth).send({ name: 'New Name' });
    expect(ok.body.user.name).toBe('New Name');
    expect((await api().patch('/api/users/me').set(u.auth).send({ currency: 'RUPEES' })).status).toBe(400);
  });

  it('deletes the account and all data only with the right password', async () => {
    const u = await newUser();
    await addTx(u.auth, { type: 'expense', amount: 10, category: 'food', date: thisMonth() });
    await api().post('/api/goals').set(u.auth).send({ name: 'G', targetAmount: 100 });
    await api().post('/api/chats/message').set(u.auth).send({ message: 'hi' });

    expect((await api().post('/api/users/me/delete').set(u.auth).send({ password: 'wrongpass1' })).status).toBe(400);
    expect((await api().post('/api/users/me/delete').set(u.auth).send({ password: 'Passw0rdOK' })).status).toBe(200);

    expect((await api().get('/api/users/me').set(u.auth)).status).toBe(401);
    const oid = new mongoose.Types.ObjectId(u.id);
    for (const c of ['transactions', 'savingsgoals', 'chats', 'financialprofiles', 'notificationpreferences', 'budgets', 'bankstatementimports', 'incomes']) {
      expect(await mongoose.connection.collection(c).countDocuments({ user: oid })).toBe(0);
    }
    expect((await api().post('/api/auth/login').send({ email: u.email, password: 'Passw0rdOK' })).status).toBe(401);
  });
});

describe('integration suite status', () => {
  it(dbReady ? 'ran against a real MongoDB' : 'was skipped: no test database available (see globalSetup)', () => {
    expect(true).toBe(true);
  });
});
