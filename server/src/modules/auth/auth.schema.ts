import { z } from 'zod';

export const loginSchema = z
  .object({
    email: z.string().email().optional(),
    usn: z.string().min(1).optional(),
    password: z.string().min(6),
  })
  .refine((data) => data.email || data.usn, {
    message: 'Either email or USN is required',
  });

export const registerSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(100),
  password: z.string().min(6).max(100),
  usn: z.string().optional(),
  role: z.enum(['STUDENT', 'CR', 'FACULTY', 'TIMETABLE_COMMITTEE', 'HOD', 'ADMIN']).optional(),
  sectionId: z.string().uuid().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
