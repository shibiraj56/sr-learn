import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type {
  CertificateTemplateDTO,
  CertificateType,
  PublicCertificateVerificationDTO,
} from '@sr-learn/shared';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { generateCertificatePdfBuffer } from '../../services/certificatePdf.service.js';
import { certificateStorageService } from '../../services/certificateStorage.service.js';
import { PRESIGNED_DOWNLOAD_EXPIRY_SECONDS } from '../../services/storage.service.js';
import { AppError } from '../../utils/appError.js';
import { serializeCertificate } from '../completions/completions.service.js';

function getVerificationUrl(token: string): string {
  const base = env.corsOrigins[0] || 'http://localhost:5173';
  return `${base.replace(/\/$/, '')}/verify/${token}`;
}

function serializeTemplate(t: {
  id: string;
  name: string;
  isDefault: boolean;
  title: string;
  organizationName: string;
  companyLogoUrl: string | null;
  tagline: string;
  description: string;
  signatureName: string;
  signatureDesignation: string;
  secondSignatureName: string | null;
  secondSignatureDesignation: string | null;
  backgroundStyle: string;
  primaryColor: string;
  secondaryColor: string;
  footerText: string;
  showVerificationQr: boolean;
  createdAt: Date;
  updatedAt: Date;
}): CertificateTemplateDTO {
  return {
    id: t.id,
    name: t.name,
    isDefault: t.isDefault,
    title: t.title,
    organizationName: t.organizationName,
    companyLogoUrl: t.companyLogoUrl,
    tagline: t.tagline,
    description: t.description,
    signatureName: t.signatureName,
    signatureDesignation: t.signatureDesignation,
    secondSignatureName: t.secondSignatureName,
    secondSignatureDesignation: t.secondSignatureDesignation,
    backgroundStyle: t.backgroundStyle,
    primaryColor: t.primaryColor,
    secondaryColor: t.secondaryColor,
    footerText: t.footerText,
    showVerificationQr: t.showVerificationQr,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

export async function ensureDefaultCertificateTemplate() {
  const existing = await prisma.certificateTemplate.findFirst({
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });
  if (existing) {
    return existing;
  }

  return prisma.certificateTemplate.create({
    data: {
      name: 'SR CODE LABS Default',
      isDefault: true,
      title: 'Certificate of Internship Completion',
      organizationName: 'SR CODE LABS',
      tagline: 'BUILD. INNOVATE. SCALE.',
      description:
        'has successfully completed the structured internship program, demonstrating practical engineering proficiency across curriculum modules, assessments, and milestone projects.',
      signatureName: 'Program Director',
      signatureDesignation: 'SR CODE LABS',
      backgroundStyle: 'CLASSIC_PURPLE',
      primaryColor: '#7C3AED',
      secondaryColor: '#09090B',
      footerText: 'Verified via SR Learn — SR CODE LABS',
      showVerificationQr: true,
    },
  });
}

export async function listCertificateTemplates() {
  await ensureDefaultCertificateTemplate();
  const rows = await prisma.certificateTemplate.findMany({
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
  return rows.map(serializeTemplate);
}

export async function createCertificateTemplate(input: {
  name: string;
  isDefault: boolean;
  title: string;
  organizationName: string;
  companyLogoUrl?: string | null;
  tagline: string;
  description: string;
  signatureName: string;
  signatureDesignation: string;
  secondSignatureName?: string | null;
  secondSignatureDesignation?: string | null;
  backgroundStyle: string;
  primaryColor: string;
  secondaryColor: string;
  footerText: string;
  showVerificationQr: boolean;
}) {
  const created = await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.certificateTemplate.updateMany({
        where: { isDefault: true },
        data: { isDefault: false },
      });
    }
    return tx.certificateTemplate.create({
      data: {
        name: input.name,
        isDefault: input.isDefault,
        title: input.title,
        organizationName: input.organizationName,
        companyLogoUrl: input.companyLogoUrl ?? null,
        tagline: input.tagline,
        description: input.description,
        signatureName: input.signatureName,
        signatureDesignation: input.signatureDesignation,
        secondSignatureName: input.secondSignatureName ?? null,
        secondSignatureDesignation: input.secondSignatureDesignation ?? null,
        backgroundStyle: input.backgroundStyle,
        primaryColor: input.primaryColor,
        secondaryColor: input.secondaryColor,
        footerText: input.footerText,
        showVerificationQr: input.showVerificationQr,
      },
    });
  });
  return serializeTemplate(created);
}

export async function updateCertificateTemplate(
  id: string,
  input: Partial<Parameters<typeof createCertificateTemplate>[0]>,
) {
  const existing = await prisma.certificateTemplate.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Certificate template not found');
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.certificateTemplate.updateMany({
        where: { isDefault: true, id: { not: id } },
        data: { isDefault: false },
      });
    }
    return tx.certificateTemplate.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.organizationName !== undefined
          ? { organizationName: input.organizationName }
          : {}),
        ...(input.companyLogoUrl !== undefined ? { companyLogoUrl: input.companyLogoUrl } : {}),
        ...(input.tagline !== undefined ? { tagline: input.tagline } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.signatureName !== undefined ? { signatureName: input.signatureName } : {}),
        ...(input.signatureDesignation !== undefined
          ? { signatureDesignation: input.signatureDesignation }
          : {}),
        ...(input.secondSignatureName !== undefined
          ? { secondSignatureName: input.secondSignatureName }
          : {}),
        ...(input.secondSignatureDesignation !== undefined
          ? { secondSignatureDesignation: input.secondSignatureDesignation }
          : {}),
        ...(input.backgroundStyle !== undefined ? { backgroundStyle: input.backgroundStyle } : {}),
        ...(input.primaryColor !== undefined ? { primaryColor: input.primaryColor } : {}),
        ...(input.secondaryColor !== undefined ? { secondaryColor: input.secondaryColor } : {}),
        ...(input.footerText !== undefined ? { footerText: input.footerText } : {}),
        ...(input.showVerificationQr !== undefined
          ? { showVerificationQr: input.showVerificationQr }
          : {}),
      },
    });
  });

  return serializeTemplate(updated);
}

export async function generateTemplatePreviewPdf(templateId: string): Promise<Buffer> {
  const template = await prisma.certificateTemplate.findUnique({ where: { id: templateId } });
  if (!template) {
    throw new AppError(404, 'Certificate template not found');
  }

  return generateCertificatePdfBuffer({
    title: template.title,
    organizationName: template.organizationName,
    tagline: template.tagline,
    description: template.description,
    studentName: 'Alex Morgan (Preview)',
    programName: 'SR CODE LABS Internship Program',
    trackName: 'Full Stack Development',
    duration: '8 Weeks',
    issueDate: new Date(),
    completionDate: new Date(),
    certificateNumber: 'SRL-PREVIEW-0001',
    verificationUrl: getVerificationUrl('preview-sample-token'),
    signatureName: template.signatureName,
    signatureDesignation: template.signatureDesignation,
    secondSignatureName: template.secondSignatureName,
    secondSignatureDesignation: template.secondSignatureDesignation,
    primaryColor: template.primaryColor,
    secondaryColor: template.secondaryColor,
    footerText: template.footerText,
    showVerificationQr: template.showVerificationQr,
  });
}

function generateCertificateNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `SRL-${year}-${suffix}`;
}

function generateVerificationToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

function formatDurationSnapshot(
  start?: Date | null,
  end?: Date | null,
  weeks?: number | null,
): string {
  if (weeks) return `${weeks} Weeks`;
  if (start && end) {
    const days = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
    return `${days} Days`;
  }
  return 'Internship Program';
}

export async function issueCertificate(
  completionId: string,
  adminId: string,
  input: {
    templateId?: string | null;
    certificateType: CertificateType;
    title?: string;
    programNameSnapshot?: string;
  },
) {
  const completion = await prisma.internshipCompletion.findUnique({
    where: { id: completionId },
    include: {
      student: { include: { studentProfile: true } },
      track: true,
      batch: true,
      certificates: { where: { status: 'ISSUED' } },
    },
  });

  if (!completion) {
    throw new AppError(404, 'Completion record not found');
  }
  if (completion.status !== 'APPROVED') {
    throw new AppError(
      400,
      'Completion must be approved by an administrator before issuing a certificate',
    );
  }
  if (completion.certificates.length > 0) {
    throw new AppError(
      409,
      'An active certificate has already been issued for this completion. Use reissue to replace it.',
    );
  }

  const template = input.templateId
    ? await prisma.certificateTemplate.findUnique({ where: { id: input.templateId } })
    : await ensureDefaultCertificateTemplate();
  if (!template) {
    throw new AppError(404, 'Certificate template not found');
  }

  const certificateNumber = generateCertificateNumber();
  const verificationToken = generateVerificationToken();
  const issueDate = new Date();
  const completionDate = completion.completionDate ?? issueDate;
  const studentNameSnapshot = completion.student.fullName;
  const trackNameSnapshot = completion.track?.name ?? 'Internship Track';
  const programNameSnapshot =
    input.programNameSnapshot ??
    (completion.batch
      ? `${completion.batch.name} (${completion.batch.code})`
      : 'SR CODE LABS Internship Program');
  const title = input.title ?? template.title;
  const durationSnapshot = formatDurationSnapshot(
    completion.student.studentProfile?.internshipStartDate ?? completion.batch?.startDate,
    completion.student.studentProfile?.internshipEndDate ?? completion.batch?.endDate,
    completion.track?.recommendedDurationWeeks,
  );
  const storageKey = `${crypto.randomUUID()}.pdf`;

  const pdfBuffer = await generateCertificatePdfBuffer({
    title,
    organizationName: template.organizationName,
    tagline: template.tagline,
    description: template.description,
    studentName: studentNameSnapshot,
    programName: programNameSnapshot,
    trackName: trackNameSnapshot,
    duration: durationSnapshot,
    issueDate,
    completionDate,
    certificateNumber,
    verificationUrl: getVerificationUrl(verificationToken),
    signatureName: template.signatureName,
    signatureDesignation: template.signatureDesignation,
    secondSignatureName: template.secondSignatureName,
    secondSignatureDesignation: template.secondSignatureDesignation,
    primaryColor: template.primaryColor,
    secondaryColor: template.secondaryColor,
    footerText: template.footerText,
    showVerificationQr: template.showVerificationQr,
  });

  await certificateStorageService.savePdf(storageKey, pdfBuffer);

  const created = await prisma.$transaction(async (tx) => {
    const cert = await tx.certificate.create({
      data: {
        completionId,
        studentId: completion.studentId,
        templateId: template.id,
        certificateNumber,
        verificationToken,
        certificateType: input.certificateType,
        title,
        studentNameSnapshot,
        programNameSnapshot,
        trackNameSnapshot,
        durationSnapshot,
        issueDate,
        completionDate,
        issuedById: adminId,
        status: 'ISSUED',
        pdfStorageKey: storageKey,
      },
      include: { issuedBy: { select: { fullName: true } } },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: 'CERTIFICATE_ISSUED',
        entityType: 'Certificate',
        entityId: cert.id,
        details: {
          certificateNumber,
          studentId: completion.studentId,
          completionId,
        },
      },
    });

    return cert;
  });

  return serializeCertificate(created);
}

export async function revokeCertificate(
  certificateId: string,
  adminId: string,
  input: { revocationReason: string },
) {
  const existing = await prisma.certificate.findUnique({ where: { id: certificateId } });
  if (!existing) {
    throw new AppError(404, 'Certificate not found');
  }
  if (existing.status === 'REVOKED') {
    throw new AppError(400, 'Certificate is already revoked');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const cert = await tx.certificate.update({
      where: { id: certificateId },
      data: {
        status: 'REVOKED',
        revokedAt: new Date(),
        revocationReason: input.revocationReason,
      },
      include: { issuedBy: { select: { fullName: true } } },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: 'CERTIFICATE_REVOKED',
        entityType: 'Certificate',
        entityId: certificateId,
        details: {
          certificateNumber: existing.certificateNumber,
          revocationReason: input.revocationReason,
        },
      },
    });

    return cert;
  });

  return serializeCertificate(updated);
}

export async function reissueCertificate(
  certificateId: string,
  adminId: string,
  input: {
    correctionReason: string;
    templateId?: string | null;
    studentNameSnapshot?: string;
    programNameSnapshot?: string;
    trackNameSnapshot?: string;
    title?: string;
  },
) {
  const oldCert = await prisma.certificate.findUnique({
    where: { id: certificateId },
    include: { completion: true },
  });
  if (!oldCert) {
    throw new AppError(404, 'Original certificate not found');
  }

  const template = input.templateId
    ? await prisma.certificateTemplate.findUnique({ where: { id: input.templateId } })
    : oldCert.templateId
      ? await prisma.certificateTemplate.findUnique({ where: { id: oldCert.templateId } })
      : await ensureDefaultCertificateTemplate();

  if (!template) {
    throw new AppError(404, 'Certificate template not found');
  }

  const certificateNumber = generateCertificateNumber();
  const verificationToken = generateVerificationToken();
  const issueDate = new Date();
  const studentNameSnapshot = input.studentNameSnapshot ?? oldCert.studentNameSnapshot;
  const programNameSnapshot = input.programNameSnapshot ?? oldCert.programNameSnapshot;
  const trackNameSnapshot = input.trackNameSnapshot ?? oldCert.trackNameSnapshot;
  const title = input.title ?? oldCert.title;
  const storageKey = `${crypto.randomUUID()}.pdf`;

  const pdfBuffer = await generateCertificatePdfBuffer({
    title,
    organizationName: template.organizationName,
    tagline: template.tagline,
    description: template.description,
    studentName: studentNameSnapshot,
    programName: programNameSnapshot,
    trackName: trackNameSnapshot,
    duration: oldCert.durationSnapshot,
    issueDate,
    completionDate: oldCert.completionDate,
    certificateNumber,
    verificationUrl: getVerificationUrl(verificationToken),
    signatureName: template.signatureName,
    signatureDesignation: template.signatureDesignation,
    secondSignatureName: template.secondSignatureName,
    secondSignatureDesignation: template.secondSignatureDesignation,
    primaryColor: template.primaryColor,
    secondaryColor: template.secondaryColor,
    footerText: template.footerText,
    showVerificationQr: template.showVerificationQr,
  });

  await certificateStorageService.savePdf(storageKey, pdfBuffer);

  const newCert = await prisma.$transaction(async (tx) => {
    const created = await tx.certificate.create({
      data: {
        completionId: oldCert.completionId,
        studentId: oldCert.studentId,
        templateId: template.id,
        certificateNumber,
        verificationToken,
        certificateType: oldCert.certificateType,
        title,
        studentNameSnapshot,
        programNameSnapshot,
        trackNameSnapshot,
        durationSnapshot: oldCert.durationSnapshot,
        issueDate,
        completionDate: oldCert.completionDate,
        issuedById: adminId,
        status: 'ISSUED',
        pdfStorageKey: storageKey,
        replacesCertificateId: oldCert.id,
        correctionReason: input.correctionReason,
      },
      include: { issuedBy: { select: { fullName: true } } },
    });

    await tx.certificate.update({
      where: { id: oldCert.id },
      data: {
        ...(oldCert.status === 'ISSUED'
          ? {
              status: 'REVOKED',
              revokedAt: new Date(),
              revocationReason: `Superseded by ${certificateNumber}: ${input.correctionReason}`,
            }
          : {}),
        replacedByCertificateId: created.id,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: 'CERTIFICATE_REISSUED',
        entityType: 'Certificate',
        entityId: created.id,
        details: {
          oldCertificateId: oldCert.id,
          oldCertificateNumber: oldCert.certificateNumber,
          newCertificateNumber: certificateNumber,
          correctionReason: input.correctionReason,
        },
      },
    });

    return created;
  });

  return serializeCertificate(newCert);
}

export async function listCertificates(filters: {
  search?: string;
  batchId?: string;
  status?: string;
  issueDate?: string;
}) {
  const where: Prisma.CertificateWhereInput = {};
  if (filters.status) {
    where.status = filters.status as Prisma.EnumCertificateStatusFilter;
  }
  if (filters.batchId) {
    where.completion = { batchId: filters.batchId };
  }
  if (filters.search) {
    where.OR = [
      { certificateNumber: { contains: filters.search, mode: 'insensitive' } },
      { studentNameSnapshot: { contains: filters.search, mode: 'insensitive' } },
      { student: { fullName: { contains: filters.search, mode: 'insensitive' } } },
      { student: { email: { contains: filters.search, mode: 'insensitive' } } },
    ];
  }
  if (filters.issueDate) {
    const d = new Date(filters.issueDate);
    if (!Number.isNaN(d.getTime())) {
      const next = new Date(d.getTime() + 86400000);
      where.issueDate = { gte: d, lt: next };
    }
  }

  const rows = await prisma.certificate.findMany({
    where,
    include: { issuedBy: { select: { fullName: true } } },
    orderBy: { issueDate: 'desc' },
  });
  return rows.map(serializeCertificate);
}

export async function getCertificateById(id: string) {
  const row = await prisma.certificate.findUnique({
    where: { id },
    include: { issuedBy: { select: { fullName: true } } },
  });
  if (!row) {
    throw new AppError(404, 'Certificate not found');
  }
  return serializeCertificate(row);
}

export async function listStudentCertificates(studentId: string) {
  const rows = await prisma.certificate.findMany({
    where: { studentId },
    include: { issuedBy: { select: { fullName: true } } },
    orderBy: { issueDate: 'desc' },
  });
  return rows.map(serializeCertificate);
}

export async function getStudentCertificateById(studentId: string, certificateId: string) {
  const row = await prisma.certificate.findFirst({
    where: { id: certificateId, studentId },
    include: { issuedBy: { select: { fullName: true } } },
  });
  if (!row) {
    throw new AppError(404, 'Certificate not found');
  }
  return serializeCertificate(row);
}

export async function getCertificatePdfDownload(
  certificateId: string,
  requesterId: string,
  requesterRole: 'ADMIN' | 'STUDENT',
) {
  const cert = await prisma.certificate.findUnique({
    where: { id: certificateId },
  });
  if (!cert) {
    throw new AppError(404, 'Certificate not found');
  }
  if (requesterRole === 'STUDENT' && cert.studentId !== requesterId) {
    throw new AppError(403, 'You do not have permission to download this certificate');
  }
  if (cert.status === 'REVOKED') {
    throw new AppError(403, 'Revoked certificates cannot be downloaded', 'CERTIFICATE_REVOKED');
  }

  const fileName = `${cert.certificateNumber}.pdf`;
  if (certificateStorageService.providerName === 'r2') {
    const downloadUrl = await certificateStorageService.createPresignedDownloadUrl(
      cert.pdfStorageKey,
      fileName,
      PRESIGNED_DOWNLOAD_EXPIRY_SECONDS,
    );
    return {
      mode: 'r2' as const,
      fileName,
      downloadUrl,
      expiresInSeconds: PRESIGNED_DOWNLOAD_EXPIRY_SECONDS,
    };
  }

  const buffer = await certificateStorageService.readPdf(cert.pdfStorageKey);
  return {
    mode: 'local' as const,
    fileName,
    buffer,
  };
}

export async function verifyPublicCertificate(
  verificationToken: string,
): Promise<PublicCertificateVerificationDTO> {
  if (!verificationToken || verificationToken.length < 16) {
    return {
      valid: false,
      status: 'INVALID',
      certificateNumber: null,
      studentName: null,
      programName: null,
      trackName: null,
      duration: null,
      issueDate: null,
      completionDate: null,
      issuingOrganization: null,
      tagline: null,
      revokedAt: null,
      revocationReason: null,
    };
  }

  const cert = await prisma.certificate.findUnique({
    where: { verificationToken },
    select: {
      certificateNumber: true,
      studentNameSnapshot: true,
      programNameSnapshot: true,
      trackNameSnapshot: true,
      durationSnapshot: true,
      issueDate: true,
      completionDate: true,
      status: true,
      revokedAt: true,
      revocationReason: true,
      template: {
        select: {
          organizationName: true,
          tagline: true,
        },
      },
    },
  });

  if (!cert) {
    return {
      valid: false,
      status: 'INVALID',
      certificateNumber: null,
      studentName: null,
      programName: null,
      trackName: null,
      duration: null,
      issueDate: null,
      completionDate: null,
      issuingOrganization: null,
      tagline: null,
      revokedAt: null,
      revocationReason: null,
    };
  }

  const isRevoked = cert.status === 'REVOKED';

  return {
    valid: !isRevoked,
    status: isRevoked ? 'REVOKED' : 'VALID',
    certificateNumber: cert.certificateNumber,
    studentName: cert.studentNameSnapshot,
    programName: cert.programNameSnapshot,
    trackName: cert.trackNameSnapshot,
    duration: cert.durationSnapshot,
    issueDate: cert.issueDate.toISOString(),
    completionDate: cert.completionDate.toISOString(),
    issuingOrganization: cert.template?.organizationName ?? 'SR CODE LABS',
    tagline: cert.template?.tagline ?? 'BUILD. INNOVATE. SCALE.',
    revokedAt: cert.revokedAt ? cert.revokedAt.toISOString() : null,
    revocationReason: cert.revocationReason,
  };
}
