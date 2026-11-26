import { z } from 'zod';
import {
  MILESTONE_STATUSES,
  PROJECT_DIFFICULTIES,
  PROJECT_REVIEW_STATUSES,
  PROJECT_STATUSES,
  PROJECT_TYPES,
} from '../types/project.js';

function isSafeHttpUrl(val: string): boolean {
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidGithubUrl(val: string): boolean {
  if (!isSafeHttpUrl(val)) return false;
  try {
    const parsed = new URL(val);
    const host = parsed.hostname.toLowerCase();
    return host === 'github.com' || host.endsWith('.github.com') || host === 'gitlab.com';
  } catch {
    return false;
  }
}

const optionalUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === '' || isSafeHttpUrl(v), {
    message: 'Must be a valid http:// or https:// URL',
  })
  .optional()
  .nullable()
  .transform((v) => (v && v.trim().length > 0 ? v.trim() : null));

const optionalGithubUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === '' || isValidGithubUrl(v), {
    message: 'Must be a valid GitHub/GitLab repository URL (https://github.com/...)',
  })
  .optional()
  .nullable()
  .transform((v) => (v && v.trim().length > 0 ? v.trim() : null));

const optionalDateSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), {
    message: 'Must be a valid ISO date string',
  })
  .transform((v) => (v && v.trim().length > 0 ? v.trim() : null));

export const createProjectSchema = z
  .object({
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(180),
    shortDescription: z.string().trim().min(10, 'Short description is required').max(400),
    description: z.string().trim().min(20, 'Detailed description is required').max(20000),
    objectives: z.string().trim().max(10000).default(''),
    requirements: z.string().trim().max(15000).default(''),
    technicalRequirements: z.string().trim().max(15000).default(''),
    technologyStack: z.string().trim().max(2000).default(''),
    difficultyLevel: z.enum(PROJECT_DIFFICULTIES).default('BEGINNER'),
    projectType: z.enum(PROJECT_TYPES).default('INDIVIDUAL'),
    trackId: z.string().uuid().optional().nullable(),
    courseId: z.string().uuid().optional().nullable(),
    totalMarks: z.number().min(1, 'Total marks must be at least 1').max(10000).default(100),
    passingMarks: z.number().min(0).max(10000).default(40),
    estimatedDurationDays: z.number().int().min(1).max(365).default(14),
    status: z.enum(PROJECT_STATUSES).optional(),
  })
  .refine((data) => data.passingMarks <= data.totalMarks, {
    message: 'Passing marks cannot exceed total marks',
    path: ['passingMarks'],
  });

export const updateProjectSchema = z
  .object({
    title: z.string().trim().min(3).max(180).optional(),
    shortDescription: z.string().trim().min(10).max(400).optional(),
    description: z.string().trim().min(20).max(20000).optional(),
    objectives: z.string().trim().max(10000).optional(),
    requirements: z.string().trim().max(15000).optional(),
    technicalRequirements: z.string().trim().max(15000).optional(),
    technologyStack: z.string().trim().max(2000).optional(),
    difficultyLevel: z.enum(PROJECT_DIFFICULTIES).optional(),
    projectType: z.enum(PROJECT_TYPES).optional(),
    trackId: z.string().uuid().optional().nullable(),
    courseId: z.string().uuid().optional().nullable(),
    totalMarks: z.number().min(1).max(10000).optional(),
    passingMarks: z.number().min(0).max(10000).optional(),
    estimatedDurationDays: z.number().int().min(1).max(365).optional(),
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

export const createProjectMilestoneSchema = z.object({
  title: z.string().trim().min(3, 'Milestone title is required').max(180),
  description: z.string().trim().min(5, 'Description is required').max(10000),
  instructions: z.string().trim().max(15000).default(''),
  order: z.number().int().min(1).max(500).optional(),
  totalMarks: z.number().min(1, 'Milestone marks must be positive').max(10000),
  dueDate: optionalDateSchema,
  isRequired: z.boolean().default(true),
  status: z.enum(MILESTONE_STATUSES).default('DRAFT'),
});

export const updateProjectMilestoneSchema = z.object({
  title: z.string().trim().min(3).max(180).optional(),
  description: z.string().trim().min(5).max(10000).optional(),
  instructions: z.string().trim().max(15000).optional(),
  order: z.number().int().min(1).max(500).optional(),
  totalMarks: z.number().min(1).max(10000).optional(),
  dueDate: optionalDateSchema,
  isRequired: z.boolean().optional(),
  status: z.enum(MILESTONE_STATUSES).optional(),
});

export const reorderMilestonesSchema = z.object({
  milestoneIds: z.array(z.string().uuid()).min(1),
});

export const assignProjectSchema = z
  .object({
    studentIds: z.array(z.string().uuid()).optional(),
    batchId: z.string().uuid().optional().nullable(),
    dueDate: optionalDateSchema,
    allowDuplicate: z.boolean().optional().default(false),
    reassign: z.boolean().optional().default(false),
  })
  .refine(
    (data) =>
      (data.studentIds && data.studentIds.length > 0) ||
      (data.batchId !== undefined && data.batchId !== null),
    {
      message: 'Select at least one student or a batch',
      path: ['studentIds'],
    },
  );

export const createMilestoneSubmissionSchema = z
  .object({
    projectAssignmentId: z.string().uuid(),
    description: z
      .string()
      .trim()
      .min(10, 'Work description must be at least 10 characters')
      .max(15000),
    githubUrl: optionalGithubUrlSchema,
    deploymentUrl: optionalUrlSchema,
    documentUrl: optionalUrlSchema,
  })
  .refine((data) => Boolean(data.githubUrl || data.deploymentUrl || data.documentUrl), {
    message: 'Provide at least a GitHub repository URL, live deployment URL, or document link',
    path: ['githubUrl'],
  });

export const createProjectReviewSchema = z.object({
  obtainedMarks: z.number().min(0, 'Marks cannot be negative').max(10000),
  feedback: z.string().trim().min(3, 'Feedback is required').max(10000),
  reviewStatus: z.enum(PROJECT_REVIEW_STATUSES),
});
