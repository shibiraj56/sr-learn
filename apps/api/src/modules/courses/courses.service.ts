import { CourseStatus, LessonType, Prisma, VideoProvider } from '@prisma/client';
import {
  buildCanonicalVideoUrl,
  extractVideoIdForProvider,
  type CourseDTO,
  type CourseModuleDTO,
  type CreateCourseInput,
  type CreateLessonInput,
  type CreateModuleInput,
  type LessonDTO,
  type UpdateCourseInput,
  type UpdateLessonInput,
  type UpdateModuleInput,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { serializeCourse, serializeLesson, serializeModule } from './courses.serializers.js';

export async function listCourses(filters: {
  trackId?: string;
  status?: CourseStatus;
}): Promise<CourseDTO[]> {
  const where: Prisma.CourseWhereInput = {};
  if (filters.trackId) where.trackId = filters.trackId;
  if (filters.status) where.status = filters.status;

  const courses = await prisma.course.findMany({
    where,
    orderBy: { updatedAt: 'desc' },
    include: {
      track: true,
      modules: {
        select: {
          id: true,
          courseId: true,
          title: true,
          description: true,
          weekNumber: true,
          order: true,
          estimatedDurationMinutes: true,
          isPublished: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { lessons: true } },
        },
        orderBy: { order: 'asc' },
      },
      _count: { select: { modules: true } },
    },
  });

  return courses.map((c) => serializeCourse(c));
}

export async function createCourse(input: CreateCourseInput): Promise<CourseDTO> {
  const track = await prisma.internshipTrack.findUnique({
    where: { id: input.trackId },
    select: { id: true },
  });
  if (!track) {
    throw new AppError(404, 'Internship track not found', 'TRACK_NOT_FOUND');
  }

  if (input.status === 'PUBLISHED') {
    throw new AppError(
      400,
      'A course cannot be published before it has at least one published module and one published lesson',
      'PUBLISHING_REQUIREMENT',
    );
  }

  if (input.status !== 'ARCHIVED') {
    const existingActive = await prisma.course.findFirst({
      where: {
        trackId: input.trackId,
        status: { in: [CourseStatus.DRAFT, CourseStatus.PUBLISHED] },
      },
      select: { id: true },
    });
    if (existingActive) {
      throw new AppError(
        409,
        'An active or draft curriculum already exists for this internship track. Archive it before creating a new one.',
        'ACTIVE_COURSE_EXISTS',
      );
    }
  }

  const created = await prisma.course.create({
    data: {
      trackId: input.trackId,
      title: input.title.trim(),
      description: input.description.trim(),
      thumbnailUrl: input.thumbnailUrl ?? null,
      status: input.status ?? CourseStatus.DRAFT,
    },
    include: {
      track: true,
      _count: { select: { modules: true } },
    },
  });

  return serializeCourse(created);
}

export async function getCourseById(courseId: string): Promise<CourseDTO> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      track: true,
      modules: {
        orderBy: { order: 'asc' },
        include: {
          lessons: {
            orderBy: { order: 'asc' },
          },
          _count: { select: { lessons: true } },
        },
      },
      _count: { select: { modules: true } },
    },
  });

  if (!course) {
    throw new AppError(404, 'Course not found', 'COURSE_NOT_FOUND');
  }

  return serializeCourse(course);
}

export async function updateCourse(courseId: string, input: UpdateCourseInput): Promise<CourseDTO> {
  const existing = await prisma.course.findUnique({
    where: { id: courseId },
  });

  if (!existing) {
    throw new AppError(404, 'Course not found', 'COURSE_NOT_FOUND');
  }

  if (input.trackId && input.trackId !== existing.trackId) {
    const track = await prisma.internshipTrack.findUnique({
      where: { id: input.trackId },
      select: { id: true },
    });
    if (!track) {
      throw new AppError(404, 'Internship track not found', 'TRACK_NOT_FOUND');
    }

    if (existing.status !== CourseStatus.ARCHIVED) {
      const conflict = await prisma.course.findFirst({
        where: {
          id: { not: courseId },
          trackId: input.trackId,
          status: { in: [CourseStatus.DRAFT, CourseStatus.PUBLISHED] },
        },
        select: { id: true },
      });
      if (conflict) {
        throw new AppError(
          409,
          'Target track already has an active or draft curriculum',
          'ACTIVE_COURSE_EXISTS',
        );
      }
    }
  }

  const updated = await prisma.course.update({
    where: { id: courseId },
    data: {
      ...(input.trackId !== undefined ? { trackId: input.trackId } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.thumbnailUrl !== undefined ? { thumbnailUrl: input.thumbnailUrl } : {}),
    },
    include: {
      track: true,
      _count: { select: { modules: true } },
    },
  });

  return serializeCourse(updated);
}

export async function updateCourseStatus(
  courseId: string,
  status: CourseStatus,
): Promise<CourseDTO> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      modules: {
        include: {
          lessons: {
            select: { id: true },
          },
        },
      },
    },
  });

  if (!course) {
    throw new AppError(404, 'Course not found', 'COURSE_NOT_FOUND');
  }

  if (status === CourseStatus.PUBLISHED) {
    const hasModule = course.modules.length > 0;
    const hasLesson = course.modules.some((m) => m.lessons.length > 0);
    if (!hasModule || !hasLesson) {
      throw new AppError(
        400,
        'Cannot publish course without at least one module and one lesson',
        'PUBLISHING_REQUIREMENT',
      );
    }

    const otherPublished = await prisma.course.findFirst({
      where: {
        id: { not: courseId },
        trackId: course.trackId,
        status: CourseStatus.PUBLISHED,
      },
      select: { id: true },
    });
    if (otherPublished) {
      throw new AppError(
        409,
        'Another published course already exists for this track',
        'ACTIVE_COURSE_EXISTS',
      );
    }
  }

  const updated = await prisma.course.update({
    where: { id: courseId },
    data: { status },
    include: {
      track: true,
      _count: { select: { modules: true } },
    },
  });

  return serializeCourse(updated);
}

// --- Modules ---

export async function listCourseModules(courseId: string): Promise<CourseModuleDTO[]> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true },
  });
  if (!course) {
    throw new AppError(404, 'Course not found', 'COURSE_NOT_FOUND');
  }

  const modules = await prisma.courseModule.findMany({
    where: { courseId },
    orderBy: { order: 'asc' },
    include: {
      lessons: { orderBy: { order: 'asc' } },
      _count: { select: { lessons: true } },
    },
  });

  return modules.map((m) => serializeModule(m));
}

export async function createModule(
  courseId: string,
  input: CreateModuleInput,
): Promise<CourseModuleDTO> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, status: true },
  });
  if (!course) {
    throw new AppError(404, 'Course not found', 'COURSE_NOT_FOUND');
  }

  if (input.isPublished && course.status !== CourseStatus.PUBLISHED) {
    throw new AppError(
      400,
      'Cannot publish a module while its parent course is not published',
      'PUBLISHING_REQUIREMENT',
    );
  }

  const maxOrder = await prisma.courseModule.aggregate({
    where: { courseId },
    _max: { order: true },
  });

  const created = await prisma.courseModule.create({
    data: {
      courseId,
      title: input.title.trim(),
      description: input.description.trim(),
      weekNumber: input.weekNumber ?? null,
      order: (maxOrder._max.order ?? 0) + 1,
      estimatedDurationMinutes: input.estimatedDurationMinutes ?? 60,
      isPublished: input.isPublished ?? false,
    },
    include: {
      lessons: true,
      _count: { select: { lessons: true } },
    },
  });

  return serializeModule(created);
}

export async function updateModule(
  moduleId: string,
  input: UpdateModuleInput,
): Promise<CourseModuleDTO> {
  const existing = await prisma.courseModule.findUnique({
    where: { id: moduleId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'Module not found', 'MODULE_NOT_FOUND');
  }

  const updated = await prisma.courseModule.update({
    where: { id: moduleId },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.weekNumber !== undefined ? { weekNumber: input.weekNumber } : {}),
      ...(input.estimatedDurationMinutes !== undefined
        ? { estimatedDurationMinutes: input.estimatedDurationMinutes }
        : {}),
    },
    include: {
      lessons: { orderBy: { order: 'asc' } },
      _count: { select: { lessons: true } },
    },
  });

  return serializeModule(updated);
}

export async function deleteModule(moduleId: string): Promise<void> {
  const existing = await prisma.courseModule.findUnique({
    where: { id: moduleId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'Module not found', 'MODULE_NOT_FOUND');
  }

  await prisma.courseModule.delete({ where: { id: moduleId } });
}

export async function updateModuleStatus(
  moduleId: string,
  isPublished: boolean,
): Promise<CourseModuleDTO> {
  const mod = await prisma.courseModule.findUnique({
    where: { id: moduleId },
    include: { course: { select: { status: true } } },
  });
  if (!mod) {
    throw new AppError(404, 'Module not found', 'MODULE_NOT_FOUND');
  }

  if (isPublished && mod.course.status !== CourseStatus.PUBLISHED) {
    throw new AppError(
      400,
      'Cannot publish a module while its parent course is not published',
      'PUBLISHING_REQUIREMENT',
    );
  }

  const updated = await prisma.courseModule.update({
    where: { id: moduleId },
    data: { isPublished },
    include: {
      lessons: { orderBy: { order: 'asc' } },
      _count: { select: { lessons: true } },
    },
  });

  return serializeModule(updated);
}

export async function reorderModules(
  courseId: string,
  orderedIds: string[],
): Promise<CourseModuleDTO[]> {
  const existingModules = await prisma.courseModule.findMany({
    where: { courseId },
    select: { id: true },
  });

  const existingSet = new Set(existingModules.map((m) => m.id));
  if (orderedIds.length !== existingSet.size || orderedIds.some((id) => !existingSet.has(id))) {
    throw new AppError(
      400,
      'Ordered IDs must match all modules in the course',
      'INVALID_REORDER_IDS',
    );
  }

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.courseModule.update({
        where: { id },
        data: { order: index + 1 },
      }),
    ),
  );

  return listCourseModules(courseId);
}

// --- Lessons ---

export async function listModuleLessons(moduleId: string): Promise<LessonDTO[]> {
  const mod = await prisma.courseModule.findUnique({
    where: { id: moduleId },
    select: { id: true },
  });
  if (!mod) {
    throw new AppError(404, 'Module not found', 'MODULE_NOT_FOUND');
  }

  const lessons = await prisma.lesson.findMany({
    where: { moduleId },
    orderBy: { order: 'asc' },
  });

  return lessons.map(serializeLesson);
}

export async function getLessonById(lessonId: string): Promise<LessonDTO> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
  });
  if (!lesson) {
    throw new AppError(404, 'Lesson not found', 'LESSON_NOT_FOUND');
  }
  return serializeLesson(lesson);
}

export async function createLesson(moduleId: string, input: CreateLessonInput): Promise<LessonDTO> {
  const mod = await prisma.courseModule.findUnique({
    where: { id: moduleId },
    include: { course: { select: { status: true } } },
  });
  if (!mod) {
    throw new AppError(404, 'Module not found', 'MODULE_NOT_FOUND');
  }

  if (input.isPublished && (!mod.isPublished || mod.course.status !== CourseStatus.PUBLISHED)) {
    throw new AppError(
      400,
      'Cannot publish a lesson unless both its parent module and course are published',
      'PUBLISHING_REQUIREMENT',
    );
  }

  const lessonType = input.lessonType ?? LessonType.TEXT;
  let videoProvider: VideoProvider | null = null;
  let videoId: string | null = null;
  let videoUrl: string | null = null;
  let videoDurationSeconds: number | null = null;

  if (lessonType === LessonType.VIDEO) {
    const provider = (input.videoProvider ?? VideoProvider.YOUTUBE) as VideoProvider;
    const extracted = input.videoUrl ? extractVideoIdForProvider(provider, input.videoUrl) : null;
    if (!extracted) {
      throw new AppError(
        400,
        provider === VideoProvider.GOOGLE_DRIVE
          ? 'A valid Google Drive file URL is required for Google Drive video lessons'
          : 'A valid YouTube URL is required for video lessons',
        'INVALID_VIDEO_URL',
      );
    }
    videoProvider = provider;
    videoId = extracted;
    videoUrl = buildCanonicalVideoUrl(provider, extracted);
    videoDurationSeconds = input.videoDurationSeconds ?? null;
  }

  const maxOrder = await prisma.lesson.aggregate({
    where: { moduleId },
    _max: { order: true },
  });

  const created = await prisma.lesson.create({
    data: {
      moduleId,
      title: input.title.trim(),
      description: input.description.trim(),
      lessonType,
      content: input.content?.trim() ?? '',
      learningObjectives: input.learningObjectives?.trim() ?? '',
      videoProvider,
      videoId,
      videoUrl,
      videoDurationSeconds,
      estimatedDurationMinutes: input.estimatedDurationMinutes ?? 15,
      order: (maxOrder._max.order ?? 0) + 1,
      isPublished: input.isPublished ?? false,
    },
  });

  return serializeLesson(created);
}

export async function updateLesson(lessonId: string, input: UpdateLessonInput): Promise<LessonDTO> {
  const existing = await prisma.lesson.findUnique({
    where: { id: lessonId },
  });
  if (!existing) {
    throw new AppError(404, 'Lesson not found', 'LESSON_NOT_FOUND');
  }

  const nextType = input.lessonType ?? existing.lessonType;
  let nextVideoProvider: VideoProvider | null = existing.videoProvider;
  let nextVideoId: string | null = existing.videoId;
  let nextVideoUrl: string | null = existing.videoUrl;
  let nextVideoDurationSeconds: number | null = existing.videoDurationSeconds;

  if (nextType === LessonType.TEXT) {
    nextVideoProvider = null;
    nextVideoId = null;
    nextVideoUrl = null;
    nextVideoDurationSeconds = null;
  } else if (nextType === LessonType.VIDEO) {
    const targetProvider = (input.videoProvider ??
      existing.videoProvider ??
      VideoProvider.YOUTUBE) as VideoProvider;
    const urlToValidate = input.videoUrl !== undefined ? input.videoUrl : existing.videoUrl;

    if (input.videoUrl !== undefined || input.videoProvider !== undefined) {
      const extracted = urlToValidate
        ? extractVideoIdForProvider(targetProvider, urlToValidate)
        : null;
      if (!extracted) {
        throw new AppError(
          400,
          targetProvider === VideoProvider.GOOGLE_DRIVE
            ? 'A valid Google Drive file URL is required for Google Drive video lessons'
            : 'A valid YouTube URL is required for video lessons',
          'INVALID_VIDEO_URL',
        );
      }
      nextVideoProvider = targetProvider;
      nextVideoId = extracted;
      nextVideoUrl = buildCanonicalVideoUrl(targetProvider, extracted);
    } else if (!existing.videoId) {
      throw new AppError(
        400,
        'A valid video URL is required for video lessons',
        'INVALID_VIDEO_URL',
      );
    }
    if (input.videoDurationSeconds !== undefined) {
      nextVideoDurationSeconds = input.videoDurationSeconds;
    }
  }

  const updated = await prisma.lesson.update({
    where: { id: lessonId },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      lessonType: nextType,
      ...(input.content !== undefined ? { content: input.content.trim() } : {}),
      ...(input.learningObjectives !== undefined
        ? { learningObjectives: input.learningObjectives.trim() }
        : {}),
      videoProvider: nextVideoProvider,
      videoId: nextVideoId,
      videoUrl: nextVideoUrl,
      videoDurationSeconds: nextVideoDurationSeconds,
      ...(input.estimatedDurationMinutes !== undefined
        ? { estimatedDurationMinutes: input.estimatedDurationMinutes }
        : {}),
    },
  });

  return serializeLesson(updated);
}

export async function deleteLesson(lessonId: string): Promise<void> {
  const existing = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError(404, 'Lesson not found', 'LESSON_NOT_FOUND');
  }

  await prisma.lesson.delete({ where: { id: lessonId } });
}

export async function updateLessonStatus(
  lessonId: string,
  isPublished: boolean,
): Promise<LessonDTO> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      module: {
        include: {
          course: { select: { status: true } },
        },
      },
    },
  });
  if (!lesson) {
    throw new AppError(404, 'Lesson not found', 'LESSON_NOT_FOUND');
  }

  if (
    isPublished &&
    (!lesson.module.isPublished || lesson.module.course.status !== CourseStatus.PUBLISHED)
  ) {
    throw new AppError(
      400,
      'Cannot publish a lesson unless both its parent module and course are published',
      'PUBLISHING_REQUIREMENT',
    );
  }

  const updated = await prisma.lesson.update({
    where: { id: lessonId },
    data: { isPublished },
  });

  return serializeLesson(updated);
}

export async function reorderLessons(moduleId: string, orderedIds: string[]): Promise<LessonDTO[]> {
  const existingLessons = await prisma.lesson.findMany({
    where: { moduleId },
    select: { id: true },
  });

  const existingSet = new Set(existingLessons.map((l) => l.id));
  if (orderedIds.length !== existingSet.size || orderedIds.some((id) => !existingSet.has(id))) {
    throw new AppError(
      400,
      'Ordered IDs must match all lessons in the module',
      'INVALID_REORDER_IDS',
    );
  }

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.lesson.update({
        where: { id },
        data: { order: index + 1 },
      }),
    ),
  );

  return listModuleLessons(moduleId);
}
