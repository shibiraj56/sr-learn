import { Router } from 'express';
import { createBatchSchema, updateBatchSchema } from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  createBatchHandler,
  getBatchHandler,
  listBatchesHandler,
  updateBatchHandler,
} from './batches.controller.js';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listBatchesHandler);
router.post('/', validateBody(createBatchSchema), createBatchHandler);
router.get('/:id', getBatchHandler);
router.patch('/:id', validateBody(updateBatchSchema), updateBatchHandler);

export const batchesRouter = router;
