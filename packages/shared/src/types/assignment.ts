export const ASSIGNMENT_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const SUBMISSION_TYPES = ['TEXT', 'FILE', 'LINK', 'TEXT_AND_FILE', 'FILE_AND_LINK'] as const;
export type SubmissionType = (typeof SUBMISSION_TYPES)[number];

export const SUBMISSION_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'REVIEWED',
  'RETURNED',
  'LATE',
] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const REVIEW_STATUSES = ['APPROVED', 'NEEDS_IMPROVEMENT', 'RESUBMIT'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export interface AssignmentAttachmentDTO {
  id: string;
  assignmentId: string;
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
}

export interface SubmissionFileDTO {
  id: string;
  submissionId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  createdAt: string;
}

export interface AssignmentReviewDTO {
  id: string;
  submissionId: string;
  reviewerId: string;
  reviewerName?: string;
  obtainedMarks: number;
  feedback: string;
  reviewStatus: ReviewStatus;
  reviewedAt: string;
  createdAt: string;
}

export interface AssignmentSubmissionDTO {
  id: string;
  assignmentId: string;
  studentId: string;
  student?: {
    id: string;
    fullName: string;
    email: string;
  };
  submissionNumber: number;
  textContent: string | null;
  externalUrl: string | null;
  status: SubmissionStatus;
  submittedAt: string;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
  files: SubmissionFileDTO[];
  reviews: AssignmentReviewDTO[];
  latestReview: AssignmentReviewDTO | null;
}

export interface AdminAssignmentDTO {
  id: string;
  courseId: string;
  moduleId: string | null;
  lessonId: string | null;
  title: string;
  description: string;
  instructions: string;
  submissionType: SubmissionType;
  totalMarks: number;
  passingMarks: number;
  dueDate: string | null;
  allowLateSubmission: boolean;
  allowResubmission: boolean;
  maxSubmissions: number;
  status: AssignmentStatus;
  createdAt: string;
  updatedAt: string;
  course?: {
    id: string;
    title: string;
    trackId: string;
    track?: {
      id: string;
      name: string;
    };
  };
  module?: {
    id: string;
    title: string;
    weekNumber: number | null;
  } | null;
  lesson?: {
    id: string;
    title: string;
  } | null;
  attachments?: AssignmentAttachmentDTO[];
  _count?: {
    submissions: number;
  };
  pendingReviewCount?: number;
  reviewedCount?: number;
}

export interface StudentAssignmentDTO {
  id: string;
  title: string;
  description: string;
  instructions: string;
  submissionType: SubmissionType;
  totalMarks: number;
  passingMarks: number;
  dueDate: string | null;
  allowLateSubmission: boolean;
  allowResubmission: boolean;
  maxSubmissions: number;
  course: {
    id: string;
    title: string;
  };
  module: {
    id: string;
    title: string;
    weekNumber: number | null;
  } | null;
  lesson: {
    id: string;
    title: string;
  } | null;
  attachments: AssignmentAttachmentDTO[];
  submissions: AssignmentSubmissionDTO[];
  submissionsUsed: number;
  latestSubmission: AssignmentSubmissionDTO | null;
  canSubmit: boolean;
  isOverdue: boolean;
}

export interface AssignmentAnalyticsOverview {
  totalAssignments: number;
  publishedAssignments: number;
  totalSubmissions: number;
  pendingReviews: number;
  reviewedSubmissions: number;
  lateSubmissions: number;
  averageMarksPercentage: number;
  passPercentage: number;
}

export interface AssignmentAnalyticsItem {
  assignmentId: string;
  title: string;
  courseId: string;
  courseTitle: string;
  trackId: string;
  trackName: string;
  totalMarks: number;
  passingMarks: number;
  assignedStudentCount: number;
  submissionCount: number;
  pendingCount: number;
  reviewedCount: number;
  lateCount: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
}

export interface StudentAssignmentAnalyticsItem {
  assignmentId: string;
  title: string;
  courseTitle: string;
  totalMarks: number;
  passingMarks: number;
  submissionsUsed: number;
  latestStatus: SubmissionStatus | 'NOT_SUBMITTED';
  obtainedMarks: number | null;
  reviewStatus: ReviewStatus | null;
  passed: boolean | null;
  latestSubmittedAt: string | null;
}

export interface StudentAssignmentAnalyticsReport {
  student: {
    id: string;
    fullName: string;
    email: string;
  };
  summary: {
    totalAssignedTasks: number;
    submittedTasks: number;
    pendingTasks: number;
    reviewedTasks: number;
    averageScorePercentage: number;
  };
  assignments: StudentAssignmentAnalyticsItem[];
}
