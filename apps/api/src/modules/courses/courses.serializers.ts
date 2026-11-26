import type { Course, CourseModule, InternshipTrack, Lesson, LessonProgress } from '@prisma/client';
import type {
  CourseDTO,
  CourseModuleDTO,
  LessonDTO,
  LessonProgressDTO,
  ProgressSummary,
} from '@sr-learn/shared';

export function serializeLessonProgress(progress: LessonProgress): LessonProgressDTO {
  return {
    id: progress.id,
    studentId: progress.studentId,
    lessonId: progress.lessonId,
    status: progress.status,
    completionSource: progress.completionSource ?? null,
    lastPositionSeconds: progress.lastPositionSeconds,
    watchedSeconds: progress.watchedSeconds,
    progressPercentage: progress.progressPercentage,
    startedAt: progress.startedAt ? progress.startedAt.toISOString() : null,
    lastWatchedAt: progress.lastWatchedAt ? progress.lastWatchedAt.toISOString() : null,
    completedAt: progress.completedAt ? progress.completedAt.toISOString() : null,
    createdAt: progress.createdAt.toISOString(),
    updatedAt: progress.updatedAt.toISOString(),
  };
}

export function computeProgressSummary(lessons: LessonDTO[]): ProgressSummary {
  const totalLessons = lessons.length;
  const completedLessons = lessons.filter((l) => l.progress?.status === 'COMPLETED').length;
  const inProgressLessons = lessons.filter((l) => l.progress?.status === 'IN_PROGRESS').length;
  const completionPercentage =
    totalLessons === 0 ? 0 : Math.round((completedLessons / totalLessons) * 100);

  return {
    totalLessons,
    completedLessons,
    inProgressLessons,
    completionPercentage,
  };
}

export function serializeLesson(
  lesson: Lesson & { progressRecords?: LessonProgress[] },
): LessonDTO {
  const progress = lesson.progressRecords?.[0] ?? null;

  return {
    id: lesson.id,
    moduleId: lesson.moduleId,
    title: lesson.title,
    description: lesson.description,
    content: lesson.content,
    learningObjectives: lesson.learningObjectives,
    lessonType: lesson.lessonType,
    videoProvider: lesson.videoProvider,
    videoId: lesson.videoId,
    videoUrl: lesson.videoUrl,
    videoDurationSeconds: lesson.videoDurationSeconds,
    estimatedDurationMinutes: lesson.estimatedDurationMinutes,
    order: lesson.order,
    isPublished: lesson.isPublished,
    createdAt: lesson.createdAt.toISOString(),
    updatedAt: lesson.updatedAt.toISOString(),
    ...(lesson.progressRecords !== undefined
      ? { progress: progress ? serializeLessonProgress(progress) : null }
      : {}),
  };
}

export function serializeModule(
  mod: CourseModule & {
    lessons?: (Lesson & { progressRecords?: LessonProgress[] })[];
    _count?: { lessons: number };
  },
  includeProgressSummary = false,
): CourseModuleDTO {
  const serializedLessons = mod.lessons ? mod.lessons.map(serializeLesson) : undefined;

  return {
    id: mod.id,
    courseId: mod.courseId,
    title: mod.title,
    description: mod.description,
    weekNumber: mod.weekNumber,
    order: mod.order,
    estimatedDurationMinutes: mod.estimatedDurationMinutes,
    isPublished: mod.isPublished,
    createdAt: mod.createdAt.toISOString(),
    updatedAt: mod.updatedAt.toISOString(),
    ...(serializedLessons ? { lessons: serializedLessons } : {}),
    ...(includeProgressSummary && serializedLessons
      ? { progressSummary: computeProgressSummary(serializedLessons) }
      : {}),
    ...(mod._count ? { _count: { lessons: mod._count.lessons } } : {}),
  };
}

export function serializeCourse(
  course: Course & {
    track?: InternshipTrack;
    modules?: (CourseModule & {
      lessons?: (Lesson & { progressRecords?: LessonProgress[] })[];
      _count?: { lessons: number };
    })[];
    _count?: { modules: number };
  },
  includeProgressSummary = false,
): CourseDTO {
  const serializedModules = course.modules
    ? course.modules.map((m) => serializeModule(m, includeProgressSummary))
    : undefined;

  const totalLessons = course.modules
    ? course.modules.reduce((sum, m) => sum + (m.lessons?.length ?? m._count?.lessons ?? 0), 0)
    : undefined;

  const allLessons = serializedModules
    ? serializedModules.flatMap((m) => m.lessons ?? [])
    : undefined;

  return {
    id: course.id,
    trackId: course.trackId,
    title: course.title,
    description: course.description,
    thumbnailUrl: course.thumbnailUrl,
    status: course.status,
    createdAt: course.createdAt.toISOString(),
    updatedAt: course.updatedAt.toISOString(),
    ...(course.track
      ? {
          track: {
            id: course.track.id,
            name: course.track.name,
            description: course.track.description,
            recommendedDurationWeeks: course.track.recommendedDurationWeeks,
            isActive: course.track.isActive,
            createdAt: course.track.createdAt.toISOString(),
            updatedAt: course.track.updatedAt.toISOString(),
          },
        }
      : {}),
    ...(serializedModules ? { modules: serializedModules } : {}),
    ...(includeProgressSummary && allLessons
      ? { progressSummary: computeProgressSummary(allLessons) }
      : {}),
    ...(course._count
      ? {
          _count: {
            modules: course._count.modules,
            ...(totalLessons !== undefined ? { lessons: totalLessons } : {}),
          },
        }
      : {}),
  };
}
