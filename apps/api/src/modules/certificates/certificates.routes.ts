import { Router } from 'express';
import {
  createCertificateTemplateSchema,
  reissueCertificateSchema,
  revokeCertificateSchema,
  updateCertificateTemplateSchema,
} from '@sr-learn/shared';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { publicVerifyLimiter, sensitiveActionLimiter } from '../../middleware/rateLimit.js';
import { validateBody } from '../../middleware/validate.js';
import {
  createTemplateHandler,
  downloadAdminCertificateHandler,
  getCertificateHandler,
  listCertificatesHandler,
  listTemplatesHandler,
  previewTemplateHandler,
  reissueCertificateHandler,
  revokeCertificateHandler,
  updateTemplateHandler,
  verifyPublicCertificateHandler,
} from './certificates.controller.js';

const certificateTemplatesRouter = Router();
certificateTemplatesRouter.use(authenticate, requireRole('ADMIN'));
certificateTemplatesRouter.get('/', listTemplatesHandler);
certificateTemplatesRouter.post(
  '/',
  validateBody(createCertificateTemplateSchema),
  createTemplateHandler,
);
certificateTemplatesRouter.patch(
  '/:id',
  validateBody(updateCertificateTemplateSchema),
  updateTemplateHandler,
);
certificateTemplatesRouter.post('/:id/preview', previewTemplateHandler);

const certificatesRouter = Router();
certificatesRouter.use(authenticate, requireRole('ADMIN'));
certificatesRouter.get('/', listCertificatesHandler);
certificatesRouter.get('/:id', getCertificateHandler);
certificatesRouter.post(
  '/:id/revoke',
  sensitiveActionLimiter,
  validateBody(revokeCertificateSchema),
  revokeCertificateHandler,
);
certificatesRouter.post(
  '/:id/reissue',
  sensitiveActionLimiter,
  validateBody(reissueCertificateSchema),
  reissueCertificateHandler,
);
certificatesRouter.get('/:id/download', downloadAdminCertificateHandler);

const publicCertificatesRouter = Router();
publicCertificatesRouter.get(
  '/verify/:verificationToken',
  publicVerifyLimiter,
  verifyPublicCertificateHandler,
);

export { certificateTemplatesRouter, certificatesRouter, publicCertificatesRouter };
