import { Router } from 'express';
import {
  createQuestionSchema,
  createQuizSchema,
  reorderIdsSchema,
  updateQuestionSchema,
  updateQuizSchema,
} from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  archiveQuizHandler,
  createQuestionHandler,
  createQuizHandler,
  deleteQuestionHandler,
  deleteQuizHandler,
  getQuizHandler,
  listQuizzesHandler,
  publishQuizHandler,
  reorderQuestionsHandler,
  updateQuestionHandler,
  updateQuizHandler,
} from './quizzes.controller.js';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listQuizzesHandler);
router.post('/', validateBody(createQuizSchema), createQuizHandler);
router.get('/:id', getQuizHandler);
router.patch('/:id', validateBody(updateQuizSchema), updateQuizHandler);
router.delete('/:id', deleteQuizHandler);
router.post('/:id/publish', publishQuizHandler);
router.post('/:id/archive', archiveQuizHandler);

router.post('/:id/questions', validateBody(createQuestionSchema), createQuestionHandler);
router.patch('/:id/questions/reorder', validateBody(reorderIdsSchema), reorderQuestionsHandler);
router.patch(
  '/:id/questions/:questionId',
  validateBody(updateQuestionSchema),
  updateQuestionHandler,
);
router.delete('/:id/questions/:questionId', deleteQuestionHandler);

export const quizzesRouter = router;
