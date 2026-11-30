import { z } from 'zod';

export const slotBatchSchema = z.object({
  batchNumber: z.number().int().min(1).max(4),
  batchLabel: z.string().min(1).max(40),
  roomId: z.string().uuid().nullable().optional(),
  facultyIds: z.array(z.string().uuid()).default([]),
});

export const slotInputSchema = z.object({
  dayOfWeek: z.number().int().min(1).max(6),
  startPeriod: z.number().int().min(1).max(7),
  periodSpan: z.number().int().min(1).max(3).default(1),
  subjectId: z.string().uuid().nullable().optional(),
  activityName: z.string().max(100).nullable().optional(),
  facultyId: z.string().uuid().nullable().optional(),
  roomId: z.string().uuid().nullable().optional(),
  isBatchSplit: z.boolean().default(false),
  batches: z.array(slotBatchSchema).optional(),
});

export const saveSlotsSchema = z.object({
  effectiveDate: z.string().optional(),
  changeSummary: z.string().max(300).optional(),
  slots: z.array(slotInputSchema),
});

export const createDraftSchema = z.object({
  effectiveDate: z.string().optional(),
  copyFromVersionId: z.string().uuid().optional(),
});

export const subjectCrudSchema = z.object({
  code: z.string().min(2).max(30),
  name: z.string().min(2).max(120),
  shortName: z.string().min(1).max(30),
  type: z.enum(['THEORY', 'LAB', 'PROJECT', 'ACTIVITY']),
  periodsPerWeek: z.number().int().min(1).max(15).default(4),
});

export const facultyCrudSchema = z.object({
  name: z.string().min(2).max(100),
  designation: z.string().min(2).max(80).default('Assistant Professor'),
  email: z.string().email().nullable().optional(),
  maxWeeklyLoad: z.number().int().min(1).max(40).default(18),
});

export const roomCrudSchema = z.object({
  roomNumber: z.string().min(1).max(40),
  name: z.string().min(1).max(100),
  type: z.enum(['CLASSROOM', 'LAB', 'AUDITORIUM']).default('CLASSROOM'),
  capacity: z.number().int().min(1).max(500).default(70),
});

export const sectionCrudSchema = z.object({
  branch: z.string().min(2).max(20).default('CSE'),
  semester: z.number().int().min(1).max(8),
  division: z.string().min(1).max(10),
  subDivision: z.string().max(30).nullable().optional(),
  classRoom: z.string().min(1).max(50),
  classTeacher: z.string().min(2).max(100),
  termId: z.string().min(1),
});

export const periodConfigSchema = z.object({
  periods: z.array(
    z.object({
      id: z.number().int(),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      label: z.string().min(1).max(20),
    })
  ),
});
