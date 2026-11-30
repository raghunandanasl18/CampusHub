import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';

const router = Router();
const p = (v: string | string[]) => (Array.isArray(v) ? v[0] : v);
const STAFF_ROLES = ['FACULTY', 'TIMETABLE_COMMITTEE', 'HOD', 'ADMIN'];

const createSuggestionSchema = z.object({
  category: z.string().min(2).max(50),
  title: z.string().min(3).max(150),
  description: z.string().min(5).max(3000),
  isAnonymous: z.boolean().default(false),
});

const updateStatusSchema = z.object({
  status: z.enum(['NEW', 'UNDER_REVIEW', 'ACCEPTED', 'DONE', 'DECLINED']),
  staffReply: z.string().max(2000).optional(),
});

router.get('/', authenticate, async (req, res, next) => {
  try {
    const sort = req.query.sort === 'top' ? 'top' : 'recent';
    const suggestions = await prisma.suggestion.findMany({
      include: {
        author: { select: { id: true, name: true, role: true } },
        upvotes: { select: { userId: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = suggestions.map((s) => ({
      id: s.id,
      category: s.category,
      title: s.title,
      description: s.description,
      isAnonymous: s.isAnonymous,
      authorName: s.isAnonymous ? 'Anonymous' : s.author?.name || 'Student',
      status: s.status,
      staffReply: s.staffReply,
      repliedAt: s.repliedAt,
      upvoteCount: s.upvotes.length,
      hasUpvoted: s.upvotes.some((u) => u.userId === req.user!.id),
      createdAt: s.createdAt,
    }));

    if (sort === 'top') {
      formatted.sort((a, b) => b.upvoteCount - a.upvoteCount);
    }

    res.json({ suggestions: formatted });
  } catch (err) {
    next(err);
  }
});

router.post('/', authenticate, async (req, res, next) => {
  try {
    const data = createSuggestionSchema.parse(req.body);
    const suggestion = await prisma.suggestion.create({
      data: {
        category: data.category,
        title: data.title,
        description: data.description,
        isAnonymous: data.isAnonymous,
        authorId: data.isAnonymous ? null : req.user!.id,
      },
    });
    res.status(201).json({ suggestion });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/upvote', authenticate, async (req, res, next) => {
  try {
    const suggestionId = p(req.params.id);
    const existing = await prisma.suggestionUpvote.findUnique({
      where: { suggestionId_userId: { suggestionId, userId: req.user!.id } },
    });

    if (existing) {
      await prisma.suggestionUpvote.delete({ where: { id: existing.id } });
      res.json({ upvoted: false });
    } else {
      await prisma.suggestionUpvote.create({
        data: { suggestionId, userId: req.user!.id },
      });
      res.json({ upvoted: true });
    }
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', authenticate, authorize(...STAFF_ROLES), async (req, res, next) => {
  try {
    const id = p(req.params.id);
    const data = updateStatusSchema.parse(req.body);
    const updated = await prisma.suggestion.update({
      where: { id },
      data: {
        status: data.status,
        staffReply: data.staffReply ?? undefined,
        repliedAt: data.staffReply ? new Date() : undefined,
      },
    });
    res.json({ suggestion: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
