import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createCertificateTemplateSchema,
  reissueCertificateSchema,
  revokeCertificateSchema,
  updateCertificateTemplateSchema,
} from '@sr-learn/shared';
import { env } from '../../config/env.js';
import { authenticate, requireRole } from '../../middleware/auth.js';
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
  validateBody(revokeCertificateSchema),
  revokeCertificateHandler,
);
certificatesRouter.post(
  '/:id/reissue',
  validateBody(reissueCertificateSchema),
  reissueCertificateHandler,
);
certificatesRouter.get('/:id/download', downloadAdminCertificateHandler);

const publicVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 500 : 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: 'Too many verification requests. Please try again later.',
    code: 'RATE_LIMIT_EXCEEDED',
  },
});

const publicCertificatesRouter = Router();
publicCertificatesRouter.get(
  '/verify/:verificationToken',
  publicVerifyLimiter,
  verifyPublicCertificateHandler,
);

export { certificateTemplatesRouter, certificatesRouter, publicCertificatesRouter };
