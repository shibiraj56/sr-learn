import { Prisma, Role } from '@prisma/client';
import type {
  CreateAssignmentInput,
  StudentTrackAssignmentDTO,
  UpdateAssignmentInput,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { assignmentIncludeSelect, serializeAssignment } from '../students/students.select.js';

export interface ListAssignmentsFilters {
  studentId?: string;
  trackId?: string;
  batchId?: string;
  currentOnly?: boolean;
}

export async function listAssignments(
  filters: ListAssignmentsFilters,
): Promise<StudentTrackAssignmentDTO[]> {
  const where: Prisma.StudentTrackAssignmentWhereInput = {};
  if (filters.studentId) where.studentId = filters.studentId;
  if (filters.trackId) where.trackId = filters.trackId;
  if (filters.batchId) where.batchId = filters.batchId;
  if (filters.currentOnly) where.isCurrent = true;

  const rows = await prisma.studentTrackAssignment.findMany({
    where,
    select: assignmentIncludeSelect,
    orderBy: { assignedAt: 'desc' },
  });

  return rows.map(serializeAssignment);
}

export async function getAssignmentById(id: string): Promise<StudentTrackAssignmentDTO> {
  const row = await prisma.studentTrackAssignment.findUnique({
    where: { id },
    select: assignmentIncludeSelect,
  });

  if (!row) {
    throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
  }

  return serializeAssignment(row);
}

export async function createAssignment(
  input: CreateAssignmentInput,
  adminUserId: string,
): Promise<StudentTrackAssignmentDTO> {
  const [student, track] = await Promise.all([
    prisma.user.findFirst({
      where: { id: input.studentId, role: Role.STUDENT },
      select: { id: true },
    }),
    prisma.internshipTrack.findUnique({
      where: { id: input.trackId },
      select: { id: true },
    }),
  ]);

  if (!student) {
    throw new AppError(404, 'Student not found', 'STUDENT_NOT_FOUND');
  }
  if (!track) {
    throw new AppError(404, 'Internship track not found', 'TRACK_NOT_FOUND');
  }

  if (input.batchId) {
    const batch = await prisma.internshipBatch.findUnique({
      where: { id: input.batchId },
      select: { id: true, trackId: true },
    });
    if (!batch) {
      throw new AppError(404, 'Internship batch not found', 'BATCH_NOT_FOUND');
    }
    if (batch.trackId !== input.trackId) {
      throw new AppError(
        400,
        'Selected batch does not belong to the selected internship track',
        'BATCH_TRACK_MISMATCH',
      );
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    await tx.studentTrackAssignment.updateMany({
      where: { studentId: input.studentId, isCurrent: true },
      data: { isCurrent: false, endedAt: new Date() },
    });

    return tx.studentTrackAssignment.create({
      data: {
        studentId: input.studentId,
        trackId: input.trackId,
        batchId: input.batchId ?? null,
        assignedBy: adminUserId,
        isCurrent: true,
        notes: input.notes ?? null,
      },
      select: assignmentIncludeSelect,
    });
  });

  return serializeAssignment(created);
}

export async function updateAssignment(
  id: string,
  input: UpdateAssignmentInput,
  adminUserId: string,
): Promise<StudentTrackAssignmentDTO> {
  const existing = await prisma.studentTrackAssignment.findUnique({
    where: { id },
    select: {
      id: true,
      studentId: true,
      trackId: true,
      batchId: true,
      isCurrent: true,
      notes: true,
    },
  });

  if (!existing) {
    throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
  }

  const nextTrackId = input.trackId ?? existing.trackId;
  const nextBatchId = input.batchId !== undefined ? input.batchId : existing.batchId;

  if (input.trackId) {
    const track = await prisma.internshipTrack.findUnique({
      where: { id: input.trackId },
      select: { id: true },
    });
    if (!track) {
      throw new AppError(404, 'Internship track not found', 'TRACK_NOT_FOUND');
    }
  }

  if (nextBatchId) {
    const batch = await prisma.internshipBatch.findUnique({
      where: { id: nextBatchId },
      select: { id: true, trackId: true },
    });
    if (!batch) {
      throw new AppError(404, 'Internship batch not found', 'BATCH_NOT_FOUND');
    }
    if (batch.trackId !== nextTrackId) {
      throw new AppError(
        400,
        'Selected batch does not belong to the selected internship track',
        'BATCH_TRACK_MISMATCH',
      );
    }
  }

  // If track changed on a current assignment, preserve history by closing old and creating new
  if (existing.isCurrent && nextTrackId !== existing.trackId) {
    const reassigned = await prisma.$transaction(async (tx) => {
      await tx.studentTrackAssignment.updateMany({
        where: { studentId: existing.studentId, isCurrent: true },
        data: { isCurrent: false, endedAt: new Date() },
      });

      return tx.studentTrackAssignment.create({
        data: {
          studentId: existing.studentId,
          trackId: nextTrackId,
          batchId: nextBatchId,
          assignedBy: adminUserId,
          isCurrent: true,
          notes: input.notes !== undefined ? input.notes : existing.notes,
        },
        select: assignmentIncludeSelect,
      });
    });

    return serializeAssignment(reassigned);
  }

  const updated = await prisma.studentTrackAssignment.update({
    where: { id },
    data: {
      ...(input.batchId !== undefined ? { batchId: input.batchId } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    },
    select: assignmentIncludeSelect,
  });

  return serializeAssignment(updated);
}
