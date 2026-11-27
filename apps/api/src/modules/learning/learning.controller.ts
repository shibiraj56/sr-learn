import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  createMilestoneSubmissionSchema,
  createSubmissionSchema,
  type SaveAttemptAnswersInput,
  type SyncLessonProgressInput,
} from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import {
  getCertificatePdfDownload,
  getStudentCertificateById,
  listStudentCertificates,
} from '../certificates/certificates.service.js';
import { getStudentCompletionReport } from '../completions/completions.service.js';
import {
  getStudentProjectDetail,
  listStudentAssignmentSubmissions as listStudentProjectSubmissions,
  listStudentProjects,
  submitProjectMilestone,
} from './projectLearning.service.js';
import {
  authorizeStudentAssignmentUploads,
  completeStudentAssignmentUploads,
  getStudentAssignmentDetail,
  getStudentSubmissionById,
  getSubmissionFileForStudent,
  listStudentAssignments,
  listStudentAssignmentSubmissions,
  submitStudentAssignment,
} from './assignmentLearning.service.js';
import {
  completeGoogleDriveLesson,
  getLessonProgress,
  getStudentLesson,
  getStudentModule,
  getStudentMyCourse,
  initLessonProgress,
  syncLessonProgress,
} from './learning.service.js';
import {
  getStudentAttempt,
  getStudentAttemptResult,
  getStudentQuizDetail,
  listStudentQuizzes,
  saveStudentAttemptAnswers,
  startOrResumeQuizAttempt,
  submitStudentAttempt,
} from './quizLearning.service.js';

const uuidSchema = z.string().uuid('Invalid ID');

export async function myCourseHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const data = await getStudentMyCourse(req.user.id);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function studentModuleHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid module ID', 'INVALID_ID');
    }
    const data = await getStudentModule(req.user.id, parsed.data);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function studentLessonHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid lesson ID', 'INVALID_ID');
    }
    const data = await getStudentLesson(req.user.id, parsed.data);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function getLessonProgressHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid lesson ID', 'INVALID_ID');
    }
    const progress = await getLessonProgress(req.user.id, parsed.data);
    res.status(200).json({ progress });
  } catch (error) {
    next(error);
  }
}

export async function initLessonProgressHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid lesson ID', 'INVALID_ID');
    }
    const progress = await initLessonProgress(req.user.id, parsed.data);
    res.status(200).json({ progress });
  } catch (error) {
    next(error);
  }
}

export async function completeLessonHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid lesson ID', 'INVALID_ID');
    }
    const progress = await completeGoogleDriveLesson(req.user.id, parsed.data);
    res.status(200).json({ progress });
  } catch (error) {
    next(error);
  }
}

export async function syncLessonProgressHandler(
  req: Request<{ id: string }, unknown, SyncLessonProgressInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid lesson ID', 'INVALID_ID');
    }
    const progress = await syncLessonProgress(req.user.id, parsed.data, req.body);
    res.status(200).json({ progress });
  } catch (error) {
    next(error);
  }
}

// --- Student Quizzes & Attempts ---

export async function listStudentQuizzesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const quizzes = await listStudentQuizzes(req.user.id);
    res.status(200).json({ quizzes });
  } catch (error) {
    next(error);
  }
}

export async function getStudentQuizDetailHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid quiz ID', 'INVALID_ID');
    }
    const quiz = await getStudentQuizDetail(req.user.id, parsed.data);
    res.status(200).json({ quiz });
  } catch (error) {
    next(error);
  }
}

export async function startQuizAttemptHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid quiz ID', 'INVALID_ID');
    }
    const attempt = await startOrResumeQuizAttempt(req.user.id, parsed.data);
    res.status(200).json({ attempt });
  } catch (error) {
    next(error);
  }
}

export async function getStudentAttemptHandler(
  req: Request<{ attemptId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.attemptId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid attempt ID', 'INVALID_ID');
    }
    const attempt = await getStudentAttempt(req.user.id, parsed.data);
    res.status(200).json({ attempt });
  } catch (error) {
    next(error);
  }
}

export async function saveStudentAttemptAnswersHandler(
  req: Request<{ attemptId: string }, unknown, SaveAttemptAnswersInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.attemptId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid attempt ID', 'INVALID_ID');
    }
    const result = await saveStudentAttemptAnswers(req.user.id, parsed.data, req.body);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function submitStudentAttemptHandler(
  req: Request<{ attemptId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.attemptId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid attempt ID', 'INVALID_ID');
    }
    const result = await submitStudentAttempt(req.user.id, parsed.data);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getStudentAttemptResultHandler(
  req: Request<{ attemptId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.attemptId);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid attempt ID', 'INVALID_ID');
    }
    const result = await getStudentAttemptResult(req.user.id, parsed.data);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

// --- Student Assignments & Submissions ---

export async function listStudentAssignmentsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const assignments = await listStudentAssignments(req.user.id);
    res.status(200).json({ assignments });
  } catch (error) {
    next(error);
  }
}

export async function getStudentAssignmentDetailHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsed = uuidSchema.safeParse(req.params.id);
    if (!parsed.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }
    const assignment = await getStudentAssignmentDetail(req.user.id, parsed.data);
    res.status(200).json({ assignment });
  } catch (error) {
    next(error);
  }
}

const authorizeUploadSchema = z.object({
  files: z
    .array(
      z.object({
        fileName: z.string().trim().min(1, 'File name is required').max(255),
        fileType: z.string().trim().max(100).default('application/octet-stream'),
        fileSize: z.coerce.number().int().positive('File size must be greater than 0'),
      }),
    )
    .min(1, 'At least one file is required')
    .max(5, 'Maximum 5 files allowed per submission'),
});

const completeUploadSchema = createSubmissionSchema.extend({
  uploadToken: z.string().min(1, 'Upload token is required'),
});

export async function authorizeAssignmentUploadsHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }

    const parsedBody = authorizeUploadSchema.safeParse(req.body);
    if (!parsedBody.success) {
      const msg = parsedBody.error.issues[0]?.message ?? 'Invalid upload authorization request';
      throw new AppError(400, msg, 'VALIDATION_ERROR');
    }

    const authorization = await authorizeStudentAssignmentUploads(
      req.user.id,
      parsedId.data,
      parsedBody.data.files,
    );
    res.status(200).json(authorization);
  } catch (error) {
    next(error);
  }
}

export async function completeAssignmentUploadsHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }

    const parsedBody = completeUploadSchema.safeParse(req.body);
    if (!parsedBody.success) {
      const msg = parsedBody.error.issues[0]?.message ?? 'Invalid upload completion payload';
      throw new AppError(400, msg, 'VALIDATION_ERROR');
    }

    const submission = await completeStudentAssignmentUploads(
      req.user.id,
      parsedId.data,
      parsedBody.data,
    );
    res.status(201).json({ submission });
  } catch (error) {
    next(error);
  }
}

export async function submitStudentAssignmentHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }

    const parsedBody = createSubmissionSchema.safeParse(req.body);
    if (!parsedBody.success) {
      const msg = parsedBody.error.issues[0]?.message ?? 'Invalid submission payload';
      throw new AppError(400, msg, 'VALIDATION_ERROR');
    }

    const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
    const submission = await submitStudentAssignment(
      req.user.id,
      parsedId.data,
      parsedBody.data,
      files,
    );
    res.status(201).json({ submission });
  } catch (error) {
    next(error);
  }
}

export async function listStudentAssignmentSubmissionsHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }
    const submissions = await listStudentAssignmentSubmissions(req.user.id, parsedId.data);
    res.status(200).json({ submissions });
  } catch (error) {
    next(error);
  }
}

export async function getStudentSubmissionHandler(
  req: Request<{ submissionId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.submissionId);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid submission ID', 'INVALID_ID');
    }
    const submission = await getStudentSubmissionById(req.user.id, parsedId.data);
    res.status(200).json({ submission });
  } catch (error) {
    next(error);
  }
}

export async function downloadStudentFileHandler(
  req: Request<{ fileId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.fileId);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid file ID', 'INVALID_ID');
    }
    const result = await getSubmissionFileForStudent(req.user.id, parsedId.data);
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

// --- Student Projects & Milestone Submissions ---

export async function listStudentProjectsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const projects = await listStudentProjects(req.user.id);
    res.status(200).json({ projects });
  } catch (error) {
    next(error);
  }
}

export async function getStudentProjectDetailHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid project ID', 'INVALID_ID');
    }
    const detail = await getStudentProjectDetail(req.user.id, parsedId.data);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function getStudentProjectByAssignmentHandler(
  req: Request<{ assignmentId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.assignmentId);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }
    const detail = await getStudentProjectDetail(req.user.id, parsedId.data);
    res.status(200).json(detail);
  } catch (error) {
    next(error);
  }
}

export async function submitStudentMilestoneHandler(
  req: Request<{ milestoneId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.milestoneId);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid milestone ID', 'INVALID_ID');
    }
    const body = createMilestoneSubmissionSchema.parse(req.body);
    const submission = await submitProjectMilestone(req.user.id, parsedId.data, body);
    res.status(201).json({ submission });
  } catch (error) {
    next(error);
  }
}

export async function listStudentProjectSubmissionsHandler(
  req: Request<{ assignmentId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.assignmentId);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid assignment ID', 'INVALID_ID');
    }
    const submissions = await listStudentProjectSubmissions(req.user.id, parsedId.data);
    res.status(200).json({ submissions });
  } catch (error) {
    next(error);
  }
}

// --- Student Completion & Certificates ---

export async function getStudentCompletionHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const completion = await getStudentCompletionReport(req.user.id);
    res.status(200).json({ completion });
  } catch (error) {
    next(error);
  }
}

export async function listStudentCertificatesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const certificates = await listStudentCertificates(req.user.id);
    res.status(200).json({ certificates });
  } catch (error) {
    next(error);
  }
}

export async function getStudentCertificateHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid certificate ID', 'INVALID_ID');
    }
    const certificate = await getStudentCertificateById(req.user.id, parsedId.data);
    res.status(200).json({ certificate });
  } catch (error) {
    next(error);
  }
}

export async function downloadStudentCertificateHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'Authentication required', 'UNAUTHORIZED');
    }
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, 'Invalid certificate ID', 'INVALID_ID');
    }
    const result = await getCertificatePdfDownload(parsedId.data, req.user.id, 'STUDENT');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (result.mode === 'r2') {
      res.status(200).json({
        downloadUrl: result.downloadUrl,
        fileName: result.fileName,
        expiresInSeconds: result.expiresInSeconds,
      });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
    res.status(200).send(result.buffer);
  } catch (error) {
    next(error);
  }
}
