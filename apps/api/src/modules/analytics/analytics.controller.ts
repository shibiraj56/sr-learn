import type { NextFunction, Request, Response } from 'express';
import { AttemptStatus, ProgressStatus, SubmissionStatus } from '@prisma/client';
import { analyticsQuerySchema } from '@sr-learn/shared';
import { z } from 'zod';
import { AppError } from '../../utils/appError.js';
import {
  getBatchAnalyticsDetail,
  getBatchAnalyticsList,
  getCentralDashboardKPIs,
  getCompletionCertificateAnalytics,
  getCourseAnalyticsDetail,
  getCourseAnalyticsList,
  getInternshipOverviewAnalytics,
  getLearningOverviewAnalytics,
  getStudentPerformanceList,
  getStudentPerformanceProfile,
  getTrackAnalyticsDetail,
  getTrackAnalyticsList,
} from './centralAnalytics.service.js';
import {
  getLessonVideoAnalyticsDetail,
  getLessonVideoAnalyticsList,
  getStudentVideoProgressReport,
  getVideoAnalyticsOverview,
} from './analytics.service.js';
import {
  getAssignmentAnalyticsDetail,
  getAssignmentAnalyticsList,
  getAssignmentAnalyticsOverview,
  getStudentAssignmentAnalyticsReport,
} from './assignmentAnalytics.service.js';
import {
  getProjectAnalyticsOverview,
  getProjectDetailAnalytics,
  getStudentProjectAnalytics,
  listProjectLevelAnalytics,
} from './projectAnalytics.service.js';
import {
  getQuizAnalyticsDetail,
  getQuizAnalyticsList,
  getQuizAnalyticsOverview,
  getStudentQuizAnalyticsReport,
} from './quizAnalytics.service.js';

const uuidSchema = z.string().uuid('Invalid ID');

function parseStatusQuery(raw: unknown): ProgressStatus | undefined {
  if (typeof raw !== 'string') return undefined;
  return Object.values(ProgressStatus).includes(raw as ProgressStatus)
    ? (raw as ProgressStatus)
    : undefined;
}

export async function videoOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;
    const status = parseStatusQuery(req.query.status);

    const overview = await getVideoAnalyticsOverview({ trackId, courseId, batchId, status });
    res.status(200).json({ overview });
  } catch (error) {
    next(error);
  }
}

export async function videoLessonsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;

    const lessons = await getLessonVideoAnalyticsList({ trackId, courseId, batchId });
    res.status(200).json({ lessons });
  } catch (error) {
    next(error);
  }
}

export async function videoLessonDetailHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid lesson ID', 'INVALID_ID');
    }
    const detail = await getLessonVideoAnalyticsDetail(parsed.data);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function studentVideoProgressHandler(
  req: Request<{ studentId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.studentId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid student ID', 'INVALID_ID');
    }
    const status = parseStatusQuery(req.query.status);
    const report = await getStudentVideoProgressReport(parsed.data, status);
    res.status(200).json(report);
  } catch (error) {
    next(error);
  }
}

// --- Quiz Analytics ---

function parseAttemptStatusQuery(raw: unknown): AttemptStatus | undefined {
  if (typeof raw !== 'string') return undefined;
  return Object.values(AttemptStatus).includes(raw as AttemptStatus)
    ? (raw as AttemptStatus)
    : undefined;
}

export async function quizOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;
    const quizId = typeof req.query.quizId === 'string' ? req.query.quizId : undefined;
    const status = parseAttemptStatusQuery(req.query.status);

    const overview = await getQuizAnalyticsOverview({ trackId, courseId, batchId, quizId, status });
    res.status(200).json({ overview });
  } catch (error) {
    next(error);
  }
}

export async function quizListAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;
    const quizId = typeof req.query.quizId === 'string' ? req.query.quizId : undefined;
    const status = parseAttemptStatusQuery(req.query.status);

    const quizzes = await getQuizAnalyticsList({ trackId, courseId, batchId, quizId, status });
    res.status(200).json({ quizzes });
  } catch (error) {
    next(error);
  }
}

export async function quizDetailAnalyticsHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid quiz ID', 'INVALID_ID');
    }
    const detail = await getQuizAnalyticsDetail(parsed.data);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function studentQuizAnalyticsHandler(
  req: Request<{ studentId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.studentId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid student ID', 'INVALID_ID');
    }
    const report = await getStudentQuizAnalyticsReport(parsed.data);
    res.status(200).json(report);
  } catch (error) {
    next(error);
  }
}

// --- Assignment Analytics ---

function parseSubmissionStatusQuery(raw: unknown): SubmissionStatus | undefined {
  if (typeof raw !== 'string') return undefined;
  return Object.values(SubmissionStatus).includes(raw as SubmissionStatus)
    ? (raw as SubmissionStatus)
    : undefined;
}

export async function assignmentOverviewHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;
    const assignmentId =
      typeof req.query.assignmentId === 'string' ? req.query.assignmentId : undefined;
    const status = parseSubmissionStatusQuery(req.query.status);

    const overview = await getAssignmentAnalyticsOverview({
      trackId,
      courseId,
      batchId,
      assignmentId,
      status,
    });
    res.status(200).json({ overview });
  } catch (error) {
    next(error);
  }
}

export async function assignmentListAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;
    const assignmentId =
      typeof req.query.assignmentId === 'string' ? req.query.assignmentId : undefined;
    const status = parseSubmissionStatusQuery(req.query.status);

    const assignments = await getAssignmentAnalyticsList({
      trackId,
      courseId,
      batchId,
      assignmentId,
      status,
    });
    res.status(200).json({ assignments });
  } catch (error) {
    next(error);
  }
}

export async function assignmentDetailAnalyticsHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }
    const detail = await getAssignmentAnalyticsDetail(parsed.data);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function studentAssignmentAnalyticsHandler(
  req: Request<{ studentId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.studentId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid student ID', 'INVALID_ID');
    }
    const report = await getStudentAssignmentAnalyticsReport(parsed.data);
    res.status(200).json(report);
  } catch (error) {
    next(error);
  }
}

// --- Project Analytics ---

export async function projectOverviewHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const overview = await getProjectAnalyticsOverview();
    res.status(200).json({ overview });
  } catch (error) {
    next(error);
  }
}

export async function projectListAnalyticsHandler(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const projects = await listProjectLevelAnalytics();
    res.status(200).json({ projects });
  } catch (error) {
    next(error);
  }
}

export async function projectDetailAnalyticsHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid project ID', 'INVALID_ID');
    }
    const detail = await getProjectDetailAnalytics(parsed.data);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function studentProjectAnalyticsHandler(
  req: Request<{ studentId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.studentId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid student ID', 'INVALID_ID');
    }
    const report = await getStudentProjectAnalytics(parsed.data);
    res.status(200).json(report);
  } catch (error) {
    next(error);
  }
}

// --- Milestone 9: Centralized Analytics ---

export async function centralDashboardHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = analyticsQuerySchema.parse(req.query);
    const kpis = await getCentralDashboardKPIs(filters);
    res.status(200).json({ kpis });
  } catch (error) {
    next(error);
  }
}

export async function dashboardInternshipsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = analyticsQuerySchema.parse(req.query);
    const overview = await getInternshipOverviewAnalytics(filters);
    res.status(200).json({ overview });
  } catch (error) {
    next(error);
  }
}

export async function dashboardLearningHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = analyticsQuerySchema.parse(req.query);
    const overview = await getLearningOverviewAnalytics(filters);
    res.status(200).json({ overview });
  } catch (error) {
    next(error);
  }
}

export async function studentPerformanceListHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = analyticsQuerySchema.parse(req.query);
    const result = await getStudentPerformanceList(filters);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function studentPerformanceDetailHandler(
  req: Request<{ studentId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.studentId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid student ID', 'INVALID_ID');
    }
    const profile = await getStudentPerformanceProfile(parsed.data);
    res.status(200).json({ profile });
  } catch (error) {
    next(error);
  }
}

export async function trackAnalyticsListHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = analyticsQuerySchema.parse(req.query);
    const tracks = await getTrackAnalyticsList(filters);
    res.status(200).json({ tracks });
  } catch (error) {
    next(error);
  }
}

export async function trackAnalyticsDetailHandler(
  req: Request<{ trackId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.trackId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid track ID', 'INVALID_ID');
    }
    const detail = await getTrackAnalyticsDetail(parsed.data);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function batchAnalyticsListHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = analyticsQuerySchema.parse(req.query);
    const batches = await getBatchAnalyticsList(filters);
    res.status(200).json({ batches });
  } catch (error) {
    next(error);
  }
}

export async function batchAnalyticsDetailHandler(
  req: Request<{ batchId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.batchId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid batch ID', 'INVALID_ID');
    }
    const detail = await getBatchAnalyticsDetail(parsed.data);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function courseAnalyticsListHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = analyticsQuerySchema.parse(req.query);
    const courses = await getCourseAnalyticsList(filters);
    res.status(200).json({ courses });
  } catch (error) {
    next(error);
  }
}

export async function courseAnalyticsDetailHandler(
  req: Request<{ courseId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = uuidSchema.safeParse(req.params.courseId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid course ID', 'INVALID_ID');
    }
    const detail = await getCourseAnalyticsDetail(parsed.data);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function completionCertificateAnalyticsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const filters = analyticsQuerySchema.parse(req.query);
    const summary = await getCompletionCertificateAnalytics(filters);
    res.status(200).json({ summary });
  } catch (error) {
    next(error);
  }
}
