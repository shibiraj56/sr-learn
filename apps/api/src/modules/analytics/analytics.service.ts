import { CourseStatus, LessonType, Prisma, ProgressStatus, Role } from '@prisma/client';
import type {
  LessonStudentProgressRow,
  LessonVideoAnalyticsItem,
  StudentLessonProgressItem,
  StudentVideoProgressReport,
  VideoAnalyticsOverview,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';

export interface VideoAnalyticsFilters {
  trackId?: string;
  courseId?: string;
  batchId?: string;
  status?: ProgressStatus;
}

export async function getVideoAnalyticsOverview(
  filters: VideoAnalyticsFilters,
): Promise<VideoAnalyticsOverview> {
  const lessonWhere: Prisma.LessonWhereInput = {
    lessonType: LessonType.VIDEO,
    isPublished: true,
    module: {
      isPublished: true,
      course: {
        status: CourseStatus.PUBLISHED,
        ...(filters.trackId ? { trackId: filters.trackId } : {}),
        ...(filters.courseId ? { id: filters.courseId } : {}),
      },
    },
  };

  const progressWhere: Prisma.LessonProgressWhereInput = {
    lesson: lessonWhere,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.batchId
      ? {
          student: {
            trackAssignments: {
              some: {
                batchId: filters.batchId,
                isCurrent: true,
              },
            },
          },
        }
      : {}),
  };

  const [
    totalPublishedVideoLessons,
    totalStudentViews,
    totalCompletedVideos,
    totalInProgressVideos,
    avgAgg,
  ] = await Promise.all([
    prisma.lesson.count({ where: lessonWhere }),
    prisma.lessonProgress.count({
      where: {
        ...progressWhere,
        status: { in: [ProgressStatus.IN_PROGRESS, ProgressStatus.COMPLETED] },
      },
    }),
    prisma.lessonProgress.count({
      where: {
        ...progressWhere,
        status: ProgressStatus.COMPLETED,
      },
    }),
    prisma.lessonProgress.count({
      where: {
        ...progressWhere,
        status: ProgressStatus.IN_PROGRESS,
      },
    }),
    prisma.lessonProgress.aggregate({
      where: {
        ...progressWhere,
        lesson: { ...lessonWhere, videoProvider: 'YOUTUBE' },
      },
      _avg: { progressPercentage: true },
    }),
  ]);

  return {
    totalPublishedVideoLessons,
    totalStudentViews,
    totalCompletedVideos,
    totalInProgressVideos,
    averageProgressPercentage: Math.round((avgAgg._avg.progressPercentage ?? 0) * 10) / 10,
  };
}

export async function getLessonVideoAnalyticsList(
  filters: Pick<VideoAnalyticsFilters, 'trackId' | 'courseId' | 'batchId'>,
): Promise<LessonVideoAnalyticsItem[]> {
  const lessons = await prisma.lesson.findMany({
    where: {
      lessonType: LessonType.VIDEO,
      isPublished: true,
      module: {
        isPublished: true,
        course: {
          status: CourseStatus.PUBLISHED,
          ...(filters.trackId ? { trackId: filters.trackId } : {}),
          ...(filters.courseId ? { id: filters.courseId } : {}),
        },
      },
    },
    orderBy: [
      { module: { course: { title: 'asc' } } },
      { module: { order: 'asc' } },
      { order: 'asc' },
    ],
    include: {
      module: {
        include: {
          course: {
            include: {
              track: true,
            },
          },
        },
      },
      progressRecords: {
        where: filters.batchId
          ? {
              student: {
                trackAssignments: {
                  some: {
                    batchId: filters.batchId,
                    isCurrent: true,
                  },
                },
              },
            }
          : undefined,
        select: {
          status: true,
          progressPercentage: true,
        },
      },
    },
  });

  return lessons.map((lesson) => {
    const records = lesson.progressRecords;
    const started = records.filter((r) => r.status !== ProgressStatus.NOT_STARTED).length;
    const completed = records.filter((r) => r.status === ProgressStatus.COMPLETED).length;
    const inProgress = records.filter((r) => r.status === ProgressStatus.IN_PROGRESS).length;
    const avg =
      records.length === 0
        ? 0
        : Math.round(
            (records.reduce((sum, r) => sum + r.progressPercentage, 0) / records.length) * 10,
          ) / 10;

    return {
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      courseId: lesson.module.course.id,
      courseTitle: lesson.module.course.title,
      trackId: lesson.module.course.track.id,
      trackName: lesson.module.course.track.name,
      videoDurationSeconds: lesson.videoDurationSeconds,
      studentsStarted: started,
      studentsCompleted: completed,
      studentsInProgress: inProgress,
      averageProgressPercentage: avg,
    };
  });
}

export async function getLessonVideoAnalyticsDetail(lessonId: string): Promise<{
  lesson: LessonVideoAnalyticsItem;
  students: LessonStudentProgressRow[];
}> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      module: {
        include: {
          course: {
            include: {
              track: true,
            },
          },
        },
      },
      progressRecords: {
        orderBy: { lastWatchedAt: 'desc' },
        include: {
          student: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
      },
    },
  });

  if (!lesson) {
    throw new AppError(404, 'Lesson not found', 'LESSON_NOT_FOUND');
  }

  const records = lesson.progressRecords;
  const started = records.filter((r) => r.status !== ProgressStatus.NOT_STARTED).length;
  const completed = records.filter((r) => r.status === ProgressStatus.COMPLETED).length;
  const inProgress = records.filter((r) => r.status === ProgressStatus.IN_PROGRESS).length;
  const avg =
    records.length === 0
      ? 0
      : Math.round(
          (records.reduce((sum, r) => sum + r.progressPercentage, 0) / records.length) * 10,
        ) / 10;

  return {
    lesson: {
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      courseId: lesson.module.course.id,
      courseTitle: lesson.module.course.title,
      trackId: lesson.module.course.track.id,
      trackName: lesson.module.course.track.name,
      videoDurationSeconds: lesson.videoDurationSeconds,
      studentsStarted: started,
      studentsCompleted: completed,
      studentsInProgress: inProgress,
      averageProgressPercentage: avg,
    },
    students: records.map((r) => ({
      studentId: r.student.id,
      studentName: r.student.fullName,
      studentEmail: r.student.email,
      status: r.status,
      lastPositionSeconds: r.lastPositionSeconds,
      watchedSeconds: r.watchedSeconds,
      progressPercentage: r.progressPercentage,
      lastWatchedAt: r.lastWatchedAt ? r.lastWatchedAt.toISOString() : null,
      completedAt: r.completedAt ? r.completedAt.toISOString() : null,
    })),
  };
}

export async function getStudentVideoProgressReport(
  studentId: string,
  statusFilter?: ProgressStatus,
): Promise<StudentVideoProgressReport> {
  const student = await prisma.user.findFirst({
    where: { id: studentId, role: Role.STUDENT },
    select: {
      id: true,
      fullName: true,
      email: true,
      trackAssignments: {
        where: { isCurrent: true },
        take: 1,
        include: {
          track: true,
        },
      },
    },
  });

  if (!student) {
    throw new AppError(404, 'Student not found', 'STUDENT_NOT_FOUND');
  }

  const currentTrack = student.trackAssignments[0]?.track ?? null;
  if (!currentTrack) {
    return {
      student: { id: student.id, fullName: student.fullName, email: student.email },
      course: null,
      summary: {
        totalLessons: 0,
        totalVideoLessons: 0,
        videoLessonsOpened: 0,
        completedLessons: 0,
        totalWatchedSeconds: 0,
        averageProgressPercentage: 0,
      },
      lessons: [],
    };
  }

  const course = await prisma.course.findFirst({
    where: {
      trackId: currentTrack.id,
      status: CourseStatus.PUBLISHED,
    },
    include: {
      modules: {
        where: { isPublished: true },
        orderBy: { order: 'asc' },
        include: {
          lessons: {
            where: { isPublished: true },
            orderBy: { order: 'asc' },
            include: {
              progressRecords: {
                where: { studentId },
                take: 1,
              },
            },
          },
        },
      },
    },
  });

  if (!course) {
    return {
      student: { id: student.id, fullName: student.fullName, email: student.email },
      course: null,
      summary: {
        totalLessons: 0,
        totalVideoLessons: 0,
        videoLessonsOpened: 0,
        completedLessons: 0,
        totalWatchedSeconds: 0,
        averageProgressPercentage: 0,
      },
      lessons: [],
    };
  }

  const allLessons: StudentLessonProgressItem[] = course.modules.flatMap((mod) =>
    mod.lessons.map((lesson) => {
      const progress = lesson.progressRecords[0];
      return {
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        lessonType: lesson.lessonType,
        moduleId: mod.id,
        moduleTitle: mod.title,
        weekNumber: mod.weekNumber,
        videoDurationSeconds: lesson.videoDurationSeconds,
        status: progress?.status ?? ProgressStatus.NOT_STARTED,
        lastPositionSeconds: progress?.lastPositionSeconds ?? 0,
        watchedSeconds: progress?.watchedSeconds ?? 0,
        progressPercentage: progress?.progressPercentage ?? 0,
        lastWatchedAt: progress?.lastWatchedAt ? progress.lastWatchedAt.toISOString() : null,
        completedAt: progress?.completedAt ? progress.completedAt.toISOString() : null,
      };
    }),
  );

  const videoLessons = allLessons.filter((l) => l.lessonType === LessonType.VIDEO);
  const videoLessonsOpened = videoLessons.filter(
    (l) => l.status !== ProgressStatus.NOT_STARTED,
  ).length;
  const completedLessons = allLessons.filter((l) => l.status === ProgressStatus.COMPLETED).length;
  const totalWatchedSeconds = allLessons.reduce((sum, l) => sum + l.watchedSeconds, 0);
  const averageProgressPercentage =
    videoLessons.length === 0
      ? 0
      : Math.round(
          (videoLessons.reduce((sum, l) => sum + l.progressPercentage, 0) / videoLessons.length) *
            10,
        ) / 10;

  const filteredLessons = statusFilter
    ? allLessons.filter((l) => l.status === statusFilter)
    : allLessons;

  return {
    student: { id: student.id, fullName: student.fullName, email: student.email },
    course: {
      id: course.id,
      title: course.title,
      trackName: currentTrack.name,
    },
    summary: {
      totalLessons: allLessons.length,
      totalVideoLessons: videoLessons.length,
      videoLessonsOpened,
      completedLessons,
      totalWatchedSeconds,
      averageProgressPercentage,
    },
    lessons: filteredLessons,
  };
}
