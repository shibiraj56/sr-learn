import { Router } from 'express';
import { createAssignmentSchema, updateAssignmentSchema } from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  createAssignmentHandler,
  getAssignmentHandler,
  listAssignmentsHandler,
  updateAssignmentHandler,
} from './assignments.controller.js';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listAssignmentsHandler);
router.post('/', validateBody(createAssignmentSchema), createAssignmentHandler);
router.get('/:id', getAssignmentHandler);
router.patch('/:id', validateBody(updateAssignmentSchema), updateAssignmentHandler);

export const assignmentsRouter = router;
