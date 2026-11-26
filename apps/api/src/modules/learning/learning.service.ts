import { CompletionSource, CourseStatus, ProgressStatus } from '@prisma/client';
import type {
  LessonProgressDTO,
  StudentLearningCourseResponse,
  StudentLearningLessonResponse,
  StudentLearningModuleResponse,
  SyncLessonProgressInput,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import {
  serializeCourse,
  serializeLesson,
  serializeLessonProgress,
  serializeModule,
} from '../courses/courses.serializers.js';

const COMPLETION_THRESHOLD_PERCENT = 90;

async function getStudentAssignedTrack(studentUserId: string) {
  const assignment = await prisma.studentTrackAssignment.findFirst({
    where: {
      studentId: studentUserId,
      isCurrent: true,
    },
    include: {
      track: true,
    },
  });

  if (!assignment) {
    throw new AppError(
      404,
      'No internship track is currently assigned to your account',
      'NO_TRACK_ASSIGNED',
    );
  }

  return assignment.track;
}

async function verifyAuthorizedPublishedLesson(studentUserId: string, lessonId: string) {
  const track = await getStudentAssignedTrack(studentUserId);

  const lesson = await prisma.lesson.findFirst({
    where: {
      id: lessonId,
      isPublished: true,
      module: {
        isPublished: true,
        course: {
          trackId: track.id,
          status: CourseStatus.PUBLISHED,
        },
      },
    },
    include: {
      module: {
        select: {
          id: true,
          title: true,
          weekNumber: true,
          courseId: true,
          course: {
            select: {
              id: true,
              title: true,
            },
          },
        },
      },
      progressRecords: {
        where: { studentId: studentUserId },
        take: 1,
      },
    },
  });

  if (!lesson) {
    throw new AppError(404, 'Lesson not found or not accessible', 'LESSON_NOT_ACCESSIBLE');
  }

  return lesson;
}

export async function getStudentMyCourse(
  studentUserId: string,
): Promise<StudentLearningCourseResponse> {
  const track = await getStudentAssignedTrack(studentUserId);

  const course = await prisma.course.findFirst({
    where: {
      trackId: track.id,
      status: CourseStatus.PUBLISHED,
    },
    include: {
      track: true,
      modules: {
        where: { isPublished: true },
        orderBy: { order: 'asc' },
        include: {
          lessons: {
            where: { isPublished: true },
            orderBy: { order: 'asc' },
            include: {
              progressRecords: {
                where: { studentId: studentUserId },
                take: 1,
              },
            },
          },
          _count: {
            select: {
              lessons: { where: { isPublished: true } },
            },
          },
        },
      },
      _count: {
        select: {
          modules: { where: { isPublished: true } },
        },
      },
    },
  });

  return {
    track: {
      id: track.id,
      name: track.name,
      description: track.description,
      recommendedDurationWeeks: track.recommendedDurationWeeks,
      isActive: track.isActive,
      createdAt: track.createdAt.toISOString(),
      updatedAt: track.updatedAt.toISOString(),
    },
    course: course ? serializeCourse(course, true) : null,
  };
}

export async function getStudentModule(
  studentUserId: string,
  moduleId: string,
): Promise<StudentLearningModuleResponse> {
  const track = await getStudentAssignedTrack(studentUserId);

  const mod = await prisma.courseModule.findFirst({
    where: {
      id: moduleId,
      isPublished: true,
      course: {
        trackId: track.id,
        status: CourseStatus.PUBLISHED,
      },
    },
    include: {
      course: {
        select: { id: true, title: true, trackId: true },
      },
      lessons: {
        where: { isPublished: true },
        orderBy: { order: 'asc' },
        include: {
          progressRecords: {
            where: { studentId: studentUserId },
            take: 1,
          },
        },
      },
      _count: {
        select: {
          lessons: { where: { isPublished: true } },
        },
      },
    },
  });

  if (!mod) {
    throw new AppError(404, 'Module not found or not accessible', 'MODULE_NOT_ACCESSIBLE');
  }

  return {
    course: mod.course,
    module: serializeModule(mod, true),
  };
}

export async function getStudentLesson(
  studentUserId: string,
  lessonId: string,
): Promise<StudentLearningLessonResponse> {
  const lesson = await verifyAuthorizedPublishedLesson(studentUserId, lessonId);

  const publishedModules = await prisma.courseModule.findMany({
    where: {
      courseId: lesson.module.courseId,
      isPublished: true,
    },
    orderBy: { order: 'asc' },
    select: {
      lessons: {
        where: { isPublished: true },
        orderBy: { order: 'asc' },
        select: { id: true },
      },
    },
  });

  const flatLessonIds = publishedModules.flatMap((m) => m.lessons.map((l) => l.id));
  const currentIndex = flatLessonIds.indexOf(lesson.id);
  const serialized = serializeLesson(lesson);

  return {
    course: lesson.module.course,
    module: {
      id: lesson.module.id,
      title: lesson.module.title,
      weekNumber: lesson.module.weekNumber,
    },
    lesson: serialized,
    progress: serialized.progress ?? null,
    previousLessonId: currentIndex > 0 ? (flatLessonIds[currentIndex - 1] ?? null) : null,
    nextLessonId:
      currentIndex >= 0 && currentIndex < flatLessonIds.length - 1
        ? (flatLessonIds[currentIndex + 1] ?? null)
        : null,
  };
}

export async function getLessonProgress(
  studentUserId: string,
  lessonId: string,
): Promise<LessonProgressDTO | null> {
  const lesson = await verifyAuthorizedPublishedLesson(studentUserId, lessonId);
  const existing = lesson.progressRecords[0];
  return existing ? serializeLessonProgress(existing) : null;
}

export async function initLessonProgress(
  studentUserId: string,
  lessonId: string,
): Promise<LessonProgressDTO> {
  await verifyAuthorizedPublishedLesson(studentUserId, lessonId);
  const now = new Date();

  const record = await prisma.lessonProgress.upsert({
    where: {
      studentId_lessonId: {
        studentId: studentUserId,
        lessonId,
      },
    },
    create: {
      studentId: studentUserId,
      lessonId,
      status: ProgressStatus.IN_PROGRESS,
      lastPositionSeconds: 0,
      watchedSeconds: 0,
      progressPercentage: 0,
      startedAt: now,
      lastWatchedAt: now,
    },
    update: {
      lastWatchedAt: now,
      startedAt: now,
    },
  });

  return serializeLessonProgress(record);
}

export async function syncLessonProgress(
  studentUserId: string,
  lessonId: string,
  input: SyncLessonProgressInput,
): Promise<LessonProgressDTO> {
  const lesson = await verifyAuthorizedPublishedLesson(studentUserId, lessonId);
  if (lesson.lessonType === 'VIDEO' && lesson.videoProvider === 'GOOGLE_DRIVE') {
    throw new AppError(
      400,
      'Verified playback telemetry is not available for Google Drive videos',
      'TELEMETRY_UNAVAILABLE',
    );
  }
  const now = new Date();

  const knownDuration =
    lesson.videoDurationSeconds ??
    input.videoDurationSeconds ??
    lesson.estimatedDurationMinutes * 60;
  const effectiveDuration = Math.max(1, knownDuration);

  const clampedPosition = Math.min(Math.max(0, input.lastPositionSeconds), effectiveDuration);
  const delta = Math.max(0, input.watchedDeltaSeconds ?? 0);

  const updated = await prisma.$transaction(async (tx) => {
    if (!lesson.videoDurationSeconds && input.videoDurationSeconds) {
      await tx.lesson.update({
        where: { id: lessonId },
        data: { videoDurationSeconds: input.videoDurationSeconds },
      });
    }

    const existing = await tx.lessonProgress.findUnique({
      where: {
        studentId_lessonId: {
          studentId: studentUserId,
          lessonId,
        },
      },
    });

    const prevWatched = existing?.watchedSeconds ?? 0;
    const nextWatched = Math.min(effectiveDuration, prevWatched + delta);

    const computedPct = Math.min(100, Math.round((nextWatched / effectiveDuration) * 1000) / 10);
    const wasCompleted = existing?.status === ProgressStatus.COMPLETED;
    const isNowCompleted = wasCompleted || computedPct >= COMPLETION_THRESHOLD_PERCENT;

    const nextStatus: ProgressStatus = isNowCompleted
      ? ProgressStatus.COMPLETED
      : nextWatched > 0 || clampedPosition > 0
        ? ProgressStatus.IN_PROGRESS
        : ProgressStatus.NOT_STARTED;

    const nextPct = isNowCompleted
      ? Math.max(computedPct, existing?.progressPercentage ?? 0)
      : computedPct;

    return tx.lessonProgress.upsert({
      where: {
        studentId_lessonId: {
          studentId: studentUserId,
          lessonId,
        },
      },
      create: {
        studentId: studentUserId,
        lessonId,
        status: nextStatus,
        completionSource: isNowCompleted ? CompletionSource.TELEMETRY : null,
        lastPositionSeconds: clampedPosition,
        watchedSeconds: nextWatched,
        progressPercentage: nextPct,
        startedAt: now,
        lastWatchedAt: now,
        completedAt: isNowCompleted ? now : null,
      },
      update: {
        status: nextStatus,
        completionSource: isNowCompleted
          ? (existing?.completionSource ?? CompletionSource.TELEMETRY)
          : undefined,
        lastPositionSeconds: clampedPosition,
        watchedSeconds: nextWatched,
        progressPercentage: nextPct,
        startedAt: existing?.startedAt ?? now,
        lastWatchedAt: now,
        completedAt: existing?.completedAt ?? (isNowCompleted ? now : null),
      },
    });
  });

  return serializeLessonProgress(updated);
}

export async function completeGoogleDriveLesson(
  studentUserId: string,
  lessonId: string,
): Promise<LessonProgressDTO> {
  const lesson = await verifyAuthorizedPublishedLesson(studentUserId, lessonId);

  if (lesson.lessonType !== 'VIDEO' || lesson.videoProvider !== 'GOOGLE_DRIVE') {
    throw new AppError(
      400,
      'Manual completion is only supported for Google Drive video lessons',
      'INVALID_COMPLETION_PROVIDER',
    );
  }

  const existing = await prisma.lessonProgress.findUnique({
    where: {
      studentId_lessonId: {
        studentId: studentUserId,
        lessonId,
      },
    },
  });

  if (existing?.status === ProgressStatus.COMPLETED) {
    return serializeLessonProgress(existing);
  }

  const now = new Date();
  const record = await prisma.lessonProgress.upsert({
    where: {
      studentId_lessonId: {
        studentId: studentUserId,
        lessonId,
      },
    },
    create: {
      studentId: studentUserId,
      lessonId,
      status: ProgressStatus.COMPLETED,
      completionSource: CompletionSource.STUDENT_REPORTED,
      lastPositionSeconds: 0,
      watchedSeconds: 0,
      progressPercentage: 0,
      startedAt: now,
      lastWatchedAt: now,
      completedAt: now,
    },
    update: {
      status: ProgressStatus.COMPLETED,
      completionSource: CompletionSource.STUDENT_REPORTED,
      startedAt: existing?.startedAt ?? now,
      lastWatchedAt: now,
      completedAt: existing?.completedAt ?? now,
    },
  });

  return serializeLessonProgress(record);
}
