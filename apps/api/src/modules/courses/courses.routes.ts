import { Router } from 'express';
import {
  createCourseSchema,
  createLessonSchema,
  createModuleSchema,
  reorderIdsSchema,
  updateCourseSchema,
  updateCourseStatusSchema,
  updateLessonSchema,
  updateLessonStatusSchema,
  updateModuleSchema,
  updateModuleStatusSchema,
} from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  createCourseHandler,
  createLessonHandler,
  createModuleHandler,
  deleteLessonHandler,
  deleteModuleHandler,
  getCourseHandler,
  getLessonHandler,
  listCourseModulesHandler,
  listCoursesHandler,
  listModuleLessonsHandler,
  reorderLessonsHandler,
  reorderModulesHandler,
  updateCourseHandler,
  updateCourseStatusHandler,
  updateLessonHandler,
  updateLessonStatusHandler,
  updateModuleHandler,
  updateModuleStatusHandler,
} from './courses.controller.js';

export const coursesRouter = Router();
coursesRouter.use(authenticate, requireRole('ADMIN'));
coursesRouter.get('/', listCoursesHandler);
coursesRouter.post('/', validateBody(createCourseSchema), createCourseHandler);
coursesRouter.get('/:id', getCourseHandler);
coursesRouter.patch('/:id', validateBody(updateCourseSchema), updateCourseHandler);
coursesRouter.patch(
  '/:id/status',
  validateBody(updateCourseStatusSchema),
  updateCourseStatusHandler,
);
coursesRouter.get('/:courseId/modules', listCourseModulesHandler);
coursesRouter.post('/:courseId/modules', validateBody(createModuleSchema), createModuleHandler);
coursesRouter.patch(
  '/:courseId/modules/reorder',
  validateBody(reorderIdsSchema),
  reorderModulesHandler,
);

export const modulesRouter = Router();
modulesRouter.use(authenticate, requireRole('ADMIN'));
modulesRouter.patch('/:id', validateBody(updateModuleSchema), updateModuleHandler);
modulesRouter.delete('/:id', deleteModuleHandler);
modulesRouter.patch(
  '/:id/status',
  validateBody(updateModuleStatusSchema),
  updateModuleStatusHandler,
);
modulesRouter.get('/:moduleId/lessons', listModuleLessonsHandler);
modulesRouter.post('/:moduleId/lessons', validateBody(createLessonSchema), createLessonHandler);
modulesRouter.patch(
  '/:moduleId/lessons/reorder',
  validateBody(reorderIdsSchema),
  reorderLessonsHandler,
);

export const lessonsRouter = Router();
lessonsRouter.use(authenticate, requireRole('ADMIN'));
lessonsRouter.get('/:id', getLessonHandler);
lessonsRouter.patch('/:id', validateBody(updateLessonSchema), updateLessonHandler);
lessonsRouter.delete('/:id', deleteLessonHandler);
lessonsRouter.patch(
  '/:id/status',
  validateBody(updateLessonStatusSchema),
  updateLessonStatusHandler,
);
