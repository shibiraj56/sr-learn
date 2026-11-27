import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  createCertificateTemplateSchema,
  issueCertificateSchema,
  reissueCertificateSchema,
  revokeCertificateSchema,
  updateCertificateTemplateSchema,
} from '@sr-learn/shared';
import { AppError } from '../../utils/appError.js';
import * as certificatesService from './certificates.service.js';

const uuidSchema = z.string().uuid('Invalid ID');

function parseUuid(raw: string | string[] | undefined, label = 'ID'): string {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError(400, `Invalid ${label}`, 'INVALID_ID');
  }
  return parsed.data;
}

export async function listTemplatesHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const templates = await certificatesService.listCertificateTemplates();
    res.status(200).json({ templates });
  } catch (err) {
    next(err);
  }
}

export async function createTemplateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const body = createCertificateTemplateSchema.parse(req.body);
    const template = await certificatesService.createCertificateTemplate(body);
    res.status(201).json({ template });
  } catch (err) {
    next(err);
  }
}

export async function updateTemplateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'template ID');
    const body = updateCertificateTemplateSchema.parse(req.body);
    const template = await certificatesService.updateCertificateTemplate(id, body);
    res.status(200).json({ template });
  } catch (err) {
    next(err);
  }
}

export async function previewTemplateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'template ID');
    const buffer = await certificatesService.generateTemplatePreviewPdf(id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="certificate-preview.pdf"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
}

export async function listCertificatesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const certificates = await certificatesService.listCertificates({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      batchId: typeof req.query.batchId === 'string' ? req.query.batchId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      issueDate: typeof req.query.issueDate === 'string' ? req.query.issueDate : undefined,
    });
    res.status(200).json({ certificates });
  } catch (err) {
    next(err);
  }
}

export async function getCertificateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'certificate ID');
    const certificate = await certificatesService.getCertificateById(id);
    res.status(200).json({ certificate });
  } catch (err) {
    next(err);
  }
}

export async function issueCertificateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const completionId = parseUuid(req.params.id, 'completion ID');
    const body = issueCertificateSchema.parse(req.body ?? {});
    const certificate = await certificatesService.issueCertificate(
      completionId,
      req.user!.id,
      body,
    );
    res.status(201).json({ certificate });
  } catch (err) {
    next(err);
  }
}

export async function revokeCertificateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'certificate ID');
    const body = revokeCertificateSchema.parse(req.body);
    const certificate = await certificatesService.revokeCertificate(id, req.user!.id, body);
    res.status(200).json({ certificate });
  } catch (err) {
    next(err);
  }
}

export async function reissueCertificateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const id = parseUuid(req.params.id, 'certificate ID');
    const body = reissueCertificateSchema.parse(req.body);
    const certificate = await certificatesService.reissueCertificate(id, req.user!.id, body);
    res.status(201).json({ certificate });
  } catch (err) {
    next(err);
  }
}

export async function downloadAdminCertificateHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const id = parseUuid(req.params.id, 'certificate ID');
    const result = await certificatesService.getCertificatePdfDownload(id, req.user!.id, 'ADMIN');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (result.mode === 'r2') {
      res.status(200).json({
        downloadUrl: result.downloadUrl,
        fileName: result.fileName,
        expiresInSeconds: result.expiresInSeconds,
      });
      return;
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${result.fileName}"`);
    res.status(200).send(result.buffer);
  } catch (err) {
    next(err);
  }
}

export async function verifyPublicCertificateHandler(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const token =
      typeof req.params.verificationToken === 'string' ? req.params.verificationToken : '';
    const verification = await certificatesService.verifyPublicCertificate(token);
    res.status(verification.status === 'INVALID' ? 404 : 200).json({ verification });
  } catch (err) {
    next(err);
  }
}
