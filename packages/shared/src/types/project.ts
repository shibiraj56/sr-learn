export const PROJECT_DIFFICULTIES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const;
export type ProjectDifficulty = (typeof PROJECT_DIFFICULTIES)[number];

export const PROJECT_TYPES = ['INDIVIDUAL', 'GROUP'] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const PROJECT_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const PROJECT_ASSIGNMENT_STATUSES = [
  'NOT_STARTED',
  'IN_PROGRESS',
  'SUBMITTED',
  'UNDER_REVIEW',
  'COMPLETED',
  'NEEDS_REVISION',
] as const;
export type ProjectAssignmentStatus = (typeof PROJECT_ASSIGNMENT_STATUSES)[number];

export const MILESTONE_STATUSES = ['DRAFT', 'PUBLISHED'] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const MILESTONE_SUBMISSION_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'NEEDS_REVISION',
] as const;
export type MilestoneSubmissionStatus = (typeof MILESTONE_SUBMISSION_STATUSES)[number];

export const PROJECT_REVIEW_STATUSES = ['APPROVED', 'NEEDS_REVISION'] as const;
export type ProjectReviewStatus = (typeof PROJECT_REVIEW_STATUSES)[number];

export interface ProjectMilestoneDTO {
  id: string;
  projectId: string;
  title: string;
  description: string;
  instructions: string;
  order: number;
  totalMarks: number;
  dueDate: string | null;
  isRequired: boolean;
  status: MilestoneStatus;
  createdAt: string;
  updatedAt: string;
  submissionCount?: number;
}

export interface ProjectReviewDTO {
  id: string;
  milestoneSubmissionId: string;
  reviewerId: string;
  reviewerName: string | null;
  obtainedMarks: number;
  feedback: string;
  reviewStatus: ProjectReviewStatus;
  reviewedAt: string;
  createdAt: string;
}

export interface MilestoneSubmissionDTO {
  id: string;
  milestoneId: string;
  milestoneTitle: string;
  milestoneTotalMarks: number;
  projectAssignmentId: string;
  submittedById: string;
  submittedByName: string;
  submittedByEmail: string;
  submissionNumber: number;
  description: string;
  githubUrl: string | null;
  deploymentUrl: string | null;
  documentUrl: string | null;
  status: MilestoneSubmissionStatus;
  submittedAt: string;
  createdAt: string;
  updatedAt: string;
  reviews: ProjectReviewDTO[];
  latestReview: ProjectReviewDTO | null;
}

export interface ProjectMemberDTO {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  role: string;
  joinedAt: string;
}

export interface ProjectAssignmentProgressDTO {
  completedMilestones: number;
  requiredMilestones: number;
  approvedRequiredMilestones: number;
  totalMilestones: number;
  remainingMilestones: number;
  progressPercentage: number;
  obtainedMarks: number;
  totalProjectMarks: number;
  passingMarks: number;
  passed: boolean | null;
}

export interface ProjectAssignmentDTO {
  id: string;
  projectId: string;
  projectTitle: string;
  studentId: string | null;
  studentName: string | null;
  studentEmail: string | null;
  batchId: string | null;
  batchName: string | null;
  batchCode: string | null;
  assignedBy: string;
  assignedByName: string;
  assignedAt: string;
  startedAt: string | null;
  dueDate: string | null;
  status: ProjectAssignmentStatus;
  isActive: boolean;
  reassignedFromId: string | null;
  members: ProjectMemberDTO[];
  progress: ProjectAssignmentProgressDTO;
  pendingReviewCount: number;
  submissionsCount: number;
  submissions?: MilestoneSubmissionDTO[];
}

export interface AdminProjectDTO {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  objectives: string;
  requirements: string;
  technicalRequirements: string;
  technologyStack: string;
  difficultyLevel: ProjectDifficulty;
  projectType: ProjectType;
  trackId: string | null;
  trackName: string | null;
  courseId: string | null;
  courseTitle: string | null;
  totalMarks: number;
  passingMarks: number;
  estimatedDurationDays: number;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  milestoneCount: number;
  publishedMilestoneCount: number;
  assignedCount: number;
  completedCount: number;
  completionRate: number;
  milestones?: ProjectMilestoneDTO[];
}

export interface StudentMilestoneWorkspaceDTO {
  milestone: ProjectMilestoneDTO;
  submissions: MilestoneSubmissionDTO[];
  latestSubmission: MilestoneSubmissionDTO | null;
  isApproved: boolean;
  canSubmit: boolean;
}

export interface StudentProjectSummaryDTO {
  assignmentId: string;
  projectId: string;
  title: string;
  slug: string;
  shortDescription: string;
  difficultyLevel: ProjectDifficulty;
  projectType: ProjectType;
  trackName: string | null;
  courseTitle: string | null;
  totalMarks: number;
  passingMarks: number;
  estimatedDurationDays: number;
  assignedAt: string;
  startedAt: string | null;
  dueDate: string | null;
  status: ProjectAssignmentStatus;
  progress: ProjectAssignmentProgressDTO;
}

export interface StudentProjectDetailDTO {
  assignment: ProjectAssignmentDTO;
  project: AdminProjectDTO;
  milestones: StudentMilestoneWorkspaceDTO[];
}

export interface ProjectAnalyticsOverviewDTO {
  totalProjects: number;
  publishedProjects: number;
  activeAssignments: number;
  completedProjects: number;
  pendingReviews: number;
  averageProjectMarks: number;
  projectCompletionPercentage: number;
}

export interface ProjectLevelAnalyticsDTO {
  projectId: string;
  title: string;
  trackName: string | null;
  courseTitle: string | null;
  difficultyLevel: ProjectDifficulty;
  status: ProjectStatus;
  assignedStudents: number;
  startedProjects: number;
  completedProjects: number;
  needsRevisionCount: number;
  milestoneCompletionRate: number;
  averageProjectScore: number;
}

export interface StudentProjectAnalyticsDTO {
  studentId: string;
  totalAssigned: number;
  completedProjects: number;
  inProgressProjects: number;
  projects: Array<{
    assignmentId: string;
    projectId: string;
    projectTitle: string;
    status: ProjectAssignmentStatus;
    dueDate: string | null;
    assignedAt: string;
    progress: ProjectAssignmentProgressDTO;
    submissions: MilestoneSubmissionDTO[];
  }>;
}
