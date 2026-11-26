import type { NextFunction, Request, Response } from 'express';
import { CourseStatus } from '@prisma/client';
import { z } from 'zod';
import type {
  CreateCourseInput,
  CreateLessonInput,
  CreateModuleInput,
  ReorderIdsInput,
  UpdateCourseInput,
  UpdateCourseStatusInput,
  UpdateLessonInput,
  UpdateLessonStatusInput,
  UpdateModuleInput,
  UpdateModuleStatusInput,
} from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import {
  createCourse,
  createLesson,
  createModule,
  deleteLesson,
  deleteModule,
  getCourseById,
  getLessonById,
  listCourseModules,
  listCourses,
  listModuleLessons,
  reorderLessons,
  reorderModules,
  updateCourse,
  updateCourseStatus,
  updateLesson,
  updateLessonStatus,
  updateModule,
  updateModuleStatus,
} from './courses.service.js';

const uuidSchema = z.string().uuid('Invalid ID');

function parseUuid(value: string, label: string): string {
  const parsed = uuidSchema.safeParse(value);
  if (!parsed.success) {
    throw new AppError(400, `Invalid ${label} ID`, 'INVALID_ID');
  }
  return parsed.data;
}

export async function listCoursesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trackId = typeof req.query.trackId === 'string' ? req.query.trackId : undefined;
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status =
      rawStatus && Object.values(CourseStatus).includes(rawStatus as CourseStatus)
        ? (rawStatus as CourseStatus)
        : undefined;

    const courses = await listCourses({ trackId, status });
    res.status(200).json({ courses });
  } catch (error) {
    next(error);
  }
}

export async function createCourseHandler(
  req: Request<unknown, unknown, CreateCourseInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const course = await createCourse(req.body);
    res.status(201).json({ course });
  } catch (error) {
    next(error);
  }
}

export async function getCourseHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'course');
    const course = await getCourseById(id);
    res.status(200).json({ course });
  } catch (error) {
    next(error);
  }
}

export async function updateCourseHandler(
  req: Request<{ id: string }, unknown, UpdateCourseInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'course');
    const course = await updateCourse(id, req.body);
    res.status(200).json({ course });
  } catch (error) {
    next(error);
  }
}

export async function updateCourseStatusHandler(
  req: Request<{ id: string }, unknown, UpdateCourseStatusInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'course');
    const course = await updateCourseStatus(id, req.body.status);
    res.status(200).json({ course });
  } catch (error) {
    next(error);
  }
}

// --- Modules ---

export async function listCourseModulesHandler(
  req: Request<{ courseId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const courseId = parseUuid(req.params.courseId, 'course');
    const modules = await listCourseModules(courseId);
    res.status(200).json({ modules });
  } catch (error) {
    next(error);
  }
}

export async function createModuleHandler(
  req: Request<{ courseId: string }, unknown, CreateModuleInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const courseId = parseUuid(req.params.courseId, 'course');
    const moduleItem = await createModule(courseId, req.body);
    res.status(201).json({ module: moduleItem });
  } catch (error) {
    next(error);
  }
}

export async function updateModuleHandler(
  req: Request<{ id: string }, unknown, UpdateModuleInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'module');
    const moduleItem = await updateModule(id, req.body);
    res.status(200).json({ module: moduleItem });
  } catch (error) {
    next(error);
  }
}

export async function deleteModuleHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'module');
    await deleteModule(id);
    res.status(200).json({ message: 'Module deleted successfully' });
  } catch (error) {
    next(error);
  }
}

export async function updateModuleStatusHandler(
  req: Request<{ id: string }, unknown, UpdateModuleStatusInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'module');
    const moduleItem = await updateModuleStatus(id, req.body.isPublished);
    res.status(200).json({ module: moduleItem });
  } catch (error) {
    next(error);
  }
}

export async function reorderModulesHandler(
  req: Request<{ courseId: string }, unknown, ReorderIdsInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const courseId = parseUuid(req.params.courseId, 'course');
    const modules = await reorderModules(courseId, req.body.orderedIds);
    res.status(200).json({ modules });
  } catch (error) {
    next(error);
  }
}

// --- Lessons ---

export async function listModuleLessonsHandler(
  req: Request<{ moduleId: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const moduleId = parseUuid(req.params.moduleId, 'module');
    const lessons = await listModuleLessons(moduleId);
    res.status(200).json({ lessons });
  } catch (error) {
    next(error);
  }
}

export async function getLessonHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'lesson');
    const lesson = await getLessonById(id);
    res.status(200).json({ lesson });
  } catch (error) {
    next(error);
  }
}

export async function createLessonHandler(
  req: Request<{ moduleId: string }, unknown, CreateLessonInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const moduleId = parseUuid(req.params.moduleId, 'module');
    const lesson = await createLesson(moduleId, req.body);
    res.status(201).json({ lesson });
  } catch (error) {
    next(error);
  }
}

export async function updateLessonHandler(
  req: Request<{ id: string }, unknown, UpdateLessonInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'lesson');
    const lesson = await updateLesson(id, req.body);
    res.status(200).json({ lesson });
  } catch (error) {
    next(error);
  }
}

export async function deleteLessonHandler(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'lesson');
    await deleteLesson(id);
    res.status(200).json({ message: 'Lesson deleted successfully' });
  } catch (error) {
    next(error);
  }
}

export async function updateLessonStatusHandler(
  req: Request<{ id: string }, unknown, UpdateLessonStatusInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parseUuid(req.params.id, 'lesson');
    const lesson = await updateLessonStatus(id, req.body.isPublished);
    res.status(200).json({ lesson });
  } catch (error) {
    next(error);
  }
}

export async function reorderLessonsHandler(
  req: Request<{ moduleId: string }, unknown, ReorderIdsInput>,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const moduleId = parseUuid(req.params.moduleId, 'module');
    const lessons = await reorderLessons(moduleId, req.body.orderedIds);
    res.status(200).json({ lessons });
  } catch (error) {
    next(error);
  }
}
