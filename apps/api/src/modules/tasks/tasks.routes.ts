import { Router } from 'express';
import {
  createAssignmentReviewSchema,
  createAssignmentTaskSchema,
  updateAssignmentTaskSchema,
} from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  archiveAdminTaskHandler,
  createAdminTaskHandler,
  deleteAdminTaskHandler,
  downloadTaskFileHandler,
  getAdminSubmissionHandler,
  getAdminTaskHandler,
  listAdminTasksHandler,
  listTaskSubmissionsHandler,
  publishAdminTaskHandler,
  reviewSubmissionHandler,
  updateAdminTaskHandler,
} from './tasks.controller.js';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listAdminTasksHandler);
router.post('/', validateBody(createAssignmentTaskSchema), createAdminTaskHandler);
router.get('/submissions/:submissionId', getAdminSubmissionHandler);
router.post(
  '/submissions/:submissionId/review',
  validateBody(createAssignmentReviewSchema),
  reviewSubmissionHandler,
);
router.get('/files/:fileId', downloadTaskFileHandler);

router.get('/:id', getAdminTaskHandler);
router.patch('/:id', validateBody(updateAssignmentTaskSchema), updateAdminTaskHandler);
router.delete('/:id', deleteAdminTaskHandler);
router.post('/:id/publish', publishAdminTaskHandler);
router.post('/:id/archive', archiveAdminTaskHandler);
router.get('/:id/submissions', listTaskSubmissionsHandler);

export const tasksRouter = router;
