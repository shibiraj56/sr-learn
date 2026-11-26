import { Prisma } from '@prisma/client';
import type {
  CertificateDTO,
  CertificateStatus,
  CertificateType,
  CompletionEvaluationBreakdownDTO,
  CompletionRequirementDTO,
  CompletionRequirementType,
  CompletionStatus,
  InternshipCompletionDTO,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { evaluateStudentEligibility } from './eligibility.service.js';

export function serializeCertificate(c: {
  id: string;
  completionId: string;
  studentId: string;
  templateId: string | null;
  certificateNumber: string;
  verificationToken: string;
  certificateType: string;
  title: string;
  studentNameSnapshot: string;
  programNameSnapshot: string;
  trackNameSnapshot: string;
  durationSnapshot: string;
  issueDate: Date;
  completionDate: Date;
  issuedById: string;
  status: string;
  revokedAt: Date | null;
  revocationReason: string | null;
  replacedByCertificateId: string | null;
  replacesCertificateId: string | null;
  correctionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  issuedBy?: { fullName: string } | null;
}): CertificateDTO {
  return {
    id: c.id,
    completionId: c.completionId,
    studentId: c.studentId,
    templateId: c.templateId,
    certificateNumber: c.certificateNumber,
    verificationToken: c.verificationToken,
    certificateType: c.certificateType as CertificateType,
    title: c.title,
    studentNameSnapshot: c.studentNameSnapshot,
    programNameSnapshot: c.programNameSnapshot,
    trackNameSnapshot: c.trackNameSnapshot,
    durationSnapshot: c.durationSnapshot,
    issueDate: c.issueDate.toISOString(),
    completionDate: c.completionDate.toISOString(),
    issuedById: c.issuedById,
    issuedByName: c.issuedBy?.fullName ?? null,
    status: c.status as CertificateStatus,
    revokedAt: c.revokedAt ? c.revokedAt.toISOString() : null,
    revocationReason: c.revocationReason,
    replacedByCertificateId: c.replacedByCertificateId,
    replacesCertificateId: c.replacesCertificateId,
    correctionReason: c.correctionReason,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

const completionInclude = {
  student: {
    select: {
      id: true,
      fullName: true,
      email: true,
      studentProfile: {
        select: { internshipStartDate: true, internshipEndDate: true },
      },
    },
  },
  batch: { select: { id: true, name: true, code: true, startDate: true, endDate: true } },
  track: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, fullName: true } },
  certificates: {
    include: { issuedBy: { select: { fullName: true } } },
    orderBy: { issueDate: 'desc' as const },
  },
};

function serializeCompletion(
  c: Prisma.InternshipCompletionGetPayload<{ include: typeof completionInclude }>,
): InternshipCompletionDTO {
  const certificates = c.certificates.map(serializeCertificate);
  const breakdown = (c.evaluationSnapshot as CompletionEvaluationBreakdownDTO | null) ?? {
    criteria: [],
    missingRequirements: [],
    courseProgressPercentage: 0,
    completedLessons: 0,
    totalLessons: 0,
    quizAveragePercentage: 0,
    passedQuizzes: 0,
    requiredQuizzesCount: 0,
    approvedAssignments: 0,
    requiredAssignmentsCount: 0,
    completedProjects: 0,
    requiredProjectsCount: 0,
    overallScorePercentage: 0,
    durationCompleted: false,
  };

  return {
    id: c.id,
    studentId: c.studentId,
    studentName: c.student.fullName,
    studentEmail: c.student.email,
    trackAssignmentId: c.trackAssignmentId,
    batchId: c.batchId,
    batchName: c.batch?.name ?? null,
    batchCode: c.batch?.code ?? null,
    trackId: c.trackId,
    trackName: c.track?.name ?? null,
    internshipStartDate:
      c.student.studentProfile?.internshipStartDate?.toISOString() ??
      c.batch?.startDate?.toISOString() ??
      null,
    internshipEndDate:
      c.student.studentProfile?.internshipEndDate?.toISOString() ??
      c.batch?.endDate?.toISOString() ??
      null,
    status: c.status as CompletionStatus,
    eligibilityPercentage: c.eligibilityPercentage,
    totalScore: c.totalScore,
    maximumScore: c.maximumScore,
    completionDate: c.completionDate ? c.completionDate.toISOString() : null,
    requestedAt: c.requestedAt ? c.requestedAt.toISOString() : null,
    reviewedAt: c.reviewedAt ? c.reviewedAt.toISOString() : null,
    reviewedById: c.reviewedById,
    reviewedByName: c.reviewedBy?.fullName ?? null,
    rejectionReason: c.rejectionReason,
    adminNotes: c.adminNotes,
    breakdown,
    certificates,
    latestCertificate: certificates[0] ?? null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

export async function syncMissingCompletions() {
  const activeAssignments = await prisma.studentTrackAssignment.findMany({
    where: { isCurrent: true, student: { isActive: true } },
    select: { id: true, studentId: true },
  });

  for (const a of activeAssignments) {
    const existing = await prisma.internshipCompletion.findUnique({
      where: {
        studentId_trackAssignmentId: {
          studentId: a.studentId,
          trackAssignmentId: a.id,
        },
      },
      select: { id: true },
    });
    if (!existing) {
      await evaluateStudentEligibility(a.studentId, a.id);
    }
  }
}

export async function listCompletions(filters: {
  search?: string;
  batchId?: string;
  trackId?: string;
  status?: string;
  certificateStatus?: string;
  completionDate?: string;
}) {
  await syncMissingCompletions();

  const where: Prisma.InternshipCompletionWhereInput = {};
  if (filters.batchId) where.batchId = filters.batchId;
  if (filters.trackId) where.trackId = filters.trackId;
  if (filters.status) where.status = filters.status as Prisma.EnumCompletionStatusFilter;
  if (filters.search) {
    where.student = {
      OR: [
        { fullName: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
      ],
    };
  }
  if (filters.certificateStatus === 'ISSUED') {
    where.certificates = { some: { status: 'ISSUED' } };
  } else if (filters.certificateStatus === 'REVOKED') {
    where.certificates = { some: { status: 'REVOKED' } };
  } else if (filters.certificateStatus === 'NONE') {
    where.certificates = { none: {} };
  }
  if (filters.completionDate) {
    const d = new Date(filters.completionDate);
    if (!Number.isNaN(d.getTime())) {
      const nextDay = new Date(d.getTime() + 86400000);
      where.completionDate = { gte: d, lt: nextDay };
    }
  }

  const rows = await prisma.internshipCompletion.findMany({
    where,
    include: completionInclude,
    orderBy: [{ updatedAt: 'desc' }],
  });

  return rows.map(serializeCompletion);
}

export async function getCompletionById(completionId: string) {
  const row = await prisma.internshipCompletion.findUnique({
    where: { id: completionId },
    include: completionInclude,
  });
  if (!row) {
    throw new AppError(404, 'Completion record not found');
  }
  return serializeCompletion(row);
}

export async function recalculateCompletionById(completionId: string) {
  const existing = await prisma.internshipCompletion.findUnique({
    where: { id: completionId },
    select: { studentId: true, trackAssignmentId: true },
  });
  if (!existing) {
    throw new AppError(404, 'Completion record not found');
  }

  await evaluateStudentEligibility(existing.studentId, existing.trackAssignmentId);
  return getCompletionById(completionId);
}

export async function approveCompletion(
  completionId: string,
  adminId: string,
  input: { adminNotes?: string | null; completionDate?: string | null },
) {
  const existing = await prisma.internshipCompletion.findUnique({
    where: { id: completionId },
  });
  if (!existing) {
    throw new AppError(404, 'Completion record not found');
  }
  if (existing.status === 'APPROVED') {
    throw new AppError(400, 'Completion has already been approved');
  }

  const evalResult = await evaluateStudentEligibility(
    existing.studentId,
    existing.trackAssignmentId,
  );
  if (!evalResult.isEligible) {
    throw new AppError(
      400,
      `Student is not eligible for completion: ${evalResult.breakdown.missingRequirements.join('; ')}`,
    );
  }

  const finalCompletionDate = input.completionDate
    ? new Date(input.completionDate)
    : (evalResult.completion.completionDate ?? new Date());

  await prisma.$transaction(async (tx) => {
    await tx.internshipCompletion.update({
      where: { id: completionId },
      data: {
        status: 'APPROVED',
        reviewedById: adminId,
        reviewedAt: new Date(),
        completionDate: finalCompletionDate,
        adminNotes: input.adminNotes ?? null,
        rejectionReason: null,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: 'COMPLETION_APPROVED',
        entityType: 'InternshipCompletion',
        entityId: completionId,
        details: {
          studentId: existing.studentId,
          completionDate: finalCompletionDate.toISOString(),
        },
      },
    });
  });

  return getCompletionById(completionId);
}

export async function rejectCompletion(
  completionId: string,
  adminId: string,
  input: { rejectionReason: string; adminNotes?: string | null },
) {
  const existing = await prisma.internshipCompletion.findUnique({
    where: { id: completionId },
  });
  if (!existing) {
    throw new AppError(404, 'Completion record not found');
  }
  if (existing.status === 'APPROVED') {
    throw new AppError(400, 'Cannot reject an already approved completion');
  }

  await prisma.$transaction(async (tx) => {
    await tx.internshipCompletion.update({
      where: { id: completionId },
      data: {
        status: 'REJECTED',
        reviewedById: adminId,
        reviewedAt: new Date(),
        rejectionReason: input.rejectionReason,
        adminNotes: input.adminNotes ?? existing.adminNotes,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: adminId,
        action: 'COMPLETION_REJECTED',
        entityType: 'InternshipCompletion',
        entityId: completionId,
        details: {
          studentId: existing.studentId,
          rejectionReason: input.rejectionReason,
        },
      },
    });
  });

  return getCompletionById(completionId);
}

export async function getStudentCompletionReport(studentId: string) {
  const assignment = await prisma.studentTrackAssignment.findFirst({
    where: { studentId },
    orderBy: [{ isCurrent: 'desc' }, { assignedAt: 'desc' }],
    select: { id: true },
  });
  if (!assignment) {
    return null;
  }

  const evalResult = await evaluateStudentEligibility(studentId, assignment.id);
  return getCompletionById(evalResult.completion.id);
}

// --- Completion Requirements CRUD ---

export async function listCompletionRequirements(filters: {
  batchId?: string;
  trackId?: string;
}): Promise<CompletionRequirementDTO[]> {
  const rows = await prisma.completionRequirement.findMany({
    where: {
      ...(filters.batchId ? { batchId: filters.batchId } : {}),
      ...(filters.trackId ? { trackId: filters.trackId } : {}),
    },
    include: {
      batch: { select: { name: true } },
      track: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return rows.map((r) => ({
    id: r.id,
    batchId: r.batchId,
    batchName: r.batch?.name ?? null,
    trackId: r.trackId,
    trackName: r.track?.name ?? null,
    requirementType: r.requirementType as CompletionRequirementType,
    isRequired: r.isRequired,
    minimumScore: r.minimumScore,
    configuration: (r.configuration as Record<string, unknown> | null) ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function createCompletionRequirement(input: {
  batchId?: string | null;
  trackId?: string | null;
  requirementType: CompletionRequirementType;
  isRequired: boolean;
  minimumScore?: number | null;
  configuration?: Record<string, unknown> | null;
}) {
  const created = await prisma.completionRequirement.create({
    data: {
      batchId: input.batchId ?? null,
      trackId: input.trackId ?? null,
      requirementType: input.requirementType,
      isRequired: input.isRequired,
      minimumScore: input.minimumScore ?? null,
      configuration: (input.configuration ?? undefined) as Prisma.InputJsonValue | undefined,
    },
    include: {
      batch: { select: { name: true } },
      track: { select: { name: true } },
    },
  });

  return {
    id: created.id,
    batchId: created.batchId,
    batchName: created.batch?.name ?? null,
    trackId: created.trackId,
    trackName: created.track?.name ?? null,
    requirementType: created.requirementType as CompletionRequirementType,
    isRequired: created.isRequired,
    minimumScore: created.minimumScore,
    configuration: (created.configuration as Record<string, unknown> | null) ?? null,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function updateCompletionRequirement(
  id: string,
  input: {
    isRequired?: boolean;
    minimumScore?: number | null;
    configuration?: Record<string, unknown> | null;
  },
) {
  const existing = await prisma.completionRequirement.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Completion requirement not found');
  }

  const updated = await prisma.completionRequirement.update({
    where: { id },
    data: {
      ...(input.isRequired !== undefined ? { isRequired: input.isRequired } : {}),
      ...(input.minimumScore !== undefined ? { minimumScore: input.minimumScore } : {}),
      ...(input.configuration !== undefined
        ? {
            configuration: (input.configuration ?? Prisma.JsonNull) as Prisma.InputJsonValue,
          }
        : {}),
    },
    include: {
      batch: { select: { name: true } },
      track: { select: { name: true } },
    },
  });

  return {
    id: updated.id,
    batchId: updated.batchId,
    batchName: updated.batch?.name ?? null,
    trackId: updated.trackId,
    trackName: updated.track?.name ?? null,
    requirementType: updated.requirementType as CompletionRequirementType,
    isRequired: updated.isRequired,
    minimumScore: updated.minimumScore,
    configuration: (updated.configuration as Record<string, unknown> | null) ?? null,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}

export async function deleteCompletionRequirement(id: string) {
  const existing = await prisma.completionRequirement.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'Completion requirement not found');
  }
  await prisma.completionRequirement.delete({ where: { id } });
}
