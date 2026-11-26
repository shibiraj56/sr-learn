import type { VideoProvider } from '../utils/video.js';
import type { InternshipTrackDTO } from './track.js';

export const COURSE_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type CourseStatus = (typeof COURSE_STATUSES)[number];

export const LESSON_TYPES = ['TEXT', 'VIDEO'] as const;
export type LessonType = (typeof LESSON_TYPES)[number];

export const PROGRESS_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] as const;
export type ProgressStatus = (typeof PROGRESS_STATUSES)[number];

export const COMPLETION_SOURCES = ['TELEMETRY', 'STUDENT_REPORTED'] as const;
export type CompletionSource = (typeof COMPLETION_SOURCES)[number];

export interface LessonProgressDTO {
  id: string;
  studentId: string;
  lessonId: string;
  status: ProgressStatus;
  completionSource: CompletionSource | null;
  lastPositionSeconds: number;
  watchedSeconds: number;
  progressPercentage: number;
  startedAt: string | null;
  lastWatchedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProgressSummary {
  totalLessons: number;
  completedLessons: number;
  inProgressLessons: number;
  completionPercentage: number;
}

export interface LessonDTO {
  id: string;
  moduleId: string;
  title: string;
  description: string;
  content: string;
  learningObjectives: string;
  lessonType: LessonType;
  videoProvider: VideoProvider | null;
  videoId: string | null;
  videoUrl: string | null;
  videoDurationSeconds: number | null;
  estimatedDurationMinutes: number;
  order: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  progress?: LessonProgressDTO | null;
}

export interface CourseModuleDTO {
  id: string;
  courseId: string;
  title: string;
  description: string;
  weekNumber: number | null;
  order: number;
  estimatedDurationMinutes: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  lessons?: LessonDTO[];
  progressSummary?: ProgressSummary;
  _count?: {
    lessons: number;
  };
}

export interface CourseDTO {
  id: string;
  trackId: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  status: CourseStatus;
  createdAt: string;
  updatedAt: string;
  track?: InternshipTrackDTO;
  modules?: CourseModuleDTO[];
  progressSummary?: ProgressSummary;
  _count?: {
    modules: number;
    lessons?: number;
  };
}

export interface StudentLearningCourseResponse {
  track: InternshipTrackDTO;
  course: CourseDTO | null;
}

export interface StudentLearningModuleResponse {
  course: {
    id: string;
    title: string;
    trackId: string;
  };
  module: CourseModuleDTO;
}

export interface StudentLearningLessonResponse {
  course: {
    id: string;
    title: string;
  };
  module: {
    id: string;
    title: string;
    weekNumber: number | null;
  };
  lesson: LessonDTO;
  progress: LessonProgressDTO | null;
  previousLessonId: string | null;
  nextLessonId: string | null;
}

export interface VideoAnalyticsOverview {
  totalPublishedVideoLessons: number;
  totalStudentViews: number;
  totalCompletedVideos: number;
  totalInProgressVideos: number;
  averageProgressPercentage: number;
}

export interface LessonVideoAnalyticsItem {
  lessonId: string;
  lessonTitle: string;
  courseId: string;
  courseTitle: string;
  trackId: string;
  trackName: string;
  videoDurationSeconds: number | null;
  studentsStarted: number;
  studentsCompleted: number;
  studentsInProgress: number;
  averageProgressPercentage: number;
}

export interface LessonStudentProgressRow {
  studentId: string;
  studentName: string;
  studentEmail: string;
  status: ProgressStatus;
  lastPositionSeconds: number;
  watchedSeconds: number;
  progressPercentage: number;
  lastWatchedAt: string | null;
  completedAt: string | null;
}

export interface StudentLessonProgressItem {
  lessonId: string;
  lessonTitle: string;
  lessonType: LessonType;
  moduleId: string;
  moduleTitle: string;
  weekNumber: number | null;
  videoDurationSeconds: number | null;
  status: ProgressStatus;
  lastPositionSeconds: number;
  watchedSeconds: number;
  progressPercentage: number;
  lastWatchedAt: string | null;
  completedAt: string | null;
}

export interface StudentVideoProgressReport {
  student: {
    id: string;
    fullName: string;
    email: string;
  };
  course: {
    id: string;
    title: string;
    trackName: string;
  } | null;
  summary: {
    totalLessons: number;
    totalVideoLessons: number;
    videoLessonsOpened: number;
    completedLessons: number;
    totalWatchedSeconds: number;
    averageProgressPercentage: number;
  };
  lessons: StudentLessonProgressItem[];
}
