import { Request, Router } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../../lib/prisma.js';
import { loginSchema, registerSchema } from './auth.schema.js';
import { authenticate, generateToken } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';

const router = Router();

function getCookieOptions(req: Request) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' && isHttps,
    sameSite: 'lax' as const,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
  };
}

router.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findFirst({
      where: data.email
        ? { email: { equals: data.email.trim(), mode: 'insensitive' } }
        : { usn: { equals: data.usn!.trim(), mode: 'insensitive' } },
      include: { section: true },
    });
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    const valid = await bcrypt.compare(data.password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    const token = generateToken({ id: user.id, email: user.email, role: user.role, name: user.name });
    res.cookie('campushub_token', token, getCookieOptions(req));
    res.json({
      user: {
        id: user.id,
        email: user.email,
        usn: user.usn,
        name: user.name,
        role: user.role,
        department: user.department,
        section: user.section,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const normalizedEmail = data.email.trim().toLowerCase();
    const existing = await prisma.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
    });
    if (existing) {
      res.status(409).json({ error: 'Email already registered' });
      return;
    }
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        name: data.name,
        passwordHash,
        usn: data.usn?.trim().toUpperCase(),
        role: 'STUDENT', // Public registration always defaults to STUDENT
        sectionId: data.sectionId,
      },
      include: { section: true },
    });
    const token = generateToken({ id: user.id, email: user.email, role: user.role, name: user.name });
    res.cookie('campushub_token', token, getCookieOptions(req));
    res.status(201).json({
      user: {
        id: user.id,
        email: user.email,
        usn: user.usn,
        name: user.name,
        role: user.role,
        department: user.department,
        section: user.section,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  const { maxAge: _maxAge, ...clearOpts } = getCookieOptions(req);
  res.clearCookie('campushub_token', clearOpts);
  res.json({ message: 'Logged out' });
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        usn: true,
        name: true,
        role: true,
        department: true,
        avatarUrl: true,
        section: true,
      },
    });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// Admin-only role check test route
router.get('/admin-check', authenticate, authorize('ADMIN', 'HOD'), (req, res) => {
  res.json({ ok: true, role: req.user!.role });
});

export default router;
