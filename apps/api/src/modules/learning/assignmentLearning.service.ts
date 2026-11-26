import { AssignmentStatus, CourseStatus, Prisma, SubmissionStatus } from '@prisma/client';
import type {
  AssignmentSubmissionDTO,
  CreateSubmissionInput,
  StudentAssignmentDTO,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { storageService, type StoredFileResult } from '../../services/storage.service.js';
import { AppError } from '../../utils/appError.js';
import { serializeAttachment, serializeSubmission } from '../tasks/tasks.serializers.js';

async function getStudentTrackId(studentId: string): Promise<string> {
  const assignment = await prisma.studentTrackAssignment.findFirst({
    where: { studentId, isCurrent: true },
    select: { trackId: true },
  });
  if (!assignment) {
    throw new AppError(
      404,
      'No internship track is currently assigned to your account',
      'NO_TRACK_ASSIGNED',
    );
  }
  return assignment.trackId;
}

const studentSubmissionInclude = {
  files: { orderBy: { createdAt: 'asc' as const } },
  reviews: {
    orderBy: { reviewedAt: 'desc' as const },
    include: {
      reviewer: { select: { id: true, fullName: true } },
    },
  },
} satisfies Prisma.AssignmentSubmissionInclude;

function buildStudentAssignmentDTO(
  row: {
    id: string;
    title: string;
    description: string;
    instructions: string;
    submissionType: StudentAssignmentDTO['submissionType'];
    totalMarks: number;
    passingMarks: number;
    dueDate: Date | null;
    allowLateSubmission: boolean;
    allowResubmission: boolean;
    maxSubmissions: number;
    course: { id: string; title: string };
    module: { id: string; title: string; weekNumber: number | null } | null;
    lesson: { id: string; title: string } | null;
    attachments: Parameters<typeof serializeAttachment>[0][];
    submissions: Parameters<typeof serializeSubmission>[0][];
  },
  now: Date,
): StudentAssignmentDTO {
  const serializedSubs = row.submissions.map(serializeSubmission);
  const submissionsUsed = serializedSubs.length;
  const isOverdue = Boolean(row.dueDate && now.getTime() > row.dueDate.getTime());

  const withinDeadline = !isOverdue || row.allowLateSubmission;
  const withinResubmitLimit =
    submissionsUsed === 0 || (row.allowResubmission && submissionsUsed < row.maxSubmissions);

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    instructions: row.instructions,
    submissionType: row.submissionType,
    totalMarks: row.totalMarks,
    passingMarks: row.passingMarks,
    dueDate: row.dueDate ? row.dueDate.toISOString() : null,
    allowLateSubmission: row.allowLateSubmission,
    allowResubmission: row.allowResubmission,
    maxSubmissions: row.maxSubmissions,
    course: row.course,
    module: row.module,
    lesson: row.lesson,
    attachments: row.attachments.map(serializeAttachment),
    submissions: serializedSubs,
    submissionsUsed,
    latestSubmission: serializedSubs[0] ?? null,
    canSubmit: withinDeadline && withinResubmitLimit,
    isOverdue,
  };
}

export async function listStudentAssignments(studentId: string): Promise<StudentAssignmentDTO[]> {
  const trackId = await getStudentTrackId(studentId);
  const now = new Date();

  const rows = await prisma.assignment.findMany({
    where: {
      status: AssignmentStatus.PUBLISHED,
      course: {
        trackId,
        status: CourseStatus.PUBLISHED,
      },
      OR: [{ moduleId: null }, { module: { isPublished: true } }],
      AND: [{ OR: [{ lessonId: null }, { lesson: { isPublished: true } }] }],
    },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    include: {
      course: { select: { id: true, title: true } },
      module: { select: { id: true, title: true, weekNumber: true } },
      lesson: { select: { id: true, title: true } },
      attachments: { orderBy: { createdAt: 'asc' } },
      submissions: {
        where: { studentId },
        orderBy: { submissionNumber: 'desc' },
        include: studentSubmissionInclude,
      },
    },
  });

  return rows.map((r) => buildStudentAssignmentDTO(r, now));
}

export async function getStudentAssignmentDetail(
  studentId: string,
  assignmentId: string,
): Promise<StudentAssignmentDTO> {
  const trackId = await getStudentTrackId(studentId);
  const now = new Date();

  const row = await prisma.assignment.findFirst({
    where: {
      id: assignmentId,
      status: AssignmentStatus.PUBLISHED,
      course: {
        trackId,
        status: CourseStatus.PUBLISHED,
      },
      OR: [{ moduleId: null }, { module: { isPublished: true } }],
      AND: [{ OR: [{ lessonId: null }, { lesson: { isPublished: true } }] }],
    },
    include: {
      course: { select: { id: true, title: true } },
      module: { select: { id: true, title: true, weekNumber: true } },
      lesson: { select: { id: true, title: true } },
      attachments: { orderBy: { createdAt: 'asc' } },
      submissions: {
        where: { studentId },
        orderBy: { submissionNumber: 'desc' },
        include: studentSubmissionInclude,
      },
    },
  });

  if (!row) {
    throw new AppError(404, 'Assignment not found or not accessible', 'ASSIGNMENT_NOT_ACCESSIBLE');
  }

  return buildStudentAssignmentDTO(row, now);
}

export async function submitStudentAssignment(
  studentId: string,
  assignmentId: string,
  input: CreateSubmissionInput,
  uploadedFiles: Express.Multer.File[],
): Promise<AssignmentSubmissionDTO> {
  const trackId = await getStudentTrackId(studentId);
  const now = new Date();

  const assignment = await prisma.assignment.findFirst({
    where: {
      id: assignmentId,
      status: AssignmentStatus.PUBLISHED,
      course: {
        trackId,
        status: CourseStatus.PUBLISHED,
      },
      OR: [{ moduleId: null }, { module: { isPublished: true } }],
      AND: [{ OR: [{ lessonId: null }, { lesson: { isPublished: true } }] }],
    },
  });

  if (!assignment) {
    throw new AppError(404, 'Assignment not found or not accessible', 'ASSIGNMENT_NOT_ACCESSIBLE');
  }

  const isOverdue = Boolean(assignment.dueDate && now.getTime() > assignment.dueDate.getTime());
  if (isOverdue && !assignment.allowLateSubmission) {
    throw new AppError(400, 'The deadline for this assignment has passed', 'DEADLINE_PASSED');
  }

  // Validate submission type requirements
  const hasText = Boolean(input.textContent && input.textContent.trim().length > 0);
  const hasUrl = Boolean(input.externalUrl && input.externalUrl.trim().length > 0);
  const hasFiles = uploadedFiles.length > 0;

  if (assignment.submissionType === 'TEXT' && !hasText) {
    throw new AppError(400, 'Text content is required for this assignment', 'INVALID_SUBMISSION');
  }
  if (assignment.submissionType === 'LINK' && !hasUrl) {
    throw new AppError(400, 'External URL is required for this assignment', 'INVALID_SUBMISSION');
  }
  if (assignment.submissionType === 'FILE' && !hasFiles) {
    throw new AppError(400, 'At least one file upload is required', 'INVALID_SUBMISSION');
  }
  if (assignment.submissionType === 'TEXT_AND_FILE' && (!hasText || !hasFiles)) {
    throw new AppError(
      400,
      'Both text content and at least one file are required',
      'INVALID_SUBMISSION',
    );
  }
  if (assignment.submissionType === 'FILE_AND_LINK' && (!hasFiles || !hasUrl)) {
    throw new AppError(
      400,
      'Both at least one file and an external URL are required',
      'INVALID_SUBMISSION',
    );
  }

  // Persist files to storage abstraction first, clean up on transaction failure
  const storedFiles: StoredFileResult[] = [];
  try {
    for (const file of uploadedFiles) {
      storedFiles.push(await storageService.saveFile(file));
    }

    const created = await prisma.$transaction(
      async (tx) => {
        const existingSubs = await tx.assignmentSubmission.findMany({
          where: { assignmentId, studentId },
          orderBy: { submissionNumber: 'desc' },
          select: { id: true, submissionNumber: true },
        });

        if (existingSubs.length >= 1 && !assignment.allowResubmission) {
          throw new AppError(
            400,
            'Resubmissions are not allowed for this assignment',
            'RESUBMISSION_NOT_ALLOWED',
          );
        }

        if (existingSubs.length >= assignment.maxSubmissions) {
          throw new AppError(
            400,
            `Maximum submissions (${assignment.maxSubmissions}) reached for this assignment`,
            'MAX_SUBMISSIONS_REACHED',
          );
        }

        const nextSubmissionNumber = (existingSubs[0]?.submissionNumber ?? 0) + 1;
        const status: SubmissionStatus = isOverdue
          ? SubmissionStatus.LATE
          : SubmissionStatus.SUBMITTED;

        return tx.assignmentSubmission.create({
          data: {
            assignmentId,
            studentId,
            submissionNumber: nextSubmissionNumber,
            textContent: input.textContent ?? null,
            externalUrl: input.externalUrl ?? null,
            status,
            submittedAt: now,
            ...(storedFiles.length > 0
              ? {
                  files: {
                    create: storedFiles.map((sf) => ({
                      fileName: sf.fileName,
                      storageKey: sf.storageKey,
                      fileType: sf.fileType,
                      fileSize: sf.fileSize,
                    })),
                  },
                }
              : {}),
          },
          include: studentSubmissionInclude,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    return serializeSubmission(created);
  } catch (error) {
    await Promise.all(storedFiles.map((sf) => storageService.deleteFile(sf.storageKey)));
    throw error;
  }
}

export async function listStudentAssignmentSubmissions(
  studentId: string,
  assignmentId: string,
): Promise<AssignmentSubmissionDTO[]> {
  await getStudentAssignmentDetail(studentId, assignmentId);

  const rows = await prisma.assignmentSubmission.findMany({
    where: { studentId, assignmentId },
    orderBy: { submissionNumber: 'desc' },
    include: studentSubmissionInclude,
  });

  return rows.map(serializeSubmission);
}

export async function getStudentSubmissionById(
  studentId: string,
  submissionId: string,
): Promise<AssignmentSubmissionDTO> {
  const row = await prisma.assignmentSubmission.findFirst({
    where: { id: submissionId, studentId },
    include: studentSubmissionInclude,
  });

  if (!row) {
    throw new AppError(404, 'Submission not found', 'SUBMISSION_NOT_FOUND');
  }

  return serializeSubmission(row);
}

export async function getSubmissionFileForStudent(studentId: string, fileId: string) {
  const file = await prisma.submissionFile.findFirst({
    where: {
      id: fileId,
      submission: { studentId },
    },
  });

  if (!file) {
    throw new AppError(404, 'File not found or not accessible', 'FILE_NOT_FOUND');
  }

  return {
    file,
    filePath: storageService.resolveFilePath(file.storageKey),
  };
}
