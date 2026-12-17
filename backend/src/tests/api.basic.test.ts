import request from 'supertest';
import { createApp } from '../app';

const app = createApp();

describe('API without a database', () => {
  it('rejects protected routes without a token', async () => {
    for (const path of ['/api/dashboard', '/api/transactions', '/api/budgets', '/api/goals', '/api/chats', '/api/profile']) {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });

  it('rejects a garbage token', async () => {
    const res = await request(app).get('/api/dashboard').set('Authorization', 'Bearer not-a-token');
    expect(res.status).toBe(401);
  });

  it('validates signup input before touching the database', async () => {
    const bad = await request(app).post('/api/auth/signup').send({ name: '', email: 'nope', password: 'short' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('VALIDATION_ERROR');
    const weak = await request(app).post('/api/auth/signup').send({ name: 'A', email: 'a@b.co', password: 'onlyletters' });
    expect(weak.status).toBe(400);
  });

  it('validates login input', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'x' });
    expect(res.status).toBe(400);
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('sets security headers and hides x-powered-by', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('reports degraded health when the database is down', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(503);
    expect(res.body.db).toBe('down');
  });
});
