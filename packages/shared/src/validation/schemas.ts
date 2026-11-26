import { z } from 'zod';
import { INTERNSHIP_STATUSES } from '../types/track.js';

const optionalTrimmedString = (max: number) =>
  z.union([z.string().trim().max(max), z.literal(''), z.null(), z.undefined()]).transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

const optionalDateString = z
  .union([z.string().trim(), z.literal(''), z.null(), z.undefined()])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  })
  .refine(
    (val) => {
      if (val === undefined || val === null) return true;
      return !Number.isNaN(Date.parse(val));
    },
    { message: 'Invalid date format' },
  );

const optionalUuid = z
  .union([z.string().uuid('Invalid ID format'), z.literal(''), z.null(), z.undefined()])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

const optionalGraduationYear = z
  .union([
    z.number().int().min(1990).max(2100),
    z
      .string()
      .regex(/^\d{4}$/, 'Graduation year must be a 4-digit year')
      .transform(Number),
    z.literal(''),
    z.null(),
    z.undefined(),
  ])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

const optionalDurationWeeks = z
  .union([
    z.number().int().min(1, 'Duration must be at least 1 week').max(52, 'Maximum 52 weeks'),
    z
      .string()
      .regex(/^\d+$/, 'Duration must be a whole number of weeks')
      .transform(Number)
      .refine((n) => n >= 1 && n <= 52, 'Duration must be between 1 and 52 weeks'),
    z.literal(''),
    z.null(),
    z.undefined(),
  ])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

function hasValidDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
): boolean {
  if (!start || !end) return true;
  return Date.parse(end) >= Date.parse(start);
}

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const createStudentSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120, 'Full name must be at most 120 characters'),
    email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password must be at most 128 characters'),
    isActive: z.boolean().optional().default(true),
    phone: optionalTrimmedString(30),
    collegeName: optionalTrimmedString(150),
    department: optionalTrimmedString(120),
    graduationYear: optionalGraduationYear,
    internshipStartDate: optionalDateString,
    internshipEndDate: optionalDateString,
    internshipStatus: z.enum(INTERNSHIP_STATUSES).optional(),
    trackId: optionalUuid,
    batchId: optionalUuid,
  })
  .refine((data) => hasValidDateRange(data.internshipStartDate, data.internshipEndDate), {
    message: 'Internship end date must be on or after the start date',
    path: ['internshipEndDate'],
  });

export type CreateStudentInput = z.infer<typeof createStudentSchema>;

export const updateStudentSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120, 'Full name must be at most 120 characters')
      .optional(),
    email: z.string().trim().email('Please enter a valid email address').toLowerCase().optional(),
    password: z
      .union([
        z.string().min(8, 'Password must be at least 8 characters').max(128),
        z.literal(''),
        z.undefined(),
      ])
      .transform((val) => (val === '' ? undefined : val)),
    phone: optionalTrimmedString(30),
    collegeName: optionalTrimmedString(150),
    department: optionalTrimmedString(120),
    graduationYear: optionalGraduationYear,
    internshipStartDate: optionalDateString,
    internshipEndDate: optionalDateString,
    internshipStatus: z.enum(INTERNSHIP_STATUSES).optional(),
    trackId: optionalUuid,
    batchId: optionalUuid,
  })
  .refine((data) => hasValidDateRange(data.internshipStartDate, data.internshipEndDate), {
    message: 'Internship end date must be on or after the start date',
    path: ['internshipEndDate'],
  });

export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

export const updateStudentStatusSchema = z.object({
  isActive: z.boolean(),
});

export type UpdateStudentStatusInput = z.infer<typeof updateStudentStatusSchema>;

export const createTrackSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Track name must be at least 2 characters')
    .max(120, 'Track name must be at most 120 characters'),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(1000, 'Description must be at most 1000 characters'),
  recommendedDurationWeeks: optionalDurationWeeks,
  isActive: z.boolean().optional().default(true),
});

export type CreateTrackInput = z.infer<typeof createTrackSchema>;

export const updateTrackSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Track name must be at least 2 characters')
    .max(120, 'Track name must be at most 120 characters')
    .optional(),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(1000, 'Description must be at most 1000 characters')
    .optional(),
  recommendedDurationWeeks: optionalDurationWeeks,
  isActive: z.boolean().optional(),
});

export type UpdateTrackInput = z.infer<typeof updateTrackSchema>;

export const updateTrackStatusSchema = z.object({
  isActive: z.boolean(),
});

export type UpdateTrackStatusInput = z.infer<typeof updateTrackStatusSchema>;

export const createAssignmentSchema = z.object({
  studentId: z.string().uuid('Valid student ID is required'),
  trackId: z.string().uuid('Valid track ID is required'),
  batchId: optionalUuid,
  notes: optionalTrimmedString(500),
});

export type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;

export const updateAssignmentSchema = z.object({
  trackId: z.string().uuid('Valid track ID is required').optional(),
  batchId: optionalUuid,
  notes: optionalTrimmedString(500),
});

export type UpdateAssignmentInput = z.infer<typeof updateAssignmentSchema>;

export const createBatchSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, 'Batch code must be at least 2 characters')
      .max(50, 'Batch code must be at most 50 characters'),
    name: z
      .string()
      .trim()
      .min(2, 'Batch name must be at least 2 characters')
      .max(120, 'Batch name must be at most 120 characters'),
    trackId: z.string().uuid('Valid track ID is required'),
    startDate: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(Date.parse(val)), 'Valid start date is required'),
    endDate: z
      .string()
      .trim()
      .refine((val) => !Number.isNaN(Date.parse(val)), 'Valid end date is required'),
    status: z.enum(INTERNSHIP_STATUSES).optional(),
  })
  .refine((data) => hasValidDateRange(data.startDate, data.endDate), {
    message: 'Batch end date must be on or after the start date',
    path: ['endDate'],
  });

export type CreateBatchInput = z.infer<typeof createBatchSchema>;

export const updateBatchSchema = z
  .object({
    code: z.string().trim().min(2).max(50).optional(),
    name: z.string().trim().min(2).max(120).optional(),
    trackId: z.string().uuid('Valid track ID is required').optional(),
    startDate: optionalDateString,
    endDate: optionalDateString,
    status: z.enum(INTERNSHIP_STATUSES).optional(),
  })
  .refine((data) => hasValidDateRange(data.startDate, data.endDate), {
    message: 'Batch end date must be on or after the start date',
    path: ['endDate'],
  });

export type UpdateBatchInput = z.infer<typeof updateBatchSchema>;
