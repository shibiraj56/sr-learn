export const QUIZ_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type QuizStatus = (typeof QUIZ_STATUSES)[number];

export const QUESTION_TYPES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const ATTEMPT_STATUSES = ['IN_PROGRESS', 'SUBMITTED', 'EXPIRED'] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

export interface AdminQuestionOptionDTO {
  id: string;
  questionId: string;
  optionText: string;
  isCorrect: boolean;
  order: number;
}

export interface AdminQuestionDTO {
  id: string;
  quizId: string;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  explanation: string | null;
  order: number;
  options: AdminQuestionOptionDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminQuizDTO {
  id: string;
  courseId: string;
  moduleId: string | null;
  lessonId: string | null;
  title: string;
  description: string;
  instructions: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showResultsImmediately: boolean;
  allowReview: boolean;
  status: QuizStatus;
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
  questions?: AdminQuestionDTO[];
  _count?: {
    questions: number;
    attempts: number;
  };
  averageScorePercentage?: number;
}

export interface StudentQuestionOptionDTO {
  id: string;
  optionText: string;
  order: number;
}

export interface StudentQuestionDTO {
  id: string;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  order: number;
  options: StudentQuestionOptionDTO[];
}

export interface StudentAttemptSummaryDTO {
  id: string;
  attemptNumber: number;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  passed: boolean;
}

export interface StudentQuizSummaryDTO {
  id: string;
  title: string;
  description: string;
  instructions: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  maxAttempts: number;
  showResultsImmediately: boolean;
  allowReview: boolean;
  questionCount: number;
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
  attempts: StudentAttemptSummaryDTO[];
  attemptsUsed: number;
  inProgressAttemptId: string | null;
  canStartNewAttempt: boolean;
}

export interface StudentQuizAttemptDTO {
  id: string;
  quizId: string;
  quizTitle: string;
  durationMinutes: number;
  totalMarks: number;
  passingMarks: number;
  attemptNumber: number;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
  questions: StudentQuestionDTO[];
  answers: Array<{
    questionId: string;
    selectedOptions: string[];
  }>;
}

export interface StudentReviewItemDTO {
  questionId: string;
  questionText: string;
  questionType: QuestionType;
  marks: number;
  awardedMarks: number;
  isCorrect: boolean;
  selectedOptions: string[];
  explanation: string | null;
  options: AdminQuestionOptionDTO[];
}

export interface StudentAttemptResultDTO {
  attempt: {
    id: string;
    quizId: string;
    quizTitle: string;
    attemptNumber: number;
    status: AttemptStatus;
    startedAt: string;
    submittedAt: string | null;
    totalMarks: number;
    obtainedMarks: number;
    percentage: number;
    passed: boolean;
    passingMarks: number;
    timeTakenSeconds: number;
  };
  showResultsImmediately: boolean;
  allowReview: boolean;
  reviewItems?: StudentReviewItemDTO[];
}

export interface QuizAnalyticsOverview {
  totalQuizzes: number;
  publishedQuizzes: number;
  totalAttempts: number;
  completedAttempts: number;
  averagePercentage: number;
  passPercentage: number;
  failurePercentage: number;
}

export interface QuizAnalyticsItem {
  quizId: string;
  quizTitle: string;
  courseId: string;
  courseTitle: string;
  trackId: string;
  trackName: string;
  totalAssignedStudents: number;
  studentsStarted: number;
  studentsSubmitted: number;
  studentsPassed: number;
  studentsFailed: number;
  averagePercentage: number;
  highestPercentage: number;
  lowestPercentage: number;
}

export interface QuizAttemptAnalyticsRow {
  attemptId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  attemptNumber: number;
  status: AttemptStatus;
  obtainedMarks: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  startedAt: string;
  submittedAt: string | null;
}

export interface StudentQuizAnalyticsItem {
  quizId: string;
  quizTitle: string;
  courseTitle: string;
  attemptsUsed: number;
  maxAttempts: number;
  bestPercentage: number | null;
  latestPercentage: number | null;
  passed: boolean;
  latestSubmittedAt: string | null;
  attempts: StudentAttemptSummaryDTO[];
}

export interface StudentQuizAnalyticsReport {
  student: {
    id: string;
    fullName: string;
    email: string;
  };
  quizzes: StudentQuizAnalyticsItem[];
}
