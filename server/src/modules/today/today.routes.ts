import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../middleware/auth.js';

const router = Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { section: true },
    });
    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // ─── TIMETABLE COMMITTEE DASHBOARD DATA ────────────────────────────────────
    if (user.role === 'TIMETABLE_COMMITTEE') {
      const sections = await prisma.section.findMany({
        orderBy: [{ semester: 'asc' }, { division: 'asc' }, { subDivision: 'asc' }],
        include: {
          timetables: {
            orderBy: { versionNumber: 'desc' },
            take: 1,
            include: { _count: { select: { slots: true } } },
          },
        },
      });

      const sectionStatuses = sections.map((s) => {
        const latest = s.timetables[0] || null;
        return {
          sectionId: s.id,
          label: `${s.branch} ${s.semester}th '${s.division}' ${s.subDivision || ''}`.trim(),
          classRoom: s.classRoom,
          classTeacher: s.classTeacher,
          status: latest ? latest.status : 'MISSING',
          versionNumber: latest?.versionNumber ?? 0,
          slotCount: latest?._count?.slots ?? 0,
          updatedAt: latest?.updatedAt ?? null,
        };
      });

      const pendingSections = sectionStatuses.filter((s) => s.status !== 'PUBLISHED');
      res.json({
        roleView: 'TIMETABLE_COMMITTEE',
        sectionStatuses,
        pendingCount: pendingSections.length,
        publishedCount: sectionStatuses.length - pendingSections.length,
      });
      return;
    }

    // ─── HOD DASHBOARD DATA ────────────────────────────────────────────────────
    if (user.role === 'HOD') {
      const [complaints, suggestions] = await Promise.all([
        prisma.complaint.findMany({
          orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
          take: 20,
          include: {
            author: { select: { name: true, usn: true, email: true } },
            attachments: true,
          },
        }),
        prisma.suggestion.findMany({
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: {
            author: { select: { name: true } },
            _count: { select: { upvotes: true } },
          },
        }),
      ]);

      res.json({
        roleView: 'HOD',
        complaints,
        suggestions: suggestions.map((s) => ({
          ...s,
          authorName: s.isAnonymous ? 'Anonymous' : s.author?.name || 'Student',
          upvoteCount: s._count.upvotes,
        })),
      });
      return;
    }

    // ─── STUDENT / FACULTY / ADMIN TODAY VIEW ──────────────────────────────────
    const jsDay = new Date().getDay();
    const isSunday = jsDay === 0;
    const dayOfWeek = isSunday ? 1 : jsDay;

    const periods = await prisma.periodDefinition.findMany({ orderBy: { sortOrder: 'asc' } });

    let todaySlots: any[] = [];

    if (user.role === 'FACULTY') {
      const facultyProfile = await prisma.facultyProfile.findFirst({
        where: { OR: [{ userId: user.id }, { email: user.email }] },
      });
      if (facultyProfile) {
        const published = await prisma.timetableVersion.findMany({
          where: { status: 'PUBLISHED' },
          orderBy: { versionNumber: 'desc' },
          distinct: ['sectionId'],
          include: {
            section: true,
            slots: {
              where: { dayOfWeek },
              include: {
                subject: true,
                room: true,
                batches: { include: { room: true, faculty: true } },
              },
            },
          },
        });
        for (const v of published) {
          for (const s of v.slots) {
            const teachesTheory = s.facultyId === facultyProfile.id;
            const matchingBatch = s.batches.find((b) =>
              b.faculty.some((f) => f.facultyId === facultyProfile.id)
            );
            if (teachesTheory || matchingBatch) {
              todaySlots.push({
                id: s.id,
                startPeriod: s.startPeriod,
                periodSpan: s.periodSpan,
                subject: s.subject,
                activityName: s.activityName,
                sectionLabel: `${v.section.branch} ${v.section.semester}th '${v.section.division}' ${v.section.subDivision || ''}`.trim(),
                roomNumber: matchingBatch?.room?.roomNumber || s.room?.roomNumber || v.section.classRoom,
                batchLabel: matchingBatch?.batchLabel || null,
              });
            }
          }
        }
      }
    } else {
      const targetSectionId = user.sectionId || 'sec-cse-5b-1';
      const latestPublished = await prisma.timetableVersion.findFirst({
        where: { sectionId: targetSectionId, status: 'PUBLISHED' },
        orderBy: { versionNumber: 'desc' },
        include: {
          slots: {
            where: { dayOfWeek },
            include: {
              subject: true,
              faculty: true,
              room: true,
              batches: {
                orderBy: { batchNumber: 'asc' },
                include: { room: true, faculty: { include: { faculty: true } } },
              },
            },
          },
        },
      });
      todaySlots = (latestPublished?.slots || []).map((s) => ({
        id: s.id,
        startPeriod: s.startPeriod,
        periodSpan: s.periodSpan,
        subject: s.subject,
        activityName: s.activityName,
        facultyName: s.faculty?.name || null,
        roomNumber: s.room?.roomNumber || user.section?.classRoom || 'Lab-CR-203',
        isBatchSplit: s.isBatchSplit,
        batches: s.batches,
      }));
    }

    todaySlots.sort((a, b) => a.startPeriod - b.startPeriod);

    const [notifications, unreadNotifications, announcements] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.notification.count({
        where: { userId: user.id, isRead: false },
      }),
      prisma.chatMessage.findMany({
        where: {
          isDeleted: false,
          channel: { type: 'SECTION_ANNOUNCEMENTS' },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
          sender: { select: { name: true, role: true } },
          channel: { select: { name: true } },
        },
      }),
    ]);

    const memberships = await prisma.chatMember.findMany({
      where: { userId: user.id },
      select: { channelId: true, lastReadAt: true },
    });
    let unreadChats = 0;
    for (const m of memberships) {
      unreadChats += await prisma.chatMessage.count({
        where: {
          channelId: m.channelId,
          isDeleted: false,
          senderId: { not: user.id },
          createdAt: { gt: m.lastReadAt },
        },
      });
    }

    res.json({
      roleView: user.role,
      dayOfWeek,
      isSundayPreview: isSunday,
      periods,
      todaySlots,
      notifications,
      unreadNotifications,
      announcements,
      unreadChats,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', authenticate, async (req, res, next) => {
  try {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    await prisma.notification.updateMany({
      where: { id, userId: req.user!.id },
      data: { isRead: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/notifications/read-all', authenticate, async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
      data: { isRead: true },
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
