import { Router } from 'express';
import {
  createStudentSchema,
  updateStudentSchema,
  updateStudentStatusSchema,
} from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  createStudentHandler,
  getStudentHandler,
  listStudentsHandler,
  updateStudentHandler,
  updateStudentStatusHandler,
} from './students.controller.js';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listStudentsHandler);
router.post('/', validateBody(createStudentSchema), createStudentHandler);
router.get('/:id', getStudentHandler);
router.patch('/:id', validateBody(updateStudentSchema), updateStudentHandler);
router.patch('/:id/status', validateBody(updateStudentStatusSchema), updateStudentStatusHandler);

export const studentsRouter = router;
