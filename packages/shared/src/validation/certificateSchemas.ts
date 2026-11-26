import { z } from 'zod';
import { CERTIFICATE_TYPES, COMPLETION_REQUIREMENT_TYPES } from '../types/certificate.js';

export const upsertCompletionRequirementSchema = z.object({
  batchId: z.string().uuid().optional().nullable(),
  trackId: z.string().uuid().optional().nullable(),
  requirementType: z.enum(COMPLETION_REQUIREMENT_TYPES),
  isRequired: z.boolean().default(true),
  minimumScore: z.number().min(0).max(100).optional().nullable(),
  configuration: z.record(z.unknown()).optional().nullable(),
});

export const updateCompletionRequirementSchema = z.object({
  isRequired: z.boolean().optional(),
  minimumScore: z.number().min(0).max(100).optional().nullable(),
  configuration: z.record(z.unknown()).optional().nullable(),
});

export const approveCompletionSchema = z.object({
  adminNotes: z.string().trim().max(2000).optional().nullable(),
  completionDate: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), {
      message: 'Must be a valid ISO date string',
    }),
});

export const rejectCompletionSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(5, 'Rejection reason must be at least 5 characters')
    .max(2000),
  adminNotes: z.string().trim().max(2000).optional().nullable(),
});

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid 6-digit hex color (e.g. #7C3AED)');

export const createCertificateTemplateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  isDefault: z.boolean().default(false),
  title: z.string().trim().min(3).max(180).default('Certificate of Internship Completion'),
  organizationName: z.string().trim().min(2).max(150).default('SR CODE LABS'),
  companyLogoUrl: z.string().trim().max(500).optional().nullable(),
  tagline: z.string().trim().max(180).default('BUILD. INNOVATE. SCALE.'),
  description: z.string().trim().min(10).max(2000),
  signatureName: z.string().trim().min(2).max(120).default('Program Director'),
  signatureDesignation: z.string().trim().min(2).max(120).default('SR CODE LABS'),
  secondSignatureName: z.string().trim().max(120).optional().nullable(),
  secondSignatureDesignation: z.string().trim().max(120).optional().nullable(),
  backgroundStyle: z.string().trim().max(60).default('CLASSIC_PURPLE'),
  primaryColor: hexColorSchema.default('#7C3AED'),
  secondaryColor: hexColorSchema.default('#09090B'),
  footerText: z.string().trim().max(240).default('Verified via SR Learn — SR CODE LABS'),
  showVerificationQr: z.boolean().default(true),
});

export const updateCertificateTemplateSchema = createCertificateTemplateSchema.partial();

export const issueCertificateSchema = z.object({
  templateId: z.string().uuid().optional().nullable(),
  certificateType: z.enum(CERTIFICATE_TYPES).default('INTERNSHIP_COMPLETION'),
  title: z.string().trim().min(3).max(180).optional(),
  programNameSnapshot: z.string().trim().min(2).max(180).optional(),
});

export const revokeCertificateSchema = z.object({
  revocationReason: z
    .string()
    .trim()
    .min(5, 'Revocation reason must be at least 5 characters')
    .max(2000),
});

export const reissueCertificateSchema = z.object({
  correctionReason: z
    .string()
    .trim()
    .min(5, 'Correction reason must be at least 5 characters')
    .max(2000),
  templateId: z.string().uuid().optional().nullable(),
  studentNameSnapshot: z.string().trim().min(2).max(150).optional(),
  programNameSnapshot: z.string().trim().min(2).max(180).optional(),
  trackNameSnapshot: z.string().trim().min(2).max(150).optional(),
  title: z.string().trim().min(3).max(180).optional(),
});
