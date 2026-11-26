import { z } from 'zod';
import { REVIEW_STATUSES, SUBMISSION_TYPES } from '../types/assignment.js';

const optionalUuid = z
  .union([z.string().uuid('Invalid ID'), z.literal(''), z.null(), z.undefined()])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

const optionalDateTime = z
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
    { message: 'Invalid due date format' },
  );

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const assignmentAttachmentInputSchema = z.object({
  fileName: z.string().trim().min(1, 'Attachment name is required').max(255),
  fileUrl: z
    .string()
    .trim()
    .max(1000)
    .refine(isValidHttpUrl, 'Attachment URL must be a valid http(s) URL'),
  fileType: z.string().trim().max(100).optional().default('link'),
  fileSize: z.coerce.number().int().min(0).optional().default(0),
});

export const createAssignmentTaskSchema = z
  .object({
    courseId: z.string().uuid('Valid course is required'),
    moduleId: optionalUuid,
    lessonId: optionalUuid,
    title: z
      .string()
      .trim()
      .min(3, 'Assignment title must be at least 3 characters')
      .max(180, 'Assignment title must be at most 180 characters'),
    description: z.string().trim().min(5, 'Description must be at least 5 characters').max(2000),
    instructions: z.string().trim().max(20000).optional().default(''),
    submissionType: z.enum(SUBMISSION_TYPES).default('TEXT'),
    totalMarks: z.coerce.number().positive('Total marks must be greater than 0').max(10000),
    passingMarks: z.coerce.number().min(0, 'Passing marks cannot be negative').max(10000),
    dueDate: optionalDateTime,
    allowLateSubmission: z.boolean().optional().default(false),
    allowResubmission: z.boolean().optional().default(true),
    maxSubmissions: z.coerce.number().int().min(1).max(20).optional().default(3),
    attachments: z.array(assignmentAttachmentInputSchema).max(20).optional().default([]),
  })
  .refine((data) => data.passingMarks <= data.totalMarks, {
    message: 'Passing marks cannot exceed total marks',
    path: ['passingMarks'],
  });

export type CreateAssignmentTaskInput = z.infer<typeof createAssignmentTaskSchema>;

export const updateAssignmentTaskSchema = z
  .object({
    courseId: z.string().uuid('Valid course is required').optional(),
    moduleId: optionalUuid,
    lessonId: optionalUuid,
    title: z.string().trim().min(3).max(180).optional(),
    description: z.string().trim().min(5).max(2000).optional(),
    instructions: z.string().trim().max(20000).optional(),
    submissionType: z.enum(SUBMISSION_TYPES).optional(),
    totalMarks: z.coerce
      .number()
      .positive('Total marks must be greater than 0')
      .max(10000)
      .optional(),
    passingMarks: z.coerce
      .number()
      .min(0, 'Passing marks cannot be negative')
      .max(10000)
      .optional(),
    dueDate: optionalDateTime,
    allowLateSubmission: z.boolean().optional(),
    allowResubmission: z.boolean().optional(),
    maxSubmissions: z.coerce.number().int().min(1).max(20).optional(),
    attachments: z.array(assignmentAttachmentInputSchema).max(20).optional(),
  })
  .refine(
    (data) => {
      if (data.totalMarks !== undefined && data.passingMarks !== undefined) {
        return data.passingMarks <= data.totalMarks;
      }
      return true;
    },
    {
      message: 'Passing marks cannot exceed total marks',
      path: ['passingMarks'],
    },
  );

export type UpdateAssignmentTaskInput = z.infer<typeof updateAssignmentTaskSchema>;

export const createSubmissionSchema = z.object({
  textContent: z
    .union([z.string().trim().max(50000), z.literal(''), z.null(), z.undefined()])
    .transform((v) => (v === '' || v === undefined ? null : v)),
  externalUrl: z
    .union([z.string().trim().max(1000), z.literal(''), z.null(), z.undefined()])
    .transform((v) => (v === '' || v === undefined ? null : v))
    .refine((val) => val === null || isValidHttpUrl(val), {
      message: 'External URL must be a valid http(s) URL',
    }),
});

export type CreateSubmissionInput = z.infer<typeof createSubmissionSchema>;

export const createAssignmentReviewSchema = z.object({
  obtainedMarks: z.coerce.number().min(0, 'Obtained marks cannot be negative').max(10000),
  feedback: z.string().trim().min(2, 'Please provide constructive feedback').max(5000),
  reviewStatus: z.enum(REVIEW_STATUSES),
});

export type CreateAssignmentReviewInput = z.infer<typeof createAssignmentReviewSchema>;
