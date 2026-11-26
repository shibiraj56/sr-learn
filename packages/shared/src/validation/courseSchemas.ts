import { z } from 'zod';
import { COURSE_STATUSES, LESSON_TYPES } from '../types/course.js';
import { extractVideoIdForProvider, VIDEO_PROVIDERS, type VideoProvider } from '../utils/video.js';

const optionalUrlOrNull = z
  .union([
    z.string().trim().url('Please enter a valid URL').max(500),
    z.literal(''),
    z.null(),
    z.undefined(),
  ])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

const optionalWeekNumber = z
  .union([
    z.number().int().min(1, 'Week number must be at least 1').max(52),
    z
      .string()
      .regex(/^\d+$/, 'Week number must be a positive integer')
      .transform(Number)
      .refine((n) => n >= 1 && n <= 52, 'Week number must be between 1 and 52'),
    z.literal(''),
    z.null(),
    z.undefined(),
  ])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

const positiveMinutes = (fallback: number) =>
  z
    .union([
      z.number().int().min(1, 'Duration must be at least 1 minute').max(10000),
      z
        .string()
        .regex(/^\d+$/, 'Duration must be a positive integer')
        .transform(Number)
        .refine((n) => n >= 1 && n <= 10000, 'Duration must be at least 1 minute'),
      z.literal(''),
      z.undefined(),
    ])
    .transform((val) => (val === '' || val === undefined ? fallback : val));

const optionalPositiveSeconds = z
  .union([
    z.number().int().min(1).max(86400),
    z
      .string()
      .regex(/^\d+$/, 'Duration in seconds must be a positive integer')
      .transform(Number)
      .refine((n) => n >= 1 && n <= 86400, 'Duration must be between 1 and 86400 seconds'),
    z.literal(''),
    z.null(),
    z.undefined(),
  ])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

export const createCourseSchema = z.object({
  trackId: z.string().uuid('Valid internship track is required'),
  title: z
    .string()
    .trim()
    .min(3, 'Course title must be at least 3 characters')
    .max(180, 'Course title must be at most 180 characters'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(2000, 'Description must be at most 2000 characters'),
  thumbnailUrl: optionalUrlOrNull,
  status: z.enum(COURSE_STATUSES).optional().default('DRAFT'),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;

export const updateCourseSchema = z.object({
  trackId: z.string().uuid('Valid internship track is required').optional(),
  title: z.string().trim().min(3).max(180).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  thumbnailUrl: optionalUrlOrNull,
});

export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;

export const updateCourseStatusSchema = z.object({
  status: z.enum(COURSE_STATUSES),
});

export type UpdateCourseStatusInput = z.infer<typeof updateCourseStatusSchema>;

export const createModuleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Module title must be at least 2 characters')
    .max(180, 'Module title must be at most 180 characters'),
  description: z
    .string()
    .trim()
    .min(5, 'Module description must be at least 5 characters')
    .max(2000, 'Module description must be at most 2000 characters'),
  weekNumber: optionalWeekNumber,
  estimatedDurationMinutes: positiveMinutes(60),
  isPublished: z.boolean().optional().default(false),
});

export type CreateModuleInput = z.infer<typeof createModuleSchema>;

export const updateModuleSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().min(5).max(2000).optional(),
  weekNumber: optionalWeekNumber,
  estimatedDurationMinutes: positiveMinutes(60).optional(),
});

export type UpdateModuleInput = z.infer<typeof updateModuleSchema>;

export const updateModuleStatusSchema = z.object({
  isPublished: z.boolean(),
});

export type UpdateModuleStatusInput = z.infer<typeof updateModuleStatusSchema>;

export const reorderIdsSchema = z.object({
  orderedIds: z.array(z.string().uuid('Invalid ID in order list')).min(1),
});

export type ReorderIdsInput = z.infer<typeof reorderIdsSchema>;

export const createLessonSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Lesson title must be at least 2 characters')
      .max(180, 'Lesson title must be at most 180 characters'),
    description: z
      .string()
      .trim()
      .min(5, 'Lesson description must be at least 5 characters')
      .max(1000, 'Lesson description must be at most 1000 characters'),
    lessonType: z.enum(LESSON_TYPES).optional().default('TEXT'),
    content: z.string().trim().max(50000).optional().default(''),
    learningObjectives: z
      .string()
      .trim()
      .max(2000, 'Learning objectives must be at most 2000 characters')
      .optional()
      .default(''),
    videoProvider: z.enum(VIDEO_PROVIDERS).nullable().optional(),
    videoUrl: z
      .union([z.string().trim().max(500), z.literal(''), z.null(), z.undefined()])
      .transform((v) => (v === '' ? null : v)),
    videoDurationSeconds: optionalPositiveSeconds,
    estimatedDurationMinutes: positiveMinutes(15),
    isPublished: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.lessonType === 'TEXT') {
      if (!data.content || data.content.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Lesson content is required for text lessons',
          path: ['content'],
        });
      }
    } else if (data.lessonType === 'VIDEO') {
      const provider: VideoProvider = data.videoProvider ?? 'YOUTUBE';
      if (!data.videoUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Video URL is required for video lessons',
          path: ['videoUrl'],
        });
      } else if (!extractVideoIdForProvider(provider, data.videoUrl)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            provider === 'GOOGLE_DRIVE'
              ? 'Please enter a valid Google Drive file URL (https://drive.google.com/file/d/FILE_ID/view)'
              : 'Please enter a valid YouTube URL (watch, youtu.be, or embed)',
          path: ['videoUrl'],
        });
      }
    }
  });

export type CreateLessonInput = z.infer<typeof createLessonSchema>;

export const updateLessonSchema = z
  .object({
    title: z.string().trim().min(2).max(180).optional(),
    description: z.string().trim().min(5).max(1000).optional(),
    lessonType: z.enum(LESSON_TYPES).optional(),
    content: z.string().trim().max(50000).optional(),
    learningObjectives: z.string().trim().max(2000).optional(),
    videoProvider: z.enum(VIDEO_PROVIDERS).nullable().optional(),
    videoUrl: z
      .union([z.string().trim().max(500), z.literal(''), z.null(), z.undefined()])
      .transform((v) => (v === '' ? null : v)),
    videoDurationSeconds: optionalPositiveSeconds,
    estimatedDurationMinutes: positiveMinutes(15).optional(),
  })
  .superRefine((data, ctx) => {
    const provider: VideoProvider = data.videoProvider ?? 'YOUTUBE';
    if (data.lessonType === 'VIDEO' && data.videoUrl !== undefined) {
      if (!data.videoUrl || !extractVideoIdForProvider(provider, data.videoUrl)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            provider === 'GOOGLE_DRIVE'
              ? 'Please enter a valid Google Drive file URL (https://drive.google.com/file/d/FILE_ID/view)'
              : 'Please enter a valid YouTube URL (watch, youtu.be, or embed)',
          path: ['videoUrl'],
        });
      }
    } else if (data.videoUrl && !extractVideoIdForProvider(provider, data.videoUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          provider === 'GOOGLE_DRIVE'
            ? 'Please enter a valid Google Drive file URL (https://drive.google.com/file/d/FILE_ID/view)'
            : 'Please enter a valid YouTube URL (watch, youtu.be, or embed)',
        path: ['videoUrl'],
      });
    }
  });

export type UpdateLessonInput = z.infer<typeof updateLessonSchema>;

export const updateLessonStatusSchema = z.object({
  isPublished: z.boolean(),
});

export type UpdateLessonStatusInput = z.infer<typeof updateLessonStatusSchema>;

export const syncLessonProgressSchema = z.object({
  lastPositionSeconds: z.number().int().min(0).max(86400),
  watchedDeltaSeconds: z.number().int().min(0).max(120).optional().default(0),
  videoDurationSeconds: z.number().int().min(1).max(86400).optional(),
});

export type SyncLessonProgressInput = z.infer<typeof syncLessonProgressSchema>;
