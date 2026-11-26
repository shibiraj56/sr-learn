import { Prisma } from '@prisma/client';
import type { InternshipBatchDTO, StudentDTO, StudentTrackAssignmentDTO } from '@sr-learn/shared';

export const assignmentIncludeSelect = {
  id: true,
  studentId: true,
  trackId: true,
  batchId: true,
  assignedBy: true,
  assignedAt: true,
  endedAt: true,
  isCurrent: true,
  notes: true,
  track: {
    select: {
      id: true,
      name: true,
      description: true,
      recommendedDurationWeeks: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  batch: {
    select: {
      id: true,
      code: true,
      name: true,
      trackId: true,
      startDate: true,
      endDate: true,
      status: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  assignedByUser: {
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  },
  student: {
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  },
} satisfies Prisma.StudentTrackAssignmentSelect;

export type SelectedAssignmentRow = Prisma.StudentTrackAssignmentGetPayload<{
  select: typeof assignmentIncludeSelect;
}>;

export function serializeBatch(
  batch: NonNullable<SelectedAssignmentRow['batch']>,
): InternshipBatchDTO {
  return {
    id: batch.id,
    code: batch.code,
    name: batch.name,
    trackId: batch.trackId,
    startDate: batch.startDate.toISOString(),
    endDate: batch.endDate.toISOString(),
    status: batch.status,
    createdAt: batch.createdAt.toISOString(),
    updatedAt: batch.updatedAt.toISOString(),
  };
}

export function serializeAssignment(row: SelectedAssignmentRow): StudentTrackAssignmentDTO {
  return {
    id: row.id,
    studentId: row.studentId,
    trackId: row.trackId,
    batchId: row.batchId,
    assignedBy: row.assignedBy,
    assignedAt: row.assignedAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null,
    isCurrent: row.isCurrent,
    notes: row.notes,
    track: {
      id: row.track.id,
      name: row.track.name,
      description: row.track.description,
      recommendedDurationWeeks: row.track.recommendedDurationWeeks,
      isActive: row.track.isActive,
      createdAt: row.track.createdAt.toISOString(),
      updatedAt: row.track.updatedAt.toISOString(),
    },
    batch: row.batch ? serializeBatch(row.batch) : null,
    assignedByUser: row.assignedByUser,
    student: row.student,
  };
}

export const studentUserSelect = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  studentProfile: {
    select: {
      id: true,
      userId: true,
      phone: true,
      collegeName: true,
      department: true,
      graduationYear: true,
      internshipStartDate: true,
      internshipEndDate: true,
      internshipStatus: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  trackAssignments: {
    select: assignmentIncludeSelect,
    orderBy: { assignedAt: 'desc' },
  },
} satisfies Prisma.UserSelect;

export type SelectedStudentRow = Prisma.UserGetPayload<{ select: typeof studentUserSelect }>;

export function serializeStudent(row: SelectedStudentRow): StudentDTO {
  const serializedAssignments = row.trackAssignments.map(serializeAssignment);
  const currentAssignment = serializedAssignments.find((a) => a.isCurrent) ?? null;

  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    role: row.role,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    studentProfile: row.studentProfile
      ? {
          id: row.studentProfile.id,
          userId: row.studentProfile.userId,
          phone: row.studentProfile.phone,
          collegeName: row.studentProfile.collegeName,
          department: row.studentProfile.department,
          graduationYear: row.studentProfile.graduationYear,
          internshipStartDate: row.studentProfile.internshipStartDate
            ? row.studentProfile.internshipStartDate.toISOString()
            : null,
          internshipEndDate: row.studentProfile.internshipEndDate
            ? row.studentProfile.internshipEndDate.toISOString()
            : null,
          internshipStatus: row.studentProfile.internshipStatus,
          createdAt: row.studentProfile.createdAt.toISOString(),
          updatedAt: row.studentProfile.updatedAt.toISOString(),
        }
      : null,
    trackAssignment: currentAssignment,
    trackAssignments: serializedAssignments,
  };
}
