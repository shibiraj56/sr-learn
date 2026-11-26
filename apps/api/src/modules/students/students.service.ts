import { InternshipStatus, Prisma, Role } from '@prisma/client';
import {
  deriveInternshipStatus,
  type CreateStudentInput,
  type StudentDTO,
  type StudentListResponse,
  type UpdateStudentInput,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { hashPassword } from '../../utils/password.js';
import { serializeStudent, studentUserSelect } from './students.select.js';

export interface ListStudentsFilters {
  search?: string;
  status?: 'active' | 'inactive';
  trackId?: string;
  internshipStatus?: InternshipStatus;
}

function parseOptionalDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return new Date(value);
}

export async function listStudents(filters: ListStudentsFilters): Promise<StudentListResponse> {
  const where: Prisma.UserWhereInput = {
    role: Role.STUDENT,
  };

  if (filters.status === 'active') {
    where.isActive = true;
  } else if (filters.status === 'inactive') {
    where.isActive = false;
  }

  if (filters.trackId) {
    where.trackAssignments = {
      some: {
        trackId: filters.trackId,
        isCurrent: true,
      },
    };
  }

  if (filters.internshipStatus) {
    where.studentProfile = {
      internshipStatus: filters.internshipStatus,
    };
  }

  if (filters.search) {
    const term = filters.search.trim();
    if (term.length > 0) {
      where.OR = [
        { fullName: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        {
          studentProfile: {
            collegeName: { contains: term, mode: 'insensitive' },
          },
        },
      ];
    }
  }

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: studentUserSelect,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    students: rows.map(serializeStudent),
    total,
  };
}

export async function getStudentById(studentId: string): Promise<StudentDTO> {
  const student = await prisma.user.findFirst({
    where: { id: studentId, role: Role.STUDENT },
    select: studentUserSelect,
  });

  if (!student) {
    throw new AppError(404, 'Student not found', 'STUDENT_NOT_FOUND');
  }

  return serializeStudent(student);
}

export async function createStudent(
  input: CreateStudentInput,
  adminUserId: string,
): Promise<StudentDTO> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError(409, 'A user with this email already exists', 'EMAIL_EXISTS');
  }

  let resolvedTrackId = input.trackId ?? null;

  if (input.batchId) {
    const batch = await prisma.internshipBatch.findUnique({
      where: { id: input.batchId },
      select: { id: true, trackId: true },
    });
    if (!batch) {
      throw new AppError(404, 'Selected internship batch does not exist', 'BATCH_NOT_FOUND');
    }
    if (resolvedTrackId && resolvedTrackId !== batch.trackId) {
      throw new AppError(
        400,
        'Selected batch does not belong to the selected internship track',
        'BATCH_TRACK_MISMATCH',
      );
    }
    resolvedTrackId = batch.trackId;
  }

  if (resolvedTrackId) {
    const track = await prisma.internshipTrack.findUnique({
      where: { id: resolvedTrackId },
      select: { id: true },
    });
    if (!track) {
      throw new AppError(404, 'Selected internship track does not exist', 'TRACK_NOT_FOUND');
    }
  }

  const startDate = parseOptionalDate(input.internshipStartDate) ?? null;
  const endDate = parseOptionalDate(input.internshipEndDate) ?? null;
  const internshipStatus = deriveInternshipStatus(startDate, endDate, input.internshipStatus);

  const passwordHash = await hashPassword(input.password);

  const created = await prisma.$transaction(async (tx) => {
    return tx.user.create({
      data: {
        fullName: input.fullName.trim(),
        email: normalizedEmail,
        passwordHash,
        role: Role.STUDENT,
        isActive: input.isActive ?? true,
        studentProfile: {
          create: {
            phone: input.phone ?? null,
            collegeName: input.collegeName ?? null,
            department: input.department ?? null,
            graduationYear: input.graduationYear ?? null,
            internshipStartDate: startDate,
            internshipEndDate: endDate,
            internshipStatus,
          },
        },
        ...(resolvedTrackId
          ? {
              trackAssignments: {
                create: {
                  trackId: resolvedTrackId,
                  batchId: input.batchId ?? null,
                  assignedBy: adminUserId,
                  isCurrent: true,
                },
              },
            }
          : {}),
      },
      select: studentUserSelect,
    });
  });

  return serializeStudent(created);
}

export async function updateStudent(
  studentId: string,
  input: UpdateStudentInput,
  adminUserId: string,
): Promise<StudentDTO> {
  const existing = await prisma.user.findFirst({
    where: { id: studentId, role: Role.STUDENT },
    select: {
      id: true,
      email: true,
      studentProfile: true,
      trackAssignments: {
        where: { isCurrent: true },
        take: 1,
      },
    },
  });

  if (!existing) {
    throw new AppError(404, 'Student not found', 'STUDENT_NOT_FOUND');
  }

  if (input.email && input.email !== existing.email) {
    const emailTaken = await prisma.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (emailTaken) {
      throw new AppError(409, 'A user with this email already exists', 'EMAIL_EXISTS');
    }
  }

  let resolvedTrackId = input.trackId;
  if (input.batchId) {
    const batch = await prisma.internshipBatch.findUnique({
      where: { id: input.batchId },
      select: { id: true, trackId: true },
    });
    if (!batch) {
      throw new AppError(404, 'Selected internship batch does not exist', 'BATCH_NOT_FOUND');
    }
    if (resolvedTrackId && resolvedTrackId !== batch.trackId) {
      throw new AppError(
        400,
        'Selected batch does not belong to the selected internship track',
        'BATCH_TRACK_MISMATCH',
      );
    }
    if (resolvedTrackId === undefined) {
      resolvedTrackId = batch.trackId;
    }
  }

  if (resolvedTrackId) {
    const track = await prisma.internshipTrack.findUnique({
      where: { id: resolvedTrackId },
      select: { id: true },
    });
    if (!track) {
      throw new AppError(404, 'Selected internship track does not exist', 'TRACK_NOT_FOUND');
    }
  }

  const nextStartDate =
    input.internshipStartDate !== undefined
      ? (parseOptionalDate(input.internshipStartDate) ?? null)
      : (existing.studentProfile?.internshipStartDate ?? null);
  const nextEndDate =
    input.internshipEndDate !== undefined
      ? (parseOptionalDate(input.internshipEndDate) ?? null)
      : (existing.studentProfile?.internshipEndDate ?? null);

  if (nextStartDate && nextEndDate && nextEndDate.getTime() < nextStartDate.getTime()) {
    throw new AppError(
      400,
      'Internship end date must be on or after the start date',
      'INVALID_DATE_RANGE',
    );
  }

  const nextStatus = deriveInternshipStatus(
    nextStartDate,
    nextEndDate,
    input.internshipStatus ?? existing.studentProfile?.internshipStatus,
  );

  const passwordHash = input.password ? await hashPassword(input.password) : undefined;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: studentId },
      data: {
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(passwordHash !== undefined ? { passwordHash } : {}),
      },
    });

    const hasProfileUpdates =
      input.phone !== undefined ||
      input.collegeName !== undefined ||
      input.department !== undefined ||
      input.graduationYear !== undefined ||
      input.internshipStartDate !== undefined ||
      input.internshipEndDate !== undefined ||
      input.internshipStatus !== undefined;

    if (hasProfileUpdates) {
      await tx.studentProfile.upsert({
        where: { userId: studentId },
        create: {
          userId: studentId,
          phone: input.phone ?? null,
          collegeName: input.collegeName ?? null,
          department: input.department ?? null,
          graduationYear: input.graduationYear ?? null,
          internshipStartDate: nextStartDate,
          internshipEndDate: nextEndDate,
          internshipStatus: nextStatus,
        },
        update: {
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.collegeName !== undefined ? { collegeName: input.collegeName } : {}),
          ...(input.department !== undefined ? { department: input.department } : {}),
          ...(input.graduationYear !== undefined ? { graduationYear: input.graduationYear } : {}),
          ...(input.internshipStartDate !== undefined
            ? { internshipStartDate: nextStartDate }
            : {}),
          ...(input.internshipEndDate !== undefined ? { internshipEndDate: nextEndDate } : {}),
          internshipStatus: nextStatus,
        },
      });
    }

    const currentAssignment = existing.trackAssignments[0] ?? null;

    if (resolvedTrackId === null) {
      if (currentAssignment) {
        await tx.studentTrackAssignment.updateMany({
          where: { studentId, isCurrent: true },
          data: { isCurrent: false, endedAt: new Date() },
        });
      }
    } else if (resolvedTrackId !== undefined) {
      const nextBatchId =
        input.batchId !== undefined ? input.batchId : (currentAssignment?.batchId ?? null);
      const trackChanged = currentAssignment?.trackId !== resolvedTrackId;
      const batchChanged = currentAssignment?.batchId !== nextBatchId;

      if (!currentAssignment || trackChanged || batchChanged) {
        if (currentAssignment) {
          await tx.studentTrackAssignment.updateMany({
            where: { studentId, isCurrent: true },
            data: { isCurrent: false, endedAt: new Date() },
          });
        }
        await tx.studentTrackAssignment.create({
          data: {
            studentId,
            trackId: resolvedTrackId,
            batchId: nextBatchId,
            assignedBy: adminUserId,
            isCurrent: true,
          },
        });
      }
    }

    return tx.user.findUniqueOrThrow({
      where: { id: studentId },
      select: studentUserSelect,
    });
  });

  return serializeStudent(updated);
}

export async function updateStudentStatus(
  studentId: string,
  isActive: boolean,
): Promise<StudentDTO> {
  const existing = await prisma.user.findFirst({
    where: { id: studentId, role: Role.STUDENT },
    select: { id: true },
  });

  if (!existing) {
    throw new AppError(404, 'Student not found', 'STUDENT_NOT_FOUND');
  }

  const updated = await prisma.user.update({
    where: { id: studentId },
    data: { isActive },
    select: studentUserSelect,
  });

  return serializeStudent(updated);
}
