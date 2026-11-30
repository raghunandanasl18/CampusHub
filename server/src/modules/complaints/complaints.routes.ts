import { Router } from 'express';
import { createHash, createHmac, randomBytes, randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import { env } from '../../config/env.js';
import {
  MAX_FILES_PER_MESSAGE,
  MAX_FILE_SIZE_BYTES,
  sanitizeFilename,
  validateFileMagicBytes,
} from '../chat/fileValidator.js';

const router = Router();
const p = (v: string | string[]) => (Array.isArray(v) ? v[0] : v);
const REVIEWER_ROLES = ['HOD', 'ADMIN', 'FACULTY'];
const SUBMITTER_ROLES = ['STUDENT', 'CR', 'FACULTY'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_MESSAGE,
  },
});

// Daily rotating salt in memory for zero-join rate limiting on anonymous complaints
let currentSaltDay = new Date().toISOString().slice(0, 10);
let dailySalt = randomBytes(32).toString('hex');

function getDailySalt(): string {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== currentSaltDay) {
    currentSaltDay = today;
    dailySalt = randomBytes(32).toString('hex');
  }
  return dailySalt;
}

const anonymousRateLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  max: 25,
  keyGenerator: (req) => {
    const uid = req.user?.id || 'anon';
    return createHmac('sha256', getDailySalt()).update(uid).digest('hex');
  },
  message: { error: 'Daily submission limit reached. Please try again tomorrow.' },
});

function hashTrackingCode(code: string): string {
  return createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
}

function generateTrackingCode(): string {
  const part1 = randomBytes(2).toString('hex').toUpperCase();
  const part2 = randomBytes(2).toString('hex').toUpperCase();
  return `BMSIT-${part1}-${part2}`;
}

const createComplaintSchema = z.object({
  category: z.enum(['ACADEMIC', 'FACILITY', 'FACULTY_CONDUCT', 'HARASSMENT', 'RAGGING', 'OTHER']),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  title: z.string().min(3).max(160),
  description: z.string().min(10).max(5000),
  targetRole: z.enum(['HOD', 'FACULTY']).default('HOD'),
  targetFacultyId: z.preprocess((v) => (v === '' ? null : v), z.string().uuid().nullable().optional()),
  isAnonymous: z.preprocess((v) => v === true || v === 'true', z.boolean().default(false)),
});

const reviewUpdateSchema = z.object({
  status: z.enum(['RECEIVED', 'IN_REVIEW', 'ACTION_TAKEN', 'CLOSED']),
  internalNotes: z.string().max(3000).optional(),
});

// Submit complaint (STUDENT / FACULTY only; NO userId/IP/UA stored if anonymous; supports file attachments)
router.post(
  '/',
  authenticate,
  authorize(...SUBMITTER_ROLES),
  anonymousRateLimiter,
  upload.array('files', MAX_FILES_PER_MESSAGE),
  async (req, res, next) => {
    try {
      const data = createComplaintSchema.parse(req.body);
      const uploadedFiles = (req.files as Express.Multer.File[]) || [];

      const validatedFiles: { buffer: Buffer; originalName: string; mimeType: string; size: number }[] = [];
      for (const f of uploadedFiles) {
        const check = validateFileMagicBytes(f.buffer, f.originalname);
        if (!check.valid) {
          res.status(400).json({ error: check.error || 'Invalid attachment file' });
          return;
        }
        validatedFiles.push({
          buffer: f.buffer,
          originalName: sanitizeFilename(f.originalname),
          mimeType: check.mimeType!,
          size: f.size,
        });
      }

      const trackingCode = generateTrackingCode();
      const trackingCodeHash = hashTrackingCode(trackingCode);

      const complaint = await prisma.complaint.create({
        data: {
          trackingCodeHash,
          category: data.category,
          severity: data.severity,
          title: data.title,
          description: data.description,
          targetRole: req.user!.role === 'FACULTY' ? 'HOD' : data.targetRole,
          targetFacultyId: data.targetRole === 'FACULTY' ? data.targetFacultyId || null : null,
          isAnonymous: data.isAnonymous,
          authorId: data.isAnonymous ? null : req.user!.id,
        },
        select: {
          id: true,
          category: true,
          severity: true,
          status: true,
          isAnonymous: true,
          createdAt: true,
        },
      });

      if (validatedFiles.length > 0) {
        const uploadDir = path.resolve(process.cwd(), env.UPLOAD_DIR);
        await fs.mkdir(uploadDir, { recursive: true });
        for (const vf of validatedFiles) {
          const storedName = `${randomUUID()}${path.extname(vf.originalName).toLowerCase()}`;
          await fs.writeFile(path.join(uploadDir, storedName), vf.buffer);
          await prisma.complaintFile.create({
            data: {
              complaintId: complaint.id,
              originalName: vf.originalName,
              storedName,
              mimeType: vf.mimeType,
              fileSize: vf.size,
            },
          });
        }
      }

      res.status(201).json({
        complaint,
        trackingCode,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Named complaints ("My complaints")
router.get('/mine', authenticate, async (req, res, next) => {
  try {
    const complaints = await prisma.complaint.findMany({
      where: { authorId: req.user!.id, isAnonymous: false },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        category: true,
        severity: true,
        title: true,
        description: true,
        status: true,
        createdAt: true,
        attachments: true,
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    res.json({ complaints });
  } catch (err) {
    next(err);
  }
});

// Track complaint by tracking code (works anonymously!)
router.get('/track/:code', authenticate, async (req, res, next) => {
  try {
    const codeHash = hashTrackingCode(p(req.params.code));
    const complaint = await prisma.complaint.findUnique({
      where: { trackingCodeHash: codeHash },
      select: {
        id: true,
        category: true,
        severity: true,
        title: true,
        description: true,
        status: true,
        isAnonymous: true,
        createdAt: true,
        updatedAt: true,
        attachments: true,
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!complaint) {
      res.status(404).json({ error: 'Invalid tracking code' });
      return;
    }
    res.json({ complaint });
  } catch (err) {
    next(err);
  }
});

// Submitter sends anonymous follow-up message using tracking code
router.post('/track/:code/messages', authenticate, async (req, res, next) => {
  try {
    const { message } = z.object({ message: z.string().min(1).max(2000) }).parse(req.body);
    const codeHash = hashTrackingCode(p(req.params.code));
    const complaint = await prisma.complaint.findUnique({ where: { trackingCodeHash: codeHash } });
    if (!complaint) {
      res.status(404).json({ error: 'Invalid tracking code' });
      return;
    }

    const msg = await prisma.complaintMessage.create({
      data: {
        complaintId: complaint.id,
        senderRole: 'SUBMITTER',
        message,
      },
    });
    res.status(201).json({ message: msg });
  } catch (err) {
    next(err);
  }
});

// Download / preview complaint attachment (authorized for HOD/ADMIN, named author, or valid tracking code)
router.get('/files/:fileId', authenticate, async (req, res, next) => {
  try {
    const fileId = p(req.params.fileId);
    const file = await prisma.complaintFile.findUnique({
      where: { id: fileId },
      include: { complaint: true },
    });
    if (!file) {
      res.status(404).json({ error: 'Attachment not found' });
      return;
    }

    const isReviewer =
      req.user!.role === 'HOD' ||
      req.user!.role === 'ADMIN' ||
      (req.user!.role === 'FACULTY' && file.complaint.targetRole === 'FACULTY');
    const isAuthor = file.complaint.authorId === req.user!.id;
    const codeParam = typeof req.query.code === 'string' ? hashTrackingCode(req.query.code) : null;
    const hasValidCode = codeParam !== null && codeParam === file.complaint.trackingCodeHash;

    if (!isReviewer && !isAuthor && !hasValidCode) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const filePath = path.resolve(process.cwd(), env.UPLOAD_DIR, file.storedName);
    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';

    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `${disposition}; filename="${file.originalName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-transform');

    res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'File missing from storage' });
      }
    });
  } catch (err) {
    next(err);
  }
});

// Reviewer endpoints (HOD / ADMIN / FACULTY for faculty-addressed complaints)
router.get('/review', authenticate, authorize(...REVIEWER_ROLES), async (req, res, next) => {
  try {
    let whereClause: any = {};
    if (req.user!.role === 'FACULTY') {
      const myFaculty = await prisma.facultyProfile.findFirst({
        where: { OR: [{ userId: req.user!.id }, { email: req.user!.email }] },
      });
      whereClause = {
        targetRole: 'FACULTY',
        OR: [{ targetFacultyId: null }, ...(myFaculty ? [{ targetFacultyId: myFaculty.id }] : [])],
      };
    }

    const complaints = await prisma.complaint.findMany({
      where: whereClause,
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
      include: {
        author: { select: { id: true, name: true, email: true, usn: true } },
        targetFaculty: { select: { id: true, name: true } },
        attachments: true,
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    res.json({ complaints });
  } catch (err) {
    next(err);
  }
});

router.patch('/review/:id', authenticate, authorize(...REVIEWER_ROLES), async (req, res, next) => {
  try {
    const data = reviewUpdateSchema.parse(req.body);
    const id = p(req.params.id);
    if (req.user!.role === 'FACULTY') {
      const existing = await prisma.complaint.findUnique({ where: { id } });
      if (!existing || existing.targetRole !== 'FACULTY') {
        res.status(403).json({ error: 'You can only update complaints addressed to Faculty' });
        return;
      }
    }
    const updated = await prisma.complaint.update({
      where: { id },
      data: {
        status: data.status,
        internalNotes: data.internalNotes ?? undefined,
      },
    });
    res.json({ complaint: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/review/:id/messages', authenticate, authorize(...REVIEWER_ROLES), async (req, res, next) => {
  try {
    const { message } = z.object({ message: z.string().min(1).max(2000) }).parse(req.body);
    const id = p(req.params.id);
    if (req.user!.role === 'FACULTY') {
      const existing = await prisma.complaint.findUnique({ where: { id } });
      if (!existing || existing.targetRole !== 'FACULTY') {
        res.status(403).json({ error: 'You can only reply to complaints addressed to Faculty' });
        return;
      }
    }
    const msg = await prisma.complaintMessage.create({
      data: {
        complaintId: id,
        senderRole: req.user!.role === 'FACULTY' ? 'FACULTY' : 'OFFICER',
        message,
      },
    });
    res.status(201).json({ message: msg });
  } catch (err) {
    next(err);
  }
});

export default router;
