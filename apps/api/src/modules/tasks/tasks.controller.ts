import type { NextFunction, Request, Response } from 'express';
import { AssignmentStatus, SubmissionStatus } from '@prisma/client';
import { z } from 'zod';
import type {
  CreateAssignmentReviewInput,
  CreateAssignmentTaskInput,
  UpdateAssignmentTaskInput,
} from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import {
  archiveAdminTask,
  createAdminTask,
  deleteAdminTask,
  getAdminSubmissionById,
  getAdminTaskById,
  getSubmissionFileForAdmin,
  listAdminTasks,
  listTaskSubmissions,
  publishAdminTask,
  reviewSubmission,
  updateAdminTask,
} from './tasks.service.js';

const uuidSchema = z.string().uuid('Invalid ID');

function parseUuid(value: string, label: string): string {
  const parsed = uuidSchema.safeParse(value);
  if (!parsed.success) {
    throw new AppError(400, `Invalid ${label} ID`, 'INVALID_ID');
  }
  return parsed.data;
}

export async function listAdminTasksHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : undefined;
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const moduleId = typeof req.query.moduleId === 'string' ? req.query.moduleId : undefined;
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status =
      rawStatus && Object.values(AssignmentStatus).includes(rawStatus as AssignmentStatus)
        ? (rawStatus as AssignmentStatus)
        : undefined;
    const dueFilter =
      req.query.dueFilter === 'upcoming' ||
      req.query.dueFilter === 'overdue' ||
      req.query.dueFilter === 'none'
        ? req.query.dueFilter
        : undefined;

    const assignments = await listAdminTasks({
      search,
      trackId,
      courseId,
      moduleId,
      status,
      dueFilter,
    });
    res.status(200).json({ assignments });
  } catch (error) {
    next(error);
  }
}

export async function createAdminTaskHandler(
  req: Request<unknown, unknown, CreateAssignmentTaskInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const assignment = await createAdminTask(req.body);
    res.status(201).json({ assignment });
  } catch (error) {
    next(error);
  }
}

export async function getAdminTaskHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'assignment');
    const assignment = await getAdminTaskById(id);
    res.status(200).json({ assignment });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminTaskHandler(
  req: Request<{ id: string }, unknown, UpdateAssignmentTaskInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'assignment');
    const assignment = await updateAdminTask(id, req.body);
    res.status(200).json({ assignment });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminTaskHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'assignment');
    await deleteAdminTask(id);
    res.status(200).json({ message: 'Assignment deleted successfully' });
  } catch (error) {
    next(error);
  }
}

export async function publishAdminTaskHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'assignment');
    const assignment = await publishAdminTask(id);
    res.status(200).json({ assignment });
  } catch (error) {
    next(error);
  }
}

export async function archiveAdminTaskHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'assignment');
    const assignment = await archiveAdminTask(id);
    res.status(200).json({ assignment });
  } catch (error) {
    next(error);
  }
}

export async function listTaskSubmissionsHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const assignmentId = parseUuid(req.params.id, 'assignment');
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status =
      rawStatus && Object.values(SubmissionStatus).includes(rawStatus as SubmissionStatus)
        ? (rawStatus as SubmissionStatus)
        : undefined;
    const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : undefined;
    const batchId = typeof req.query.batchId === 'string' ? req.query.batchId : undefined;

    const submissions = await listTaskSubmissions(assignmentId, { status, studentId, batchId });
    res.status(200).json({ submissions });
  } catch (error) {
    next(error);
  }
}

export async function getAdminSubmissionHandler(
  req: Request<{ submissionId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const submissionId = parseUuid(req.params.submissionId, 'submission');
    const data = await getAdminSubmissionById(submissionId);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function reviewSubmissionHandler(
  req: Request<{ submissionId: string }, unknown, CreateAssignmentReviewInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const submissionId = parseUuid(req.params.submissionId, 'submission');
    const submission = await reviewSubmission(submissionId, req.user.id, req.body);
    res.status(200).json({ submission });
  } catch (error) {
    next(error);
  }
}

export async function downloadTaskFileHandler(
  req: Request<{ fileId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const fileId = parseUuid(req.params.fileId, 'file');
    const result = await getSubmissionFileForAdmin(fileId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (result.mode === 'r2') {
      res.status(200).json({
        downloadUrl: result.downloadUrl,
        fileName: result.file.fileName,
        expiresInSeconds: result.expiresInSeconds,
      });
      return;
    }
    res.download(result.filePath, result.file.fileName);
  } catch (error) {
    next(error);
  }
}
