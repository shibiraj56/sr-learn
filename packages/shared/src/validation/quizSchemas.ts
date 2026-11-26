import { z } from 'zod';
import { QUESTION_TYPES } from '../types/quiz.js';

const optionalUuid = z
  .union([z.string().uuid('Invalid ID'), z.literal(''), z.null(), z.undefined()])
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

export const createQuizSchema = z.object({
  courseId: z.string().uuid('Valid course is required'),
  moduleId: optionalUuid,
  lessonId: optionalUuid,
  title: z
    .string()
    .trim()
    .min(3, 'Quiz title must be at least 3 characters')
    .max(180, 'Quiz title must be at most 180 characters'),
  description: z
    .string()
    .trim()
    .min(5, 'Description must be at least 5 characters')
    .max(2000, 'Description must be at most 2000 characters'),
  instructions: z.string().trim().max(5000).optional().default(''),
  durationMinutes: z.coerce.number().int().min(1).max(300).default(30),
  passingMarks: z.coerce.number().min(0).max(10000).default(0),
  maxAttempts: z.coerce.number().int().min(1).max(20).default(1),
  shuffleQuestions: z.boolean().optional().default(false),
  shuffleOptions: z.boolean().optional().default(false),
  showResultsImmediately: z.boolean().optional().default(true),
  allowReview: z.boolean().optional().default(true),
});

export type CreateQuizInput = z.infer<typeof createQuizSchema>;

export const updateQuizSchema = z.object({
  courseId: z.string().uuid('Valid course is required').optional(),
  moduleId: optionalUuid,
  lessonId: optionalUuid,
  title: z.string().trim().min(3).max(180).optional(),
  description: z.string().trim().min(5).max(2000).optional(),
  instructions: z.string().trim().max(5000).optional(),
  durationMinutes: z.coerce.number().int().min(1).max(300).optional(),
  passingMarks: z.coerce.number().min(0).max(10000).optional(),
  maxAttempts: z.coerce.number().int().min(1).max(20).optional(),
  shuffleQuestions: z.boolean().optional(),
  shuffleOptions: z.boolean().optional(),
  showResultsImmediately: z.boolean().optional(),
  allowReview: z.boolean().optional(),
});

export type UpdateQuizInput = z.infer<typeof updateQuizSchema>;

export const questionOptionInputSchema = z.object({
  optionText: z.string().trim().min(1, 'Option text cannot be empty').max(1000),
  isCorrect: z.boolean(),
});

function validateQuestionOptions(
  questionType: (typeof QUESTION_TYPES)[number],
  options: Array<{ optionText: string; isCorrect: boolean }>,
  ctx: z.RefinementCtx,
) {
  const correctCount = options.filter((o) => o.isCorrect).length;

  if (questionType === 'SINGLE_CHOICE') {
    if (options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Single choice questions must have at least 2 options',
        path: ['options'],
      });
    }
    if (correctCount !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Single choice questions must have exactly one correct option',
        path: ['options'],
      });
    }
  } else if (questionType === 'MULTIPLE_CHOICE') {
    if (options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Multiple choice questions must have at least 2 options',
        path: ['options'],
      });
    }
    if (correctCount < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Multiple choice questions must have at least one correct option',
        path: ['options'],
      });
    }
  } else if (questionType === 'TRUE_FALSE') {
    if (options.length !== 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'True/False questions must have exactly 2 options',
        path: ['options'],
      });
    }
    if (correctCount !== 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'True/False questions must have exactly one correct option',
        path: ['options'],
      });
    }
  }
}

export const createQuestionSchema = z
  .object({
    questionText: z.string().trim().min(3, 'Question text must be at least 3 characters').max(3000),
    questionType: z.enum(QUESTION_TYPES),
    marks: z.coerce.number().positive('Marks must be greater than 0').max(1000),
    explanation: z
      .union([z.string().trim().max(2000), z.literal(''), z.null(), z.undefined()])
      .transform((v) => (v === '' || v === undefined ? null : v)),
    options: z.array(questionOptionInputSchema).min(2).max(10),
  })
  .superRefine((data, ctx) => {
    validateQuestionOptions(data.questionType, data.options, ctx);
  });

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;

export const updateQuestionSchema = z
  .object({
    questionText: z.string().trim().min(3).max(3000).optional(),
    questionType: z.enum(QUESTION_TYPES).optional(),
    marks: z.coerce.number().positive('Marks must be greater than 0').max(1000).optional(),
    explanation: z
      .union([z.string().trim().max(2000), z.literal(''), z.null(), z.undefined()])
      .transform((v) => (v === '' ? null : v)),
    options: z.array(questionOptionInputSchema).min(2).max(10).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.questionType && data.options) {
      validateQuestionOptions(data.questionType, data.options, ctx);
    }
  });

export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>;

export const saveAttemptAnswersSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid('Invalid question ID'),
        selectedOptions: z.array(z.string().uuid('Invalid option ID')).max(10),
      }),
    )
    .min(1),
});

export type SaveAttemptAnswersInput = z.infer<typeof saveAttemptAnswersSchema>;
