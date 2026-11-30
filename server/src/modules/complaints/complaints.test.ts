import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../../server.js';
import { prisma } from '../../lib/prisma.js';

describe('Complaints & Cryptographic Anonymity API', () => {
  it('stores NO authorId on anonymous complaints and hashes tracking code', async () => {
    const studentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@bmsit.ac.in', password: 'Student@123' });
    const studentCookie = studentLogin.headers['set-cookie'] as unknown as string[];

    const submitRes = await request(app)
      .post('/api/complaints')
      .set('Cookie', studentCookie)
      .send({
        category: 'FACILITY',
        severity: 'MEDIUM',
        title: 'Lab AC not cooling',
        description: 'The air conditioning in Lab-CR-203 has not been working for 3 days.',
        isAnonymous: true,
      });

    expect(submitRes.status).toBe(201);
    expect(submitRes.body.trackingCode).toMatch(/^BMSIT-[A-F0-9]{4}-[A-F0-9]{4}$/);
    const complaintId = submitRes.body.complaint.id;

    // Verify DB row has NULL authorId and hashed trackingCode
    const dbRow = await prisma.complaint.findUnique({ where: { id: complaintId } });
    expect(dbRow).not.toBeNull();
    expect(dbRow!.authorId).toBeNull();
    expect(dbRow!.trackingCodeHash).not.toBe(submitRes.body.trackingCode);

    // Track using the code
    const trackRes = await request(app)
      .get(`/api/complaints/track/${submitRes.body.trackingCode}`)
      .set('Cookie', studentCookie);
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.complaint.title).toBe('Lab AC not cooling');

    // Student cannot access HOD/ADMIN reviewer route
    const forbidden = await request(app).get('/api/complaints/review').set('Cookie', studentCookie);
    expect(forbidden.status).toBe(403);
  });
});
