import { Router } from 'express';
import multer from 'multer';
import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../middleware/auth.js';
import { env } from '../../config/env.js';
import { io } from '../../server.js';
import {
  MAX_FILES_PER_MESSAGE,
  MAX_FILE_SIZE_BYTES,
  sanitizeFilename,
  validateFileMagicBytes,
} from './fileValidator.js';

const router = Router();
const p = (v: string | string[]) => (Array.isArray(v) ? v[0] : v);

const ANNOUNCEMENT_POST_ROLES = ['CR', 'FACULTY', 'TIMETABLE_COMMITTEE', 'HOD', 'ADMIN'];
const MODERATOR_ROLES = ['FACULTY', 'HOD', 'ADMIN'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_MESSAGE,
  },
});

const sendMessageSchema = z.object({
  content: z.string().max(4000).default(''),
  replyToId: z.string().uuid().optional().nullable(),
});

// List user's channels (auto-join section channels if needed)
router.get('/channels', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const sectionId = user.sectionId || 'sec-cse-5b-1';
    const sectionChannels = await prisma.chatChannel.findMany({
      where: {
        OR: [
          { sectionId },
          { type: 'SUBJECT_NOTES' },
          { members: { some: { userId: user.id } } },
        ],
      },
      include: {
        subject: true,
        members: { where: { userId: user.id } },
        _count: { select: { messages: true, files: true } },
      },
      orderBy: { name: 'asc' },
    });

    // Ensure membership for section/subject channels so download checks work seamlessly
    for (const ch of sectionChannels) {
      if (ch.type !== 'DM' && ch.members.length === 0) {
        await prisma.chatMember.create({
          data: { channelId: ch.id, userId: user.id },
        });
      }
    }

    const dmTargets = await prisma.user.findMany({
      where: {
        id: { not: user.id },
        role: { in: ['FACULTY', 'CR', 'STUDENT', 'HOD'] },
      },
      select: { id: true, name: true, role: true },
      take: 25,
    });

    res.json({ channels: sectionChannels, dmTargets });
  } catch (err) {
    next(err);
  }
});

// Start or get 1:1 DM channel
router.post('/dm', authenticate, async (req, res, next) => {
  try {
    const { targetUserId } = z.object({ targetUserId: z.string().uuid() }).parse(req.body);
    const target = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!target) {
      res.status(404).json({ error: 'Target user not found' });
      return;
    }

    const existing = await prisma.chatChannel.findFirst({
      where: {
        type: 'DM',
        AND: [
          { members: { some: { userId: req.user!.id } } },
          { members: { some: { userId: targetUserId } } },
        ],
      },
    });
    if (existing) {
      res.json({ channel: existing });
      return;
    }

    const channel = await prisma.chatChannel.create({
      data: {
        name: `DM: ${req.user!.name} & ${target.name}`,
        type: 'DM',
        members: {
          create: [{ userId: req.user!.id }, { userId: targetUserId }],
        },
      },
    });
    res.status(201).json({ channel });
  } catch (err) {
    next(err);
  }
});

// Get messages for a channel with pagination
router.get('/channels/:channelId/messages', authenticate, async (req, res, next) => {
  try {
    const channelId = p(req.params.channelId);
    const member = await prisma.chatMember.findUnique({
      where: { channelId_userId: { channelId, userId: req.user!.id } },
    });
    if (!member) {
      res.status(403).json({ error: 'Not a member of this channel' });
      return;
    }

    const messages = await prisma.chatMessage.findMany({
      where: { channelId, isDeleted: false },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        sender: { select: { id: true, name: true, role: true } },
        replyTo: {
          select: { id: true, content: true, sender: { select: { name: true } } },
        },
        attachments: true,
      },
    });

    // Update lastReadAt
    await prisma.chatMember.update({
      where: { id: member.id },
      data: { lastReadAt: new Date() },
    });

    res.json({ messages: messages.reverse() });
  } catch (err) {
    next(err);
  }
});

// Send message (with optional file attachments up to 5)
router.post(
  '/channels/:channelId/messages',
  authenticate,
  upload.array('files', MAX_FILES_PER_MESSAGE),
  async (req, res, next) => {
    try {
      const channelId = p(req.params.channelId);
      const channel = await prisma.chatChannel.findUnique({ where: { id: channelId } });
      if (!channel) {
        res.status(404).json({ error: 'Channel not found' });
        return;
      }

      const member = await prisma.chatMember.findUnique({
        where: { channelId_userId: { channelId, userId: req.user!.id } },
      });
      if (!member) {
        res.status(403).json({ error: 'Not a member of this channel' });
        return;
      }

      if (channel.type === 'SECTION_ANNOUNCEMENTS' && !ANNOUNCEMENT_POST_ROLES.includes(req.user!.role)) {
        res.status(403).json({ error: 'Only CR, Faculty, Committee, HOD or Admin can post announcements' });
        return;
      }

      const parsed = sendMessageSchema.parse(req.body);
      const uploadedFiles = (req.files as Express.Multer.File[]) || [];

      if (!parsed.content.trim() && uploadedFiles.length === 0) {
        res.status(400).json({ error: 'Message text or at least one file is required' });
        return;
      }

      // Validate all files with magic bytes before saving any
      const validatedFiles: { buffer: Buffer; originalName: string; mimeType: string; size: number }[] = [];
      for (const f of uploadedFiles) {
        const check = validateFileMagicBytes(f.buffer, f.originalname);
        if (!check.valid) {
          res.status(400).json({ error: check.error || 'Invalid file' });
          return;
        }
        validatedFiles.push({
          buffer: f.buffer,
          originalName: sanitizeFilename(f.originalname),
          mimeType: check.mimeType!,
          size: f.size,
        });
      }

      const uploadDir = path.resolve(process.cwd(), env.UPLOAD_DIR);
      await fs.mkdir(uploadDir, { recursive: true });

      const message = await prisma.chatMessage.create({
        data: {
          channelId,
          senderId: req.user!.id,
          content: parsed.content.trim(),
          replyToId: parsed.replyToId || null,
        },
      });

      for (const vf of validatedFiles) {
        const storedName = `${randomUUID()}${path.extname(vf.originalName).toLowerCase()}`;
        await fs.writeFile(path.join(uploadDir, storedName), vf.buffer);
        await prisma.sharedFile.create({
          data: {
            channelId,
            messageId: message.id,
            originalName: vf.originalName,
            storedName,
            mimeType: vf.mimeType,
            fileSize: vf.size,
            uploaderId: req.user!.id,
          },
        });
      }

      const fullMessage = await prisma.chatMessage.findUnique({
        where: { id: message.id },
        include: {
          sender: { select: { id: true, name: true, role: true } },
          replyTo: { select: { id: true, content: true, sender: { select: { name: true } } } },
          attachments: true,
        },
      });

      io.to(`channel:${channelId}`).emit('chat:message', fullMessage);
      res.status(201).json({ message: fullMessage });
    } catch (err) {
      next(err);
    }
  }
);

// Pin/unpin message
router.patch('/messages/:messageId/pin', authenticate, async (req, res, next) => {
  try {
    if (!ANNOUNCEMENT_POST_ROLES.includes(req.user!.role)) {
      res.status(403).json({ error: 'Only CR or Faculty can pin messages' });
      return;
    }
    const messageId = p(req.params.messageId);
    const msg = await prisma.chatMessage.findUnique({ where: { id: messageId } });
    if (!msg) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    const updated = await prisma.chatMessage.update({
      where: { id: messageId },
      data: { isPinned: !msg.isPinned },
    });
    res.json({ message: updated });
  } catch (err) {
    next(err);
  }
});

// Delete message (sender or moderator)
router.delete('/messages/:messageId', authenticate, async (req, res, next) => {
  try {
    const messageId = p(req.params.messageId);
    const msg = await prisma.chatMessage.findUnique({ where: { id: messageId } });
    if (!msg) {
      res.status(404).json({ error: 'Message not found' });
      return;
    }
    if (msg.senderId !== req.user!.id && !MODERATOR_ROLES.includes(req.user!.role)) {
      res.status(403).json({ error: 'Not authorized to delete this message' });
      return;
    }
    await prisma.chatMessage.update({
      where: { id: messageId },
      data: { isDeleted: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Report message
router.post('/messages/:messageId/report', authenticate, async (req, res, next) => {
  try {
    const messageId = p(req.params.messageId);
    await prisma.chatMessage.update({
      where: { id: messageId },
      data: { isReported: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// List shared files in a channel (Files tab)
router.get('/channels/:channelId/files', authenticate, async (req, res, next) => {
  try {
    const channelId = p(req.params.channelId);
    const member = await prisma.chatMember.findUnique({
      where: { channelId_userId: { channelId, userId: req.user!.id } },
    });
    if (!member) {
      res.status(403).json({ error: 'Not a member of this channel' });
      return;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const files = await prisma.sharedFile.findMany({
      where: {
        channelId,
        ...(q ? { originalName: { contains: q, mode: 'insensitive' } } : {}),
      },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    });

    res.json({ files });
  } catch (err) {
    next(err);
  }
});

// Pin/unpin file
router.patch('/files/:fileId/pin', authenticate, async (req, res, next) => {
  try {
    if (!ANNOUNCEMENT_POST_ROLES.includes(req.user!.role)) {
      res.status(403).json({ error: 'Only CR or Faculty can pin files' });
      return;
    }
    const fileId = p(req.params.fileId);
    const file = await prisma.sharedFile.findUnique({ where: { id: fileId } });
    if (!file) {
      res.status(404).json({ error: 'File not found' });
      return;
    }
    const updated = await prisma.sharedFile.update({
      where: { id: fileId },
      data: { isPinned: !file.isPinned },
    });
    res.json({ file: updated });
  } catch (err) {
    next(err);
  }
});

// Authenticated file download / preview (NEVER public static)
router.get('/files/:fileId', authenticate, async (req, res, next) => {
  try {
    const fileId = p(req.params.fileId);
    const file = await prisma.sharedFile.findUnique({ where: { id: fileId } });
    if (!file) {
      res.status(404).json({ error: 'File not found' });
      return;
    }

    const member = await prisma.chatMember.findUnique({
      where: { channelId_userId: { channelId: file.channelId, userId: req.user!.id } },
    });
    if (!member) {
      res.status(403).json({ error: 'Access denied: not a member of this channel' });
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

export default router;
