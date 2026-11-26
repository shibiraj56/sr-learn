import { InternshipStatus, Prisma } from '@prisma/client';
import {
  deriveInternshipStatus,
  type CreateBatchInput,
  type InternshipBatchDTO,
  type StudentDTO,
  type UpdateBatchInput,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import {
  serializeBatch,
  serializeStudent,
  studentUserSelect,
} from '../students/students.select.js';

export interface ListBatchesFilters {
  trackId?: string;
  status?: InternshipStatus;
}

export async function listBatches(filters: ListBatchesFilters): Promise<InternshipBatchDTO[]> {
  const where: Prisma.InternshipBatchWhereInput = {};
  if (filters.trackId) where.trackId = filters.trackId;
  if (filters.status) where.status = filters.status;

  const batches = await prisma.internshipBatch.findMany({
    where,
    orderBy: { startDate: 'desc' },
    include: {
      track: true,
      _count: {
        select: {
          assignments: { where: { isCurrent: true } },
        },
      },
    },
  });

  return batches.map((b) => ({
    ...serializeBatch(b),
    track: {
      id: b.track.id,
      name: b.track.name,
      description: b.track.description,
      recommendedDurationWeeks: b.track.recommendedDurationWeeks,
      isActive: b.track.isActive,
      createdAt: b.track.createdAt.toISOString(),
      updatedAt: b.track.updatedAt.toISOString(),
    },
    _count: {
      assignments: b._count.assignments,
    },
  }));
}

export async function createBatch(input: CreateBatchInput): Promise<InternshipBatchDTO> {
  const normalizedCode = input.code.trim().toUpperCase();

  const [existingCode, track] = await Promise.all([
    prisma.internshipBatch.findUnique({
      where: { code: normalizedCode },
      select: { id: true },
    }),
    prisma.internshipTrack.findUnique({
      where: { id: input.trackId },
      select: { id: true },
    }),
  ]);

  if (existingCode) {
    throw new AppError(409, 'A batch with this code already exists', 'BATCH_CODE_EXISTS');
  }

  if (!track) {
    throw new AppError(404, 'Internship track not found', 'TRACK_NOT_FOUND');
  }

  const startDate = new Date(input.startDate);
  const endDate = new Date(input.endDate);
  const status = deriveInternshipStatus(startDate, endDate, input.status);

  const created = await prisma.internshipBatch.create({
    data: {
      code: normalizedCode,
      name: input.name.trim(),
      trackId: input.trackId,
      startDate,
      endDate,
      status,
    },
    include: {
      track: true,
      _count: {
        select: {
          assignments: { where: { isCurrent: true } },
        },
      },
    },
  });

  return {
    ...serializeBatch(created),
    track: {
      id: created.track.id,
      name: created.track.name,
      description: created.track.description,
      recommendedDurationWeeks: created.track.recommendedDurationWeeks,
      isActive: created.track.isActive,
      createdAt: created.track.createdAt.toISOString(),
      updatedAt: created.track.updatedAt.toISOString(),
    },
    _count: {
      assignments: created._count.assignments,
    },
  };
}

export interface BatchDetailsResult {
  batch: InternshipBatchDTO;
  assignedStudents: StudentDTO[];
}

export async function getBatchById(batchId: string): Promise<BatchDetailsResult> {
  const batch = await prisma.internshipBatch.findUnique({
    where: { id: batchId },
    include: {
      track: true,
      _count: {
        select: {
          assignments: { where: { isCurrent: true } },
        },
      },
    },
  });

  if (!batch) {
    throw new AppError(404, 'Internship batch not found', 'BATCH_NOT_FOUND');
  }

  const students = await prisma.user.findMany({
    where: {
      trackAssignments: {
        some: {
          batchId,
          isCurrent: true,
        },
      },
    },
    select: studentUserSelect,
    orderBy: { fullName: 'asc' },
  });

  return {
    batch: {
      ...serializeBatch(batch),
      track: {
        id: batch.track.id,
        name: batch.track.name,
        description: batch.track.description,
        recommendedDurationWeeks: batch.track.recommendedDurationWeeks,
        isActive: batch.track.isActive,
        createdAt: batch.track.createdAt.toISOString(),
        updatedAt: batch.track.updatedAt.toISOString(),
      },
      _count: { assignments: batch._count.assignments },
    },
    assignedStudents: students.map(serializeStudent),
  };
}

export async function updateBatch(
  batchId: string,
  input: UpdateBatchInput,
): Promise<InternshipBatchDTO> {
  const existing = await prisma.internshipBatch.findUnique({
    where: { id: batchId },
  });

  if (!existing) {
    throw new AppError(404, 'Internship batch not found', 'BATCH_NOT_FOUND');
  }

  const nextCode = input.code ? input.code.trim().toUpperCase() : existing.code;
  if (nextCode !== existing.code) {
    const duplicate = await prisma.internshipBatch.findUnique({
      where: { code: nextCode },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppError(409, 'A batch with this code already exists', 'BATCH_CODE_EXISTS');
    }
  }

  if (input.trackId) {
    const track = await prisma.internshipTrack.findUnique({
      where: { id: input.trackId },
      select: { id: true },
    });
    if (!track) {
      throw new AppError(404, 'Internship track not found', 'TRACK_NOT_FOUND');
    }
  }

  const nextStart = input.startDate ? new Date(input.startDate) : existing.startDate;
  const nextEnd = input.endDate ? new Date(input.endDate) : existing.endDate;

  if (nextEnd.getTime() < nextStart.getTime()) {
    throw new AppError(
      400,
      'Batch end date must be on or after the start date',
      'INVALID_DATE_RANGE',
    );
  }

  const nextStatus = deriveInternshipStatus(nextStart, nextEnd, input.status ?? existing.status);

  const updated = await prisma.internshipBatch.update({
    where: { id: batchId },
    data: {
      code: nextCode,
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.trackId !== undefined ? { trackId: input.trackId } : {}),
      startDate: nextStart,
      endDate: nextEnd,
      status: nextStatus,
    },
    include: {
      track: true,
      _count: {
        select: {
          assignments: { where: { isCurrent: true } },
        },
      },
    },
  });

  return {
    ...serializeBatch(updated),
    track: {
      id: updated.track.id,
      name: updated.track.name,
      description: updated.track.description,
      recommendedDurationWeeks: updated.track.recommendedDurationWeeks,
      isActive: updated.track.isActive,
      createdAt: updated.track.createdAt.toISOString(),
      updatedAt: updated.track.updatedAt.toISOString(),
    },
    _count: { assignments: updated._count.assignments },
  };
}
