import { Router } from 'express';
import { createTrackSchema, updateTrackSchema, updateTrackStatusSchema } from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import {
  createTrackHandler,
  getTrackHandler,
  listTracksHandler,
  updateTrackHandler,
  updateTrackStatusHandler,
} from './tracks.controller.js';

const router = Router();

router.use(authenticate, requireRole('ADMIN'));

router.get('/', listTracksHandler);
router.post('/', validateBody(createTrackSchema), createTrackHandler);
router.get('/:id', getTrackHandler);
router.patch('/:id', validateBody(updateTrackSchema), updateTrackHandler);
router.patch('/:id/status', validateBody(updateTrackStatusSchema), updateTrackStatusHandler);

export const tracksRouter = router;
