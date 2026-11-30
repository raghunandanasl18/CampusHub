import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../../server.js';

describe('Auth & RBAC API', () => {
  let studentCookie: string[];
  let adminCookie: string[];

  it('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('POST /api/auth/login rejects invalid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@bmsit.ac.in', password: 'wrongpassword' });
    expect(res.status).toBe(401);
  });

  it('POST /api/auth/login succeeds with email and sets httpOnly cookie', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@bmsit.ac.in', password: 'Student@123' });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('student@bmsit.ac.in');
    expect(res.body.user.role).toBe('STUDENT');
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies).toBeDefined();
    expect(cookies.some((c) => c.includes('campushub_token=') && c.includes('HttpOnly'))).toBe(true);
    studentCookie = cookies;
  });

  it('POST /api/auth/login succeeds with USN (case-insensitive)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ usn: '1by24cs001', password: 'Student@123' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('STUDENT');
    expect(res.body.user.usn).toBe('1BY24CS001');
  });

  it('GET /api/auth/me returns 401 without cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('GET /api/auth/me returns user with valid cookie', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', studentCookie);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('student@bmsit.ac.in');
  });

  it('GET /api/auth/admin-check enforces RBAC (403 for STUDENT, 200 for ADMIN)', async () => {
    const forbidden = await request(app).get('/api/auth/admin-check').set('Cookie', studentCookie);
    expect(forbidden.status).toBe(403);

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@bmsit.ac.in', password: 'Admin@123' });
    adminCookie = adminLogin.headers['set-cookie'] as unknown as string[];

    const allowed = await request(app).get('/api/auth/admin-check').set('Cookie', adminCookie);
    expect(allowed.status).toBe(200);
    expect(allowed.body.role).toBe('ADMIN');
  });
});
