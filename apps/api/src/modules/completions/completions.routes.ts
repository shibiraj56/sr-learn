import { Router } from 'express';
import {
  approveCompletionSchema,
  issueCertificateSchema,
  rejectCompletionSchema,
  updateCompletionRequirementSchema,
  upsertCompletionRequirementSchema,
} from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';
import { issueCertificateHandler } from '../certificates/certificates.controller.js';
import {
  approveCompletionHandler,
  createRequirementHandler,
  deleteRequirementHandler,
  getCompletionHandler,
  listCompletionsHandler,
  listRequirementsHandler,
  recalculateCompletionHandler,
  rejectCompletionHandler,
  updateRequirementHandler,
} from './completions.controller.js';

const completionsRouter = Router();
completionsRouter.use(authenticate, requireRole('ADMIN'));

completionsRouter.get('/', listCompletionsHandler);
completionsRouter.get('/:id', getCompletionHandler);
completionsRouter.post('/:id/recalculate', recalculateCompletionHandler);
completionsRouter.post(
  '/:id/approve',
  validateBody(approveCompletionSchema),
  approveCompletionHandler,
);
completionsRouter.post(
  '/:id/reject',
  validateBody(rejectCompletionSchema),
  rejectCompletionHandler,
);
completionsRouter.post(
  '/:id/certificates/issue',
  validateBody(issueCertificateSchema),
  issueCertificateHandler,
);

const requirementsRouter = Router();
requirementsRouter.use(authenticate, requireRole('ADMIN'));

requirementsRouter.get('/', listRequirementsHandler);
requirementsRouter.post(
  '/',
  validateBody(upsertCompletionRequirementSchema),
  createRequirementHandler,
);
requirementsRouter.patch(
  '/:id',
  validateBody(updateCompletionRequirementSchema),
  updateRequirementHandler,
);
requirementsRouter.delete('/:id', deleteRequirementHandler);

export { completionsRouter, requirementsRouter };
