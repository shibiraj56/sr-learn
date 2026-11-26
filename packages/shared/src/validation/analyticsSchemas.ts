import { z } from 'zod';
import { DATE_RANGE_PRESETS, REPORT_FORMATS } from '../types/analytics.js';

export const analyticsQuerySchema = z.object({
  preset: z.enum(DATE_RANGE_PRESETS).optional().default('ALL'),
  startDate: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), {
      message: 'Invalid startDate',
    }),
  endDate: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), {
      message: 'Invalid endDate',
    }),
  trackId: z.string().uuid().optional(),
  batchId: z.string().uuid().optional(),
  courseId: z.string().uuid().optional(),
  status: z.string().trim().max(60).optional(),
  certificateStatus: z.string().trim().max(60).optional(),
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  format: z.enum(REPORT_FORMATS).optional().default('json'),
});

export type AnalyticsQueryInput = z.infer<typeof analyticsQuerySchema>;
