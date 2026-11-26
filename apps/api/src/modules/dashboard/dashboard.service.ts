import { InternshipStatus, Role } from '@prisma/client';
import type { AdminDashboardSummary, StudentDashboardData } from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import {
  assignmentIncludeSelect,
  serializeAssignment,
  serializeStudent,
  studentUserSelect,
} from '../students/students.select.js';

export async function getAdminDashboardSummary(): Promise<AdminDashboardSummary> {
  const [
    totalStudents,
    activeStudents,
    inactiveStudents,
    upcomingInternships,
    activeInternships,
    completedInternships,
    totalTracks,
    activeTracks,
    totalBatches,
    recentRows,
    tracksWithCounts,
    recentAssignmentRows,
  ] = await Promise.all([
    prisma.user.count({ where: { role: Role.STUDENT } }),
    prisma.user.count({ where: { role: Role.STUDENT, isActive: true } }),
    prisma.user.count({ where: { role: Role.STUDENT, isActive: false } }),
    prisma.studentProfile.count({ where: { internshipStatus: InternshipStatus.UPCOMING } }),
    prisma.studentProfile.count({ where: { internshipStatus: InternshipStatus.ACTIVE } }),
    prisma.studentProfile.count({ where: { internshipStatus: InternshipStatus.COMPLETED } }),
    prisma.internshipTrack.count(),
    prisma.internshipTrack.count({ where: { isActive: true } }),
    prisma.internshipBatch.count(),
    prisma.user.findMany({
      where: { role: Role.STUDENT },
      select: studentUserSelect,
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    prisma.internshipTrack.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        _count: {
          select: {
            assignments: { where: { isCurrent: true } },
          },
        },
      },
    }),
    prisma.studentTrackAssignment.findMany({
      select: assignmentIncludeSelect,
      orderBy: { assignedAt: 'desc' },
      take: 5,
    }),
  ]);

  return {
    stats: {
      totalStudents,
      activeStudents,
      inactiveStudents,
      upcomingInternships,
      activeInternships,
      completedInternships,
      totalTracks,
      activeTracks,
      totalBatches,
    },
    recentStudents: recentRows.map(serializeStudent),
    trackDistribution: tracksWithCounts.map((t) => ({
      trackId: t.id,
      trackName: t.name,
      studentCount: t._count.assignments,
    })),
    recentAssignments: recentAssignmentRows.map(serializeAssignment),
  };
}

export async function getStudentDashboardData(userId: string): Promise<StudentDashboardData> {
  const row = await prisma.user.findFirst({
    where: { id: userId, role: Role.STUDENT },
    select: studentUserSelect,
  });

  if (!row) {
    throw new AppError(404, 'Student profile not found', 'STUDENT_NOT_FOUND');
  }

  const student = serializeStudent(row);

  return {
    student,
    assignedTrack: student.trackAssignment,
    assignedBatch: student.trackAssignment?.batch ?? null,
  };
}
