import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { authenticate } from '../../middleware/auth.js';
import { authorize } from '../../middleware/rbac.js';
import {
  createDraftSchema,
  facultyCrudSchema,
  periodConfigSchema,
  roomCrudSchema,
  saveSlotsSchema,
  sectionCrudSchema,
  subjectCrudSchema,
} from './timetable.schema.js';
import { detectConflicts, SlotInput } from './conflictEngine.js';
import { generateTimetablePdfBuffer } from './pdfExporter.js';
import { io } from '../../server.js';

const router = Router();
const COMMITTEE_ROLES = ['TIMETABLE_COMMITTEE', 'HOD', 'ADMIN'];
const p = (v: string | string[]) => (Array.isArray(v) ? v[0] : v);

function formatSectionLabel(s: { semester: number; division: string; subDivision?: string | null }): string {
  return `${s.semester}th '${s.division}'${s.subDivision ? ' ' + s.subDivision : ''}`;
}

async function computeSectionConflicts(targetVersionId: string) {
  const targetVersion = await prisma.timetableVersion.findUnique({
    where: { id: targetVersionId },
    include: {
      section: true,
      slots: {
        include: {
          subject: true,
          faculty: true,
          room: true,
          batches: {
            include: {
              room: true,
              faculty: { include: { faculty: true } },
            },
          },
        },
      },
    },
  });
  if (!targetVersion) return [];

  // Load all OTHER sections' latest published versions
  const otherPublished = await prisma.timetableVersion.findMany({
    where: {
      sectionId: { not: targetVersion.sectionId },
      status: 'PUBLISHED',
    },
    orderBy: { versionNumber: 'desc' },
    distinct: ['sectionId'],
    include: {
      section: true,
      slots: {
        include: {
          subject: true,
          faculty: true,
          room: true,
          batches: {
            include: {
              room: true,
              faculty: { include: { faculty: true } },
            },
          },
        },
      },
    },
  });

  const allFaculty = await prisma.facultyProfile.findMany();
  const facultyLimits = allFaculty.map((f) => ({
    facultyId: f.id,
    facultyName: f.name,
    maxWeeklyLoad: f.maxWeeklyLoad,
  }));

  const mapVersionSlots = (v: typeof targetVersion): SlotInput[] =>
    v.slots.map((s) => ({
      id: s.id,
      sectionId: v.sectionId,
      sectionLabel: formatSectionLabel(v.section),
      dayOfWeek: s.dayOfWeek,
      startPeriod: s.startPeriod,
      periodSpan: s.periodSpan,
      subjectId: s.subjectId,
      subjectShortName: s.subject?.shortName,
      activityName: s.activityName,
      facultyId: s.facultyId,
      facultyName: s.faculty?.name,
      roomId: s.roomId,
      roomNumber: s.room?.roomNumber,
      isBatchSplit: s.isBatchSplit,
      batches: s.batches.map((b) => ({
        batchNumber: b.batchNumber,
        batchLabel: b.batchLabel,
        roomId: b.roomId,
        roomNumber: b.room?.roomNumber,
        faculty: b.faculty.map((bf) => ({
          facultyId: bf.facultyId,
          facultyName: bf.faculty.name,
        })),
      })),
    }));

  const combinedSlots: SlotInput[] = [
    ...mapVersionSlots(targetVersion),
    ...otherPublished.flatMap(mapVersionSlots),
  ];

  return detectConflicts(combinedSlots, facultyLimits, targetVersion.sectionId);
}

// ─── Master Data ─────────────────────────────────────────────────────────────

router.get('/master', authenticate, async (_req, res, next) => {
  try {
    const [terms, sections, subjects, faculty, rooms, periods] = await Promise.all([
      prisma.academicTerm.findMany({ orderBy: { startDate: 'desc' } }),
      prisma.section.findMany({
        orderBy: [{ semester: 'asc' }, { division: 'asc' }, { subDivision: 'asc' }],
        include: { term: true },
      }),
      prisma.subject.findMany({ orderBy: { code: 'asc' } }),
      prisma.facultyProfile.findMany({ orderBy: { name: 'asc' } }),
      prisma.room.findMany({ orderBy: { roomNumber: 'asc' } }),
      prisma.periodDefinition.findMany({ orderBy: { sortOrder: 'asc' } }),
    ]);
    res.json({ terms, sections, subjects, faculty, rooms, periods });
  } catch (err) {
    next(err);
  }
});

router.post('/subjects', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    const data = subjectCrudSchema.parse(req.body);
    const subject = await prisma.subject.create({ data });
    res.status(201).json({ subject });
  } catch (err) {
    next(err);
  }
});

router.delete('/subjects/:id', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    await prisma.subject.delete({ where: { id: p(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/faculty', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    const data = facultyCrudSchema.parse(req.body);
    const faculty = await prisma.facultyProfile.create({ data });
    res.status(201).json({ faculty });
  } catch (err) {
    next(err);
  }
});

router.delete('/faculty/:id', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    await prisma.facultyProfile.delete({ where: { id: p(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/rooms', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    const data = roomCrudSchema.parse(req.body);
    const room = await prisma.room.create({ data });
    res.status(201).json({ room });
  } catch (err) {
    next(err);
  }
});

router.delete('/rooms/:id', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    await prisma.room.delete({ where: { id: p(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/sections', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    const data = sectionCrudSchema.parse(req.body);
    const section = await prisma.section.create({ data });
    res.status(201).json({ section });
  } catch (err) {
    next(err);
  }
});

router.put('/periods', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    const { periods } = periodConfigSchema.parse(req.body);
    await prisma.$transaction(
      periods.map((p) =>
        prisma.periodDefinition.update({
          where: { id: p.id },
          data: { startTime: p.startTime, endTime: p.endTime, label: p.label },
        })
      )
    );
    const updated = await prisma.periodDefinition.findMany({ orderBy: { sortOrder: 'asc' } });
    res.json({ periods: updated });
  } catch (err) {
    next(err);
  }
});

// ─── Section Timetable Versions ──────────────────────────────────────────────

router.get('/section/:sectionId', authenticate, async (req, res, next) => {
  try {
    const versions = await prisma.timetableVersion.findMany({
      where: { sectionId: p(req.params.sectionId) },
      orderBy: { versionNumber: 'desc' },
      include: {
        editor: { select: { id: true, name: true, role: true } },
        changeLogs: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: { changedBy: { select: { name: true } } },
        },
        slots: {
          include: {
            subject: true,
            faculty: true,
            room: true,
            batches: {
              orderBy: { batchNumber: 'asc' },
              include: {
                room: true,
                faculty: { include: { faculty: true } },
              },
            },
          },
        },
      },
    });

    const activeVersion = versions[0] || null;
    const isCommittee = ['TIMETABLE_COMMITTEE', 'ADMIN'].includes(req.user!.role);
    const conflicts = activeVersion && isCommittee ? await computeSectionConflicts(activeVersion.id) : [];

    res.json({ versions, activeVersion, conflicts });
  } catch (err) {
    next(err);
  }
});

router.post('/section/:sectionId/draft', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    const data = createDraftSchema.parse(req.body);
    const latest = await prisma.timetableVersion.findFirst({
      where: { sectionId: p(req.params.sectionId) },
      orderBy: { versionNumber: 'desc' },
    });

    const sourceId = data.copyFromVersionId || latest?.id;
    const sourceSlots = sourceId
      ? await prisma.timetableSlot.findMany({
          where: { timetableVersionId: sourceId },
          include: { batches: { include: { faculty: true } } },
        })
      : [];

    const newVersion = await prisma.timetableVersion.create({
      data: {
        sectionId: p(req.params.sectionId),
        versionNumber: (latest?.versionNumber ?? 0) + 1,
        status: 'DRAFT',
        effectiveDate: data.effectiveDate ? new Date(data.effectiveDate) : new Date(),
        editorId: req.user!.id,
      },
    });

    for (const s of sourceSlots) {
      await prisma.timetableSlot.create({
        data: {
          timetableVersionId: newVersion.id,
          dayOfWeek: s.dayOfWeek,
          startPeriod: s.startPeriod,
          periodSpan: s.periodSpan,
          subjectId: s.subjectId,
          activityName: s.activityName,
          facultyId: s.facultyId,
          roomId: s.roomId,
          isBatchSplit: s.isBatchSplit,
          batches: s.isBatchSplit
            ? {
                create: s.batches.map((b) => ({
                  batchNumber: b.batchNumber,
                  batchLabel: b.batchLabel,
                  roomId: b.roomId,
                  faculty: {
                    create: b.faculty.map((f) => ({ facultyId: f.facultyId })),
                  },
                })),
              }
            : undefined,
        },
      });
    }

    await prisma.timetableChangeLog.create({
      data: {
        timetableVersionId: newVersion.id,
        changedById: req.user!.id,
        changeSummary: data.copyFromVersionId
          ? `Created draft v${newVersion.versionNumber} copied from another version`
          : `Created draft v${newVersion.versionNumber}`,
        diffJson: { action: 'CREATE_DRAFT', copiedFrom: sourceId || null },
      },
    });

    res.status(201).json({ version: newVersion });
  } catch (err) {
    next(err);
  }
});

router.put('/version/:versionId/slots', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    const data = saveSlotsSchema.parse(req.body);
    const version = await prisma.timetableVersion.findUnique({ where: { id: p(req.params.versionId) } });
    if (!version) {
      res.status(404).json({ error: 'Timetable version not found' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.timetableSlot.deleteMany({ where: { timetableVersionId: version.id } });

      for (const s of data.slots) {
        await tx.timetableSlot.create({
          data: {
            timetableVersionId: version.id,
            dayOfWeek: s.dayOfWeek,
            startPeriod: s.startPeriod,
            periodSpan: s.periodSpan,
            subjectId: s.subjectId || null,
            activityName: s.activityName || null,
            facultyId: s.facultyId || null,
            roomId: s.roomId || null,
            isBatchSplit: s.isBatchSplit,
            batches:
              s.isBatchSplit && s.batches
                ? {
                    create: s.batches.map((b) => ({
                      batchNumber: b.batchNumber,
                      batchLabel: b.batchLabel,
                      roomId: b.roomId || null,
                      faculty: {
                        create: b.facultyIds.map((fId) => ({ facultyId: fId })),
                      },
                    })),
                  }
                : undefined,
          },
        });
      }

      if (data.effectiveDate) {
        await tx.timetableVersion.update({
          where: { id: version.id },
          data: { effectiveDate: new Date(data.effectiveDate), editorId: req.user!.id },
        });
      }

      await tx.timetableChangeLog.create({
        data: {
          timetableVersionId: version.id,
          changedById: req.user!.id,
          changeSummary: data.changeSummary || `Updated ${data.slots.length} timetable slots`,
          diffJson: { slotCount: data.slots.length },
        },
      });
    });

    const conflicts = await computeSectionConflicts(version.id);
    res.json({ ok: true, conflicts });
  } catch (err) {
    next(err);
  }
});

router.post('/version/:versionId/publish', authenticate, authorize(...COMMITTEE_ROLES), async (req, res, next) => {
  try {
    const version = await prisma.timetableVersion.findUnique({
      where: { id: p(req.params.versionId) },
      include: { section: true },
    });
    if (!version) {
      res.status(404).json({ error: 'Timetable version not found' });
      return;
    }

    const conflicts = await computeSectionConflicts(version.id);
    const blocking = conflicts.filter((c) => c.severity === 'ERROR');
    if (blocking.length > 0) {
      res.status(409).json({
        error: 'Cannot publish timetable while conflicts exist',
        conflicts: blocking,
      });
      return;
    }

    await prisma.timetableVersion.update({
      where: { id: version.id },
      data: { status: 'PUBLISHED', editorId: req.user!.id },
    });

    await prisma.timetableChangeLog.create({
      data: {
        timetableVersionId: version.id,
        changedById: req.user!.id,
        changeSummary: `Published timetable v${version.versionNumber} (w.e.f. ${version.effectiveDate.toISOString().slice(0, 10)})`,
        diffJson: { action: 'PUBLISH' },
      },
    });

    // Notify affected students in this section
    const students = await prisma.user.findMany({
      where: { sectionId: version.sectionId },
      select: { id: true },
    });

    const sectionLabel = formatSectionLabel(version.section);
    if (students.length > 0) {
      await prisma.notification.createMany({
        data: students.map((st) => ({
          userId: st.id,
          title: `Timetable Updated — ${sectionLabel}`,
          message: `Version ${version.versionNumber} has been published (w.e.f. ${version.effectiveDate.toISOString().slice(0, 10)}).`,
          type: 'TIMETABLE_CHANGE',
          link: '/timetable',
        })),
      });
    }

    io.to(`section:${version.sectionId}`).emit('timetable:published', {
      sectionId: version.sectionId,
      sectionLabel,
      versionNumber: version.versionNumber,
      message: `Timetable updated for ${sectionLabel}`,
    });

    res.json({ ok: true, status: 'PUBLISHED' });
  } catch (err) {
    next(err);
  }
});

router.get('/version/:versionId/pdf', authenticate, async (req, res, next) => {
  try {
    const version = await prisma.timetableVersion.findUnique({
      where: { id: p(req.params.versionId) },
      include: {
        section: { include: { term: true } },
        slots: {
          include: {
            subject: true,
            faculty: true,
            batches: {
              orderBy: { batchNumber: 'asc' },
              include: { faculty: { include: { faculty: true } } },
            },
          },
        },
      },
    });
    if (!version) {
      res.status(404).json({ error: 'Timetable version not found' });
      return;
    }

    const periods = await prisma.periodDefinition.findMany({ orderBy: { sortOrder: 'asc' } });
    const buffer = await generateTimetablePdfBuffer({
      termName: version.section.term.name,
      semester: version.section.semester,
      division: version.section.division,
      subDivision: version.section.subDivision,
      effectiveDate: version.effectiveDate,
      classRoom: version.section.classRoom,
      classTeacher: version.section.classTeacher,
      periods,
      slots: version.slots,
    });

    const filename = `Timetable_${version.section.semester}${version.section.division}_v${version.versionNumber}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

// ─── Derived Faculty & Room Occupancy Views ──────────────────────────────────

router.get('/faculty/:facultyId', authenticate, async (req, res, next) => {
  try {
    const publishedVersions = await prisma.timetableVersion.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { versionNumber: 'desc' },
      distinct: ['sectionId'],
      include: {
        section: true,
        slots: {
          include: {
            subject: true,
            room: true,
            batches: {
              include: { room: true, faculty: true },
            },
          },
        },
      },
    });

    const facultySlots: any[] = [];
    for (const v of publishedVersions) {
      for (const s of v.slots) {
        const teachesTheory = s.facultyId === p(req.params.facultyId);
        const matchingBatch = s.batches.find((b) =>
          b.faculty.some((f) => f.facultyId === p(req.params.facultyId))
        );
        if (teachesTheory || matchingBatch) {
          facultySlots.push({
            id: s.id,
            dayOfWeek: s.dayOfWeek,
            startPeriod: s.startPeriod,
            periodSpan: s.periodSpan,
            sectionLabel: formatSectionLabel(v.section),
            subject: s.subject,
            activityName: s.activityName,
            roomNumber: matchingBatch?.room?.roomNumber || s.room?.roomNumber || v.section.classRoom,
            batchLabel: matchingBatch?.batchLabel || null,
          });
        }
      }
    }

    res.json({ slots: facultySlots });
  } catch (err) {
    next(err);
  }
});

router.get('/rooms/occupancy', authenticate, async (_req, res, next) => {
  try {
    const [rooms, publishedVersions] = await Promise.all([
      prisma.room.findMany({ orderBy: { roomNumber: 'asc' } }),
      prisma.timetableVersion.findMany({
        where: { status: 'PUBLISHED' },
        orderBy: { versionNumber: 'desc' },
        distinct: ['sectionId'],
        include: {
          section: true,
          slots: {
            include: {
              subject: true,
              faculty: true,
              batches: { include: { room: true } },
            },
          },
        },
      }),
    ]);

    const occupancy: Record<string, any[]> = {};
    for (const r of rooms) occupancy[r.id] = [];

    for (const v of publishedVersions) {
      for (const s of v.slots) {
        if (!s.isBatchSplit && s.roomId && occupancy[s.roomId]) {
          occupancy[s.roomId].push({
            dayOfWeek: s.dayOfWeek,
            startPeriod: s.startPeriod,
            periodSpan: s.periodSpan,
            sectionLabel: formatSectionLabel(v.section),
            subjectShortName: s.subject?.shortName || s.activityName,
            facultyName: s.faculty?.name || null,
          });
        }
        if (s.isBatchSplit) {
          for (const b of s.batches) {
            if (b.roomId && occupancy[b.roomId]) {
              occupancy[b.roomId].push({
                dayOfWeek: s.dayOfWeek,
                startPeriod: s.startPeriod,
                periodSpan: s.periodSpan,
                sectionLabel: `${formatSectionLabel(v.section)} (${b.batchLabel})`,
                subjectShortName: s.subject?.shortName || s.activityName,
                facultyName: null,
              });
            }
          }
        }
      }
    }

    res.json({ rooms, occupancy });
  } catch (err) {
    next(err);
  }
});

export default router;
