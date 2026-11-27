import crypto from 'node:crypto';
import { AssignmentStatus, CourseStatus, Prisma, SubmissionStatus } from '@prisma/client';
import jwt from 'jsonwebtoken';
import type {
  AssignmentSubmissionDTO,
  CreateSubmissionInput,
  StudentAssignmentDTO,
} from '@sr-learn/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import {
  ALLOWED_MIMES_BY_EXT,
  MAX_FILES_PER_SUBMISSION,
  MAX_UPLOAD_BYTES,
  PRESIGNED_DOWNLOAD_EXPIRY_SECONDS,
  PRESIGNED_UPLOAD_EXPIRY_SECONDS,
  storageService,
  validateFileContent,
  validateSubmissionFileSpec,
  type StoredFileResult,
} from '../../services/storage.service.js';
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

export interface AuthorizeUploadFileInput {
  fileName: string;
  fileType: string;
  fileSize: number;
}

interface UploadAuthFileClaim {
  objectKey: string;
  fileName: string;
  ext: string;
  expectedMime: string;
  expectedSize: number;
}

interface UploadAuthTokenPayload {
  purpose: 'SUBMISSION_UPLOAD_AUTH';
  studentId: string;
  assignmentId: string;
  files: UploadAuthFileClaim[];
}

const BINARY_SIGNATURE_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.zip']);

async function getAccessibleAssignmentForSubmission(
  studentId: string,
  assignmentId: string,
  now: Date,
) {
  const trackId = await getStudentTrackId(studentId);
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

  return { assignment, isOverdue };
}

function validateSubmissionTypeRequirements(
  submissionType: string,
  hasText: boolean,
  hasUrl: boolean,
  hasFiles: boolean,
): void {
  if (submissionType === 'TEXT' && !hasText) {
    throw new AppError(400, 'Text content is required for this assignment', 'INVALID_SUBMISSION');
  }
  if (submissionType === 'LINK' && !hasUrl) {
    throw new AppError(400, 'External URL is required for this assignment', 'INVALID_SUBMISSION');
  }
  if (submissionType === 'FILE' && !hasFiles) {
    throw new AppError(400, 'At least one file upload is required', 'INVALID_SUBMISSION');
  }
  if (submissionType === 'TEXT_AND_FILE' && (!hasText || !hasFiles)) {
    throw new AppError(
      400,
      'Both text content and at least one file are required',
      'INVALID_SUBMISSION',
    );
  }
  if (submissionType === 'FILE_AND_LINK' && (!hasFiles || !hasUrl)) {
    throw new AppError(
      400,
      'Both at least one file and an external URL are required',
      'INVALID_SUBMISSION',
    );
  }
}

export async function authorizeStudentAssignmentUploads(
  studentId: string,
  assignmentId: string,
  filesInput: AuthorizeUploadFileInput[],
) {
  if (filesInput.length === 0) {
    throw new AppError(400, 'At least one file specification is required', 'INVALID_SUBMISSION');
  }
  if (filesInput.length > MAX_FILES_PER_SUBMISSION) {
    throw new AppError(
      400,
      `Maximum ${MAX_FILES_PER_SUBMISSION} files allowed per submission`,
      'TOO_MANY_FILES',
    );
  }

  const now = new Date();
  const { assignment } = await getAccessibleAssignmentForSubmission(studentId, assignmentId, now);

  const existingCount = await prisma.assignmentSubmission.count({
    where: { assignmentId, studentId },
  });
  if (existingCount >= 1 && !assignment.allowResubmission) {
    throw new AppError(
      400,
      'Resubmissions are not allowed for this assignment',
      'RESUBMISSION_NOT_ALLOWED',
    );
  }
  if (existingCount >= assignment.maxSubmissions) {
    throw new AppError(
      400,
      `Maximum submissions (${assignment.maxSubmissions}) reached for this assignment`,
      'MAX_SUBMISSIONS_REACHED',
    );
  }

  const claims: UploadAuthFileClaim[] = [];
  const authorizedFiles: Array<{
    fileName: string;
    contentType: string;
    uploadUrl: string;
    requiredHeaders: { 'Content-Type': string };
  }> = [];

  for (const item of filesInput) {
    const { safeFileName, ext, normalizedMime } = validateSubmissionFileSpec(
      item.fileName,
      item.fileType,
      item.fileSize,
    );
    const objectKey = `submissions/${studentId}/${assignmentId}/${crypto.randomUUID()}${ext}`;
    const uploadUrl = await storageService.createPresignedUploadUrl({
      objectKey,
      contentType: normalizedMime,
      contentLength: item.fileSize,
      expiresInSeconds: PRESIGNED_UPLOAD_EXPIRY_SECONDS,
    });

    claims.push({
      objectKey,
      fileName: safeFileName,
      ext,
      expectedMime: normalizedMime,
      expectedSize: item.fileSize,
    });

    authorizedFiles.push({
      fileName: safeFileName,
      contentType: normalizedMime,
      uploadUrl,
      requiredHeaders: {
        'Content-Type': normalizedMime,
      },
    });
  }

  const payload: UploadAuthTokenPayload = {
    purpose: 'SUBMISSION_UPLOAD_AUTH',
    studentId,
    assignmentId,
    files: claims,
  };

  const uploadToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '10m' });

  return {
    uploadToken,
    expiresInSeconds: PRESIGNED_UPLOAD_EXPIRY_SECONDS,
    files: authorizedFiles,
  };
}

async function verifyAndCollectAuthorizedUploads(
  claims: UploadAuthFileClaim[],
): Promise<StoredFileResult[]> {
  const verified: StoredFileResult[] = [];
  const cleanupAll = async () => {
    await Promise.allSettled(claims.map((c) => storageService.deleteFile(c.objectKey)));
  };

  try {
    for (const claim of claims) {
      const head = await storageService.headObject(claim.objectKey);
      if (!head) {
        throw new AppError(
          400,
          `Uploaded file "${claim.fileName}" was not found in storage`,
          'UPLOAD_NOT_FOUND',
        );
      }
      if (head.size <= 0 || head.size > MAX_UPLOAD_BYTES) {
        throw new AppError(400, 'File size exceeds 10 MB limit', 'FILE_TOO_LARGE');
      }

      const effectiveMime = (head.contentType || claim.expectedMime).toLowerCase();
      const allowedMimes = ALLOWED_MIMES_BY_EXT[claim.ext];
      if (allowedMimes && effectiveMime && !allowedMimes.has(effectiveMime)) {
        throw new AppError(
          400,
          `MIME type "${effectiveMime}" does not match file extension "${claim.ext}"`,
          'INVALID_MIME_TYPE',
        );
      }

      const contentSample = BINARY_SIGNATURE_EXTENSIONS.has(claim.ext)
        ? await storageService.readObjectRange(claim.objectKey, 0, 63)
        : await storageService.readFile(claim.objectKey);

      validateFileContent(claim.ext, effectiveMime, contentSample);

      verified.push({
        fileName: claim.fileName,
        storageKey: claim.objectKey,
        fileType: effectiveMime,
        fileSize: head.size,
      });
    }
    return verified;
  } catch (error) {
    await cleanupAll();
    throw error;
  }
}

export async function completeStudentAssignmentUploads(
  studentId: string,
  assignmentId: string,
  input: CreateSubmissionInput & { uploadToken: string },
): Promise<AssignmentSubmissionDTO> {
  let decoded: UploadAuthTokenPayload;
  try {
    decoded = jwt.verify(input.uploadToken, env.JWT_SECRET) as UploadAuthTokenPayload;
  } catch {
    throw new AppError(400, 'Invalid or expired upload authorization token', 'INVALID_UPLOAD_TOKEN');
  }

  if (
    decoded.purpose !== 'SUBMISSION_UPLOAD_AUTH' ||
    decoded.studentId !== studentId ||
    decoded.assignmentId !== assignmentId ||
    !Array.isArray(decoded.files) ||
    decoded.files.length === 0
  ) {
    throw new AppError(403, 'Upload authorization does not match this student or assignment', 'FORBIDDEN');
  }

  const now = new Date();
  const { assignment, isOverdue } = await getAccessibleAssignmentForSubmission(
    studentId,
    assignmentId,
    now,
  );

  const hasText = Boolean(input.textContent && input.textContent.trim().length > 0);
  const hasUrl = Boolean(input.externalUrl && input.externalUrl.trim().length > 0);
  validateSubmissionTypeRequirements(assignment.submissionType, hasText, hasUrl, true);

  const storedFiles = await verifyAndCollectAuthorizedUploads(decoded.files);

  try {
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
            files: {
              create: storedFiles.map((sf) => ({
                fileName: sf.fileName,
                storageKey: sf.storageKey,
                fileType: sf.fileType,
                fileSize: sf.fileSize,
              })),
            },
          },
          include: studentSubmissionInclude,
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    return serializeSubmission(created);
  } catch (error) {
    await Promise.allSettled(storedFiles.map((sf) => storageService.deleteFile(sf.storageKey)));
    throw error;
  }
}

export async function submitStudentAssignment(
  studentId: string,
  assignmentId: string,
  input: CreateSubmissionInput,
  uploadedFiles: Express.Multer.File[],
): Promise<AssignmentSubmissionDTO> {
  const now = new Date();
  const { assignment, isOverdue } = await getAccessibleAssignmentForSubmission(
    studentId,
    assignmentId,
    now,
  );

  // Validate submission type requirements
  const hasText = Boolean(input.textContent && input.textContent.trim().length > 0);
  const hasUrl = Boolean(input.externalUrl && input.externalUrl.trim().length > 0);
  const hasFiles = uploadedFiles.length > 0;
  validateSubmissionTypeRequirements(assignment.submissionType, hasText, hasUrl, hasFiles);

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
