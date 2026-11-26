import { Router } from 'express';
import {
  assignProjectSchema,
  createProjectMilestoneSchema,
  createProjectReviewSchema,
  createProjectSchema,
  reorderMilestonesSchema,
  updateProjectMilestoneSchema,
  updateProjectSchema,
} from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  archiveProjectHandler,
  assignProjectHandler,
  createMilestoneHandler,
  createProjectHandler,
  deleteMilestoneHandler,
  deleteProjectHandler,
  getProjectHandler,
  getSubmissionReviewHandler,
  listProjectAssignmentsHandler,
  listProjectsHandler,
  publishProjectHandler,
  reorderMilestonesHandler,
  reviewSubmissionHandler,
  updateMilestoneHandler,
  updateProjectHandler,
} from './projects.controller.js';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listProjectsHandler);
router.post('/', validateBody(createProjectSchema), createProjectHandler);
router.get('/submissions/:submissionId', getSubmissionReviewHandler);
router.post(
  '/submissions/:submissionId/review',
  validateBody(createProjectReviewSchema),
  reviewSubmissionHandler,
);
router.get('/:id', getProjectHandler);
router.patch('/:id', validateBody(updateProjectSchema), updateProjectHandler);
router.delete('/:id', deleteProjectHandler);
router.post('/:id/publish', publishProjectHandler);
router.post('/:id/archive', archiveProjectHandler);
router.post('/:id/milestones', validateBody(createProjectMilestoneSchema), createMilestoneHandler);
router.patch(
  '/:id/milestones/reorder',
  validateBody(reorderMilestonesSchema),
  reorderMilestonesHandler,
);
router.patch(
  '/:id/milestones/:milestoneId',
  validateBody(updateProjectMilestoneSchema),
  updateMilestoneHandler,
);
router.delete('/:id/milestones/:milestoneId', deleteMilestoneHandler);
router.post('/:id/assign', validateBody(assignProjectSchema), assignProjectHandler);
router.get('/:id/assignments', listProjectAssignmentsHandler);

export const projectsRouter = router;
