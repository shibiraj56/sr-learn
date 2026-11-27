import { AssignmentStatus, Prisma, ReviewStatus, SubmissionStatus } from '@prisma/client';
import type {
  AdminAssignmentDTO,
  AssignmentSubmissionDTO,
  CreateAssignmentReviewInput,
  CreateAssignmentTaskInput,
  UpdateAssignmentTaskInput,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { PRESIGNED_DOWNLOAD_EXPIRY_SECONDS, storageService } from '../../services/storage.service.js';
import { AppError } from '../../utils/appError.js';
import { serializeAdminAssignment, serializeSubmission } from './tasks.serializers.js';

const assignmentInclude = {
  course: {
    select: {
      id: true,
      title: true,
      trackId: true,
      track: { select: { id: true, name: true } },
    },
  },
  module: { select: { id: true, title: true, weekNumber: true } },
  lesson: { select: { id: true, title: true } },
  attachments: { orderBy: { createdAt: 'asc' as const } },
  _count: { select: { submissions: true } },
  submissions: { select: { status: true } },
} satisfies Prisma.AssignmentInclude;

const submissionInclude = {
  student: { select: { id: true, fullName: true, email: true } },
  files: { orderBy: { createdAt: 'asc' as const } },
  reviews: {
    orderBy: { reviewedAt: 'desc' as const },
    include: {
      reviewer: { select: { id: true, fullName: true } },
    },
  },
} satisfies Prisma.AssignmentSubmissionInclude;

async function validateAssignmentAssociations(
  courseId: string,
  moduleId?: string | null,
  lessonId?: string | null,
) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true },
  });
  if (!course) {
    throw new AppError(404, 'Course not found', 'COURSE_NOT_FOUND');
  }

  if (moduleId) {
    const mod = await prisma.courseModule.findFirst({
      where: { id: moduleId, courseId },
      select: { id: true },
    });
    if (!mod) {
      throw new AppError(
        400,
        'Selected module does not belong to the selected course',
        'MODULE_COURSE_MISMATCH',
      );
    }
  }

  if (lessonId) {
    const lesson = await prisma.lesson.findFirst({
      where: {
        id: lessonId,
        module: {
          courseId,
          ...(moduleId ? { id: moduleId } : {}),
        },
      },
      select: { id: true },
    });
    if (!lesson) {
      throw new AppError(
        400,
        'Selected lesson does not belong to the selected course/module',
        'LESSON_COURSE_MISMATCH',
      );
    }
  }
}

export async function listAdminTasks(filters: {
  search?: string;
  trackId?: string;
  courseId?: string;
  moduleId?: string;
  status?: AssignmentStatus;
  dueFilter?: 'upcoming' | 'overdue' | 'none';
}): Promise<AdminAssignmentDTO[]> {
  const now = new Date();
  const where: Prisma.AssignmentWhereInput = {};
  if (filters.courseId) where.courseId = filters.courseId;
  if (filters.moduleId) where.moduleId = filters.moduleId;
  if (filters.status) where.status = filters.status;
  if (filters.trackId) where.course = { trackId: filters.trackId };
  if (filters.search?.trim()) {
    where.title = { contains: filters.search.trim(), mode: 'insensitive' };
  }
  if (filters.dueFilter === 'upcoming') {
    where.dueDate = { gte: now };
  } else if (filters.dueFilter === 'overdue') {
    where.dueDate = { lt: now };
  } else if (filters.dueFilter === 'none') {
    where.dueDate = null;
  }

  const rows = await prisma.assignment.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    include: assignmentInclude,
  });

  return rows.map((r) => serializeAdminAssignment(r));
}

export async function createAdminTask(
  input: CreateAssignmentTaskInput,
): Promise<AdminAssignmentDTO> {
  await validateAssignmentAssociations(input.courseId, input.moduleId, input.lessonId);

  const created = await prisma.assignment.create({
    data: {
      courseId: input.courseId,
      moduleId: input.moduleId ?? null,
      lessonId: input.lessonId ?? null,
      title: input.title.trim(),
      description: input.description.trim(),
      instructions: input.instructions?.trim() ?? '',
      submissionType: input.submissionType,
      totalMarks: input.totalMarks,
      passingMarks: input.passingMarks,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      allowLateSubmission: input.allowLateSubmission ?? false,
      allowResubmission: input.allowResubmission ?? true,
      maxSubmissions: input.maxSubmissions ?? 3,
      status: AssignmentStatus.DRAFT,
      ...(input.attachments && input.attachments.length > 0
        ? {
            attachments: {
              create: input.attachments.map((a) => ({
                fileName: a.fileName,
                fileUrl: a.fileUrl,
                fileType: a.fileType,
                fileSize: a.fileSize,
              })),
            },
          }
        : {}),
    },
    include: assignmentInclude,
  });

  return serializeAdminAssignment(created);
}

export async function getAdminTaskById(id: string): Promise<AdminAssignmentDTO> {
  const row = await prisma.assignment.findUnique({
    where: { id },
    include: assignmentInclude,
  });
  if (!row) {
    throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
  }
  return serializeAdminAssignment(row);
}

export async function updateAdminTask(
  id: string,
  input: UpdateAssignmentTaskInput,
): Promise<AdminAssignmentDTO> {
  const existing = await prisma.assignment.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
  }

  const nextCourseId = input.courseId ?? existing.courseId;
  const nextModuleId = input.moduleId !== undefined ? input.moduleId : existing.moduleId;
  const nextLessonId = input.lessonId !== undefined ? input.lessonId : existing.lessonId;
  await validateAssignmentAssociations(nextCourseId, nextModuleId, nextLessonId);

  const nextTotal = input.totalMarks ?? existing.totalMarks;
  const nextPassing = input.passingMarks ?? existing.passingMarks;
  if (nextPassing > nextTotal) {
    throw new AppError(400, 'Passing marks cannot exceed total marks', 'INVALID_PASSING_MARKS');
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (input.attachments !== undefined) {
      await tx.assignmentAttachment.deleteMany({ where: { assignmentId: id } });
    }

    return tx.assignment.update({
      where: { id },
      data: {
        courseId: nextCourseId,
        moduleId: nextModuleId,
        lessonId: nextLessonId,
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description.trim() } : {}),
        ...(input.instructions !== undefined ? { instructions: input.instructions.trim() } : {}),
        ...(input.submissionType !== undefined ? { submissionType: input.submissionType } : {}),
        totalMarks: nextTotal,
        passingMarks: nextPassing,
        ...(input.dueDate !== undefined
          ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
          : {}),
        ...(input.allowLateSubmission !== undefined
          ? { allowLateSubmission: input.allowLateSubmission }
          : {}),
        ...(input.allowResubmission !== undefined
          ? { allowResubmission: input.allowResubmission }
          : {}),
        ...(input.maxSubmissions !== undefined ? { maxSubmissions: input.maxSubmissions } : {}),
        ...(input.attachments !== undefined && input.attachments.length > 0
          ? {
              attachments: {
                create: input.attachments.map((a) => ({
                  fileName: a.fileName,
                  fileUrl: a.fileUrl,
                  fileType: a.fileType,
                  fileSize: a.fileSize,
                })),
              },
            }
          : {}),
      },
      include: assignmentInclude,
    });
  });

  return serializeAdminAssignment(updated);
}

export async function deleteAdminTask(id: string): Promise<void> {
  const existing = await prisma.assignment.findUnique({
    where: { id },
    include: {
      submissions: {
        include: { files: { select: { storageKey: true } } },
      },
    },
  });
  if (!existing) {
    throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
  }

  const keys = existing.submissions.flatMap((s) => s.files.map((f) => f.storageKey));
  await prisma.assignment.delete({ where: { id } });
  await Promise.all(keys.map((k) => storageService.deleteFile(k)));
}

export async function publishAdminTask(id: string): Promise<AdminAssignmentDTO> {
  const existing = await prisma.assignment.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
  }

  if (!existing.title.trim() || !existing.description.trim() || !existing.instructions.trim()) {
    throw new AppError(
      400,
      'Title, description, and instructions are required before publishing an assignment',
      'ASSIGNMENT_PUBLISH_REQUIREMENT',
    );
  }
  if (existing.totalMarks <= 0 || existing.passingMarks > existing.totalMarks) {
    throw new AppError(400, 'Invalid marks configuration', 'ASSIGNMENT_PUBLISH_REQUIREMENT');
  }

  const updated = await prisma.assignment.update({
    where: { id },
    data: { status: AssignmentStatus.PUBLISHED },
    include: assignmentInclude,
  });

  return serializeAdminAssignment(updated);
}

export async function archiveAdminTask(id: string): Promise<AdminAssignmentDTO> {
  const existing = await prisma.assignment.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
  }

  const updated = await prisma.assignment.update({
    where: { id },
    data: { status: AssignmentStatus.ARCHIVED },
    include: assignmentInclude,
  });

  return serializeAdminAssignment(updated);
}

// --- Admin Submission Review ---

export async function listTaskSubmissions(
  assignmentId: string,
  filters: { status?: SubmissionStatus; studentId?: string; batchId?: string },
): Promise<AssignmentSubmissionDTO[]> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    select: { id: true },
  });
  if (!assignment) {
    throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
  }

  const where: Prisma.AssignmentSubmissionWhereInput = {
    assignmentId,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.studentId ? { studentId: filters.studentId } : {}),
    ...(filters.batchId
      ? {
          student: {
            trackAssignments: {
              some: { batchId: filters.batchId, isCurrent: true },
            },
          },
        }
      : {}),
  };

  const rows = await prisma.assignmentSubmission.findMany({
    where,
    orderBy: [{ submittedAt: 'desc' }, { submissionNumber: 'desc' }],
    include: submissionInclude,
  });

  return rows.map((r) => serializeSubmission(r));
}

export async function getAdminSubmissionById(
  submissionId: string,
): Promise<{ submission: AssignmentSubmissionDTO; assignment: AdminAssignmentDTO }> {
  const sub = await prisma.assignmentSubmission.findUnique({
    where: { id: submissionId },
    include: {
      ...submissionInclude,
      assignment: { include: assignmentInclude },
    },
  });

  if (!sub) {
    throw new AppError(404, 'Submission not found', 'SUBMISSION_NOT_FOUND');
  }

  return {
    submission: serializeSubmission(sub),
    assignment: serializeAdminAssignment(sub.assignment),
  };
}

export async function reviewSubmission(
  submissionId: string,
  reviewerId: string,
  input: CreateAssignmentReviewInput,
): Promise<AssignmentSubmissionDTO> {
  const sub = await prisma.assignmentSubmission.findUnique({
    where: { id: submissionId },
    include: { assignment: { select: { totalMarks: true } } },
  });

  if (!sub) {
    throw new AppError(404, 'Submission not found', 'SUBMISSION_NOT_FOUND');
  }

  if (input.obtainedMarks < 0 || input.obtainedMarks > sub.assignment.totalMarks) {
    throw new AppError(
      400,
      `Obtained marks must be between 0 and ${sub.assignment.totalMarks}`,
      'INVALID_MARKS',
    );
  }

  const nextStatus: SubmissionStatus =
    input.reviewStatus === ReviewStatus.APPROVED
      ? SubmissionStatus.REVIEWED
      : SubmissionStatus.RETURNED;

  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    await tx.assignmentReview.create({
      data: {
        submissionId,
        reviewerId,
        obtainedMarks: input.obtainedMarks,
        feedback: input.feedback.trim(),
        reviewStatus: input.reviewStatus,
        reviewedAt: now,
      },
    });

    return tx.assignmentSubmission.update({
      where: { id: submissionId },
      data: {
        status: nextStatus,
        reviewedAt: now,
      },
      include: submissionInclude,
    });
  });

  return serializeSubmission(updated);
}

export async function getSubmissionFileForAdmin(fileId: string) {
  const file = await prisma.submissionFile.findUnique({
    where: { id: fileId },
  });
  if (!file) {
    throw new AppError(404, 'File not found', 'FILE_NOT_FOUND');
  }

  if (storageService.providerName === 'r2') {
    const downloadUrl = await storageService.createPresignedDownloadUrl({
      objectKey: file.storageKey,
      fileName: file.fileName,
      contentType: file.fileType,
      expiresInSeconds: PRESIGNED_DOWNLOAD_EXPIRY_SECONDS,
    });
    return {
      mode: 'r2' as const,
      file,
      downloadUrl,
      expiresInSeconds: PRESIGNED_DOWNLOAD_EXPIRY_SECONDS,
    };
  }

  return {
    mode: 'local' as const,
    file,
    filePath: storageService.resolveFilePath(file.storageKey),
  };
}
