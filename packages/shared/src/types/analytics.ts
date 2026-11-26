export const DATE_RANGE_PRESETS = [
  'ALL',
  'TODAY',
  'LAST_7_DAYS',
  'LAST_30_DAYS',
  'THIS_MONTH',
  'LAST_MONTH',
  'CUSTOM',
] as const;
export type DateRangePreset = (typeof DATE_RANGE_PRESETS)[number];

export const REPORT_TYPES = [
  'students',
  'batches',
  'tracks',
  'courses',
  'quizzes',
  'assignments',
  'projects',
  'completions',
  'certificates',
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_FORMATS = ['json', 'csv', 'pdf'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

export interface PaginationMetaDTO {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface CentralDashboardKPIsDTO {
  totalStudents: number;
  activeStudents: number;
  upcomingInternships: number;
  activeInternships: number;
  completedInternships: number;
  totalTracks: number;
  publishedCourses: number;
  totalLessons: number;
  totalQuizzes: number;
  totalAssignments: number;
  totalProjects: number;
  certificatesIssued: number;
}

export interface InternshipOverviewAnalyticsDTO {
  activeInternships: number;
  completedInternships: number;
  upcomingInternships: number;
  internshipCompletionRate: number;
  enrolmentByTrack: Array<{
    trackId: string;
    trackName: string;
    studentCount: number;
  }>;
  enrolmentByBatch: Array<{
    batchId: string;
    batchCode: string;
    batchName: string;
    studentCount: number;
  }>;
  upcomingEndDates: Array<{
    studentId: string;
    studentName: string;
    trackName: string | null;
    endDate: string;
  }>;
}

export interface LearningOverviewAnalyticsDTO {
  totalLessonsCompleted: number;
  averageVideoProgress: number;
  videoTelemetryNote: string;
  quizParticipationCount: number;
  averageQuizScore: number;
  assignmentSubmissionRate: number;
  assignmentReviewCompletionRate: number;
  projectCompletionRate: number;
}

export interface StudentPerformanceRowDTO {
  studentId: string;
  fullName: string;
  email: string;
  isActive: boolean;
  internshipStatus: string;
  trackId: string | null;
  trackName: string | null;
  batchId: string | null;
  batchCode: string | null;
  internshipStartDate: string | null;
  internshipEndDate: string | null;
  learningCompletionPercentage: number;
  averageQuizPercentage: number;
  assignmentAverageScore: number;
  projectAverageScore: number;
  approvedAssignments: number;
  approvedProjectMilestones: number;
  pendingReviews: number;
  completionStatus: string;
  certificateStatus: string;
}

export interface StudentPerformanceProfileDTO extends StudentPerformanceRowDTO {
  completedLessons: number;
  totalPublishedLessons: number;
  averageVideoProgress: number;
  quizAttemptsCount: number;
  passedQuizzesCount: number;
  totalQuizzesCount: number;
  assignmentSubmissionsCount: number;
  totalAssignmentsCount: number;
  assignedProjectsCount: number;
  completedProjectsCount: number;
  methodologyNotes: string[];
}

export interface TrackAnalyticsRowDTO {
  trackId: string;
  trackName: string;
  isActive: boolean;
  totalEnrolled: number;
  activeStudents: number;
  completedStudents: number;
  completionPercentage: number;
  averageCourseProgress: number;
  averageQuizPerformance: number;
  assignmentSubmissionRate: number;
  projectCompletionRate: number;
  certificatesIssued: number;
}

export interface BatchAnalyticsRowDTO {
  batchId: string;
  code: string;
  name: string;
  trackId: string;
  trackName: string;
  status: string;
  startDate: string;
  endDate: string;
  totalStudents: number;
  averageCourseProgress: number;
  averageQuizPerformance: number;
  pendingWorkCount: number;
  completedInternships: number;
  certificatesIssued: number;
}

export interface CourseAnalyticsRowDTO {
  courseId: string;
  title: string;
  trackName: string;
  status: string;
  enrolledStudents: number;
  publishedModulesCount: number;
  publishedLessonsCount: number;
  averageLearningProgress: number;
  averageVideoEngagement: number;
  quizAttemptsCount: number;
  averageQuizScore: number;
  assignmentSubmissionsCount: number;
}

export interface LessonEngagementRowDTO {
  lessonId: string;
  title: string;
  moduleTitle: string;
  lessonType: string;
  openedCount: number;
  startedCount: number;
  completedCount: number;
  averageObservedProgress: number;
  completionPercentage: number;
}

export interface CourseDetailAnalyticsDTO {
  course: CourseAnalyticsRowDTO;
  lessons: LessonEngagementRowDTO[];
  telemetryNote: string;
}

export interface CompletionCertificateAnalyticsDTO {
  eligibleStudents: number;
  pendingApprovals: number;
  approvedCompletions: number;
  rejectedCompletions: number;
  notEligibleStudents: number;
  certificatesIssued: number;
  certificatesRevoked: number;
  certificatesReissued: number;
}
