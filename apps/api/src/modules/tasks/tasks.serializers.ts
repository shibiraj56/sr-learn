import type {
  Assignment,
  AssignmentAttachment,
  AssignmentReview,
  AssignmentSubmission,
  SubmissionFile,
} from '@prisma/client';
import type {
  AdminAssignmentDTO,
  AssignmentAttachmentDTO,
  AssignmentReviewDTO,
  AssignmentSubmissionDTO,
  SubmissionFileDTO,
} from '@sr-learn/shared';

export function serializeAttachment(att: AssignmentAttachment): AssignmentAttachmentDTO {
  return {
    id: att.id,
    assignmentId: att.assignmentId,
    fileName: att.fileName,
    fileUrl: att.fileUrl,
    fileType: att.fileType,
    fileSize: att.fileSize,
    createdAt: att.createdAt.toISOString(),
  };
}

export function serializeSubmissionFile(file: SubmissionFile): SubmissionFileDTO {
  return {
    id: file.id,
    submissionId: file.submissionId,
    fileName: file.fileName,
    fileType: file.fileType,
    fileSize: file.fileSize,
    createdAt: file.createdAt.toISOString(),
  };
}

export function serializeReview(
  review: AssignmentReview & { reviewer?: { id: string; fullName: string } },
): AssignmentReviewDTO {
  return {
    id: review.id,
    submissionId: review.submissionId,
    reviewerId: review.reviewerId,
    ...(review.reviewer ? { reviewerName: review.reviewer.fullName } : {}),
    obtainedMarks: review.obtainedMarks,
    feedback: review.feedback,
    reviewStatus: review.reviewStatus,
    reviewedAt: review.reviewedAt.toISOString(),
    createdAt: review.createdAt.toISOString(),
  };
}

export function serializeSubmission(
  sub: AssignmentSubmission & {
    student?: { id: string; fullName: string; email: string };
    files?: SubmissionFile[];
    reviews?: (AssignmentReview & { reviewer?: { id: string; fullName: string } })[];
  },
): AssignmentSubmissionDTO {
  const serializedReviews = (sub.reviews ?? []).map(serializeReview);
  return {
    id: sub.id,
    assignmentId: sub.assignmentId,
    studentId: sub.studentId,
    ...(sub.student ? { student: sub.student } : {}),
    submissionNumber: sub.submissionNumber,
    textContent: sub.textContent,
    externalUrl: sub.externalUrl,
    status: sub.status,
    submittedAt: sub.submittedAt.toISOString(),
    reviewedAt: sub.reviewedAt ? sub.reviewedAt.toISOString() : null,
    createdAt: sub.createdAt.toISOString(),
    updatedAt: sub.updatedAt.toISOString(),
    files: (sub.files ?? []).map(serializeSubmissionFile),
    reviews: serializedReviews,
    latestReview: serializedReviews[0] ?? null,
  };
}

export function serializeAdminAssignment(
  assignment: Assignment & {
    course?: {
      id: string;
      title: string;
      trackId: string;
      track?: { id: string; name: string };
    };
    module?: { id: string; title: string; weekNumber: number | null } | null;
    lesson?: { id: string; title: string } | null;
    attachments?: AssignmentAttachment[];
    submissions?: Array<{ status: string }>;
    _count?: { submissions: number };
  },
): AdminAssignmentDTO {
  const subs = assignment.submissions ?? [];
  const pendingReviewCount = subs.filter(
    (s) => s.status === 'SUBMITTED' || s.status === 'LATE' || s.status === 'UNDER_REVIEW',
  ).length;
  const reviewedCount = subs.filter(
    (s) => s.status === 'REVIEWED' || s.status === 'RETURNED',
  ).length;

  return {
    id: assignment.id,
    courseId: assignment.courseId,
    moduleId: assignment.moduleId,
    lessonId: assignment.lessonId,
    title: assignment.title,
    description: assignment.description,
    instructions: assignment.instructions,
    submissionType: assignment.submissionType,
    totalMarks: assignment.totalMarks,
    passingMarks: assignment.passingMarks,
    dueDate: assignment.dueDate ? assignment.dueDate.toISOString() : null,
    allowLateSubmission: assignment.allowLateSubmission,
    allowResubmission: assignment.allowResubmission,
    maxSubmissions: assignment.maxSubmissions,
    status: assignment.status,
    createdAt: assignment.createdAt.toISOString(),
    updatedAt: assignment.updatedAt.toISOString(),
    ...(assignment.course ? { course: assignment.course } : {}),
    ...(assignment.module !== undefined ? { module: assignment.module } : {}),
    ...(assignment.lesson !== undefined ? { lesson: assignment.lesson } : {}),
    ...(assignment.attachments
      ? { attachments: assignment.attachments.map(serializeAttachment) }
      : {}),
    ...(assignment._count ? { _count: assignment._count } : {}),
    ...(assignment.submissions !== undefined ? { pendingReviewCount, reviewedCount } : {}),
  };
}
