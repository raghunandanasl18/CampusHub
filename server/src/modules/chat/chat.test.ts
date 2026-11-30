import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../../server.js';
import { prisma } from '../../lib/prisma.js';
import { validateFileMagicBytes, MAX_FILE_SIZE_BYTES } from './fileValidator.js';

describe('Chat File Validation & Download Access Control', () => {
  it('accepts valid PDF magic bytes', () => {
    const pdfBuf = Buffer.from('%PDF-1.4\n%fake pdf content');
    const res = validateFileMagicBytes(pdfBuf, 'lecture_notes.pdf');
    expect(res.valid).toBe(true);
    expect(res.mimeType).toBe('application/pdf');
  });

  it('rejects spoofed .pdf with executable MZ header', () => {
    const exeBuf = Buffer.from('MZ\x90\x00fake-executable');
    const res = validateFileMagicBytes(exeBuf, 'malware.pdf');
    expect(res.valid).toBe(false);
  });

  it('rejects disallowed extensions (.exe, .sh, .zip)', () => {
    const buf = Buffer.from('echo pwned');
    expect(validateFileMagicBytes(buf, 'script.sh').valid).toBe(false);
    expect(validateFileMagicBytes(buf, 'app.exe').valid).toBe(false);
    expect(validateFileMagicBytes(buf, 'archive.zip').valid).toBe(false);
  });

  it('rejects files exceeding 25 MB limit', () => {
    const huge = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1, 0x25);
    huge.write('%PDF', 0, 'ascii');
    const res = validateFileMagicBytes(huge, 'huge.pdf');
    expect(res.valid).toBe(false);
  });

  it('enforces channel membership check on file download (403 for non-members)', async () => {
    const studentLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@bmsit.ac.in', password: 'Student@123' });
    const studentCookie = studentLogin.headers['set-cookie'] as unknown as string[];

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@bmsit.ac.in', password: 'Admin@123' });
    const adminCookie = adminLogin.headers['set-cookie'] as unknown as string[];

    // Create a private DM channel between Admin and HOD only
    const hod = await prisma.user.findUnique({ where: { email: 'hod@bmsit.ac.in' } });
    const dmRes = await request(app)
      .post('/api/chat/dm')
      .set('Cookie', adminCookie)
      .send({ targetUserId: hod!.id });
    const channelId = dmRes.body.channel.id;

    // Upload a valid PNG to that private DM channel
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const msgRes = await request(app)
      .post(`/api/chat/channels/${channelId}/messages`)
      .set('Cookie', adminCookie)
      .field('content', 'Confidential image')
      .attach('files', pngBuf, 'secret.png');
    expect(msgRes.status).toBe(201);
    const fileId = msgRes.body.message.attachments[0].id;

    // Student (NOT a member of Admin-HOD DM) must get 403!
    const denied = await request(app)
      .get(`/api/chat/files/${fileId}`)
      .set('Cookie', studentCookie);
    expect(denied.status).toBe(403);

    // Admin (member) gets 200 with nosniff header
    const allowed = await request(app)
      .get(`/api/chat/files/${fileId}`)
      .set('Cookie', adminCookie);
    expect(allowed.status).toBe(200);
    expect(allowed.headers['x-content-type-options']).toBe('nosniff');
  });
});
