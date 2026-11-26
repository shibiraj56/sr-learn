import { AssignmentStatus, Prisma, Role, SubmissionStatus } from '@prisma/client';
import type {
  AssignmentAnalyticsItem,
  AssignmentAnalyticsOverview,
  AssignmentSubmissionDTO,
  StudentAssignmentAnalyticsReport,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { serializeSubmission } from '../tasks/tasks.serializers.js';

export interface AssignmentAnalyticsFilters {
  trackId?: string;
  courseId?: string;
  batchId?: string;
  assignmentId?: string;
  status?: SubmissionStatus;
}

export async function getAssignmentAnalyticsOverview(
  filters: AssignmentAnalyticsFilters,
): Promise<AssignmentAnalyticsOverview> {
  const assignmentWhere: Prisma.AssignmentWhereInput = {
    ...(filters.assignmentId ? { id: filters.assignmentId } : {}),
    ...(filters.courseId ? { courseId: filters.courseId } : {}),
    ...(filters.trackId ? { course: { trackId: filters.trackId } } : {}),
  };

  const submissionWhere: Prisma.AssignmentSubmissionWhereInput = {
    assignment: assignmentWhere,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.batchId
      ? {
          student: {
            trackAssignments: {
              some: { batchId: filters.batchId, isCurrent: true },
            },
          },
        }
      : {}),
  };

  const [
    totalAssignments,
    publishedAssignments,
    totalSubmissions,
    pendingReviews,
    reviewedSubmissions,
    lateSubmissions,
    reviewedRows,
  ] = await Promise.all([
    prisma.assignment.count({ where: assignmentWhere }),
    prisma.assignment.count({ where: { ...assignmentWhere, status: AssignmentStatus.PUBLISHED } }),
    prisma.assignmentSubmission.count({ where: submissionWhere }),
    prisma.assignmentSubmission.count({
      where: {
        ...submissionWhere,
        status: {
          in: [SubmissionStatus.SUBMITTED, SubmissionStatus.LATE, SubmissionStatus.UNDER_REVIEW],
        },
      },
    }),
    prisma.assignmentSubmission.count({
      where: {
        ...submissionWhere,
        status: { in: [SubmissionStatus.REVIEWED, SubmissionStatus.RETURNED] },
      },
    }),
    prisma.assignmentSubmission.count({
      where: { ...submissionWhere, status: SubmissionStatus.LATE },
    }),
    prisma.assignmentSubmission.findMany({
      where: {
        ...submissionWhere,
        reviews: { some: {} },
      },
      include: {
        assignment: { select: { totalMarks: true, passingMarks: true } },
        reviews: {
          orderBy: { reviewedAt: 'desc' },
          take: 1,
        },
      },
    }),
  ]);

  const scored = reviewedRows.filter((r) => r.reviews.length > 0);
  const avgPct =
    scored.length === 0
      ? 0
      : Math.round(
          (scored.reduce((sum, r) => {
            const latest = r.reviews[0]!;
            const pct =
              r.assignment.totalMarks > 0
                ? (latest.obtainedMarks / r.assignment.totalMarks) * 100
                : 0;
            return sum + pct;
          }, 0) /
            scored.length) *
            10,
        ) / 10;

  const passedCount = scored.filter(
    (r) => (r.reviews[0]?.obtainedMarks ?? 0) >= r.assignment.passingMarks,
  ).length;
  const passPct = scored.length === 0 ? 0 : Math.round((passedCount / scored.length) * 1000) / 10;

  return {
    totalAssignments,
    publishedAssignments,
    totalSubmissions,
    pendingReviews,
    reviewedSubmissions,
    lateSubmissions,
    averageMarksPercentage: avgPct,
    passPercentage: passPct,
  };
}

export async function getAssignmentAnalyticsList(
  filters: AssignmentAnalyticsFilters,
): Promise<AssignmentAnalyticsItem[]> {
  const assignments = await prisma.assignment.findMany({
    where: {
      ...(filters.assignmentId ? { id: filters.assignmentId } : {}),
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
      ...(filters.trackId ? { course: { trackId: filters.trackId } } : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: {
      course: {
        include: {
          track: {
            include: {
              _count: {
                select: {
                  assignments: { where: { isCurrent: true } },
                },
              },
            },
          },
        },
      },
      submissions: {
        where: {
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.batchId
            ? {
                student: {
                  trackAssignments: {
                    some: { batchId: filters.batchId, isCurrent: true },
                  },
                },
              }
            : {}),
        },
        include: {
          reviews: {
            orderBy: { reviewedAt: 'desc' },
            take: 1,
          },
        },
      },
    },
  });

  return assignments.map((a) => {
    const subs = a.submissions;
    const pendingCount = subs.filter(
      (s) =>
        s.status === SubmissionStatus.SUBMITTED ||
        s.status === SubmissionStatus.LATE ||
        s.status === SubmissionStatus.UNDER_REVIEW,
    ).length;
    const reviewedCount = subs.filter(
      (s) => s.status === SubmissionStatus.REVIEWED || s.status === SubmissionStatus.RETURNED,
    ).length;
    const lateCount = subs.filter((s) => s.status === SubmissionStatus.LATE).length;

    const scores = subs
      .map((s) => s.reviews[0]?.obtainedMarks)
      .filter((m): m is number => m !== undefined);

    const avg =
      scores.length === 0
        ? 0
        : Math.round((scores.reduce((s, m) => s + m, 0) / scores.length) * 10) / 10;

    return {
      assignmentId: a.id,
      title: a.title,
      courseId: a.course.id,
      courseTitle: a.course.title,
      trackId: a.course.track.id,
      trackName: a.course.track.name,
      totalMarks: a.totalMarks,
      passingMarks: a.passingMarks,
      assignedStudentCount: a.course.track._count.assignments,
      submissionCount: subs.length,
      pendingCount,
      reviewedCount,
      lateCount,
      averageScore: avg,
      highestScore: scores.length === 0 ? 0 : Math.max(...scores),
      lowestScore: scores.length === 0 ? 0 : Math.min(...scores),
    };
  });
}

export async function getAssignmentAnalyticsDetail(assignmentId: string): Promise<{
  assignment: { id: string; title: string; totalMarks: number; passingMarks: number };
  submissions: AssignmentSubmissionDTO[];
}> {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
    include: {
      submissions: {
        orderBy: [{ submittedAt: 'desc' }, { submissionNumber: 'desc' }],
        include: {
          student: { select: { id: true, fullName: true, email: true } },
          files: true,
          reviews: {
            orderBy: { reviewedAt: 'desc' },
            include: { reviewer: { select: { id: true, fullName: true } } },
          },
        },
      },
    },
  });

  if (!assignment) {
    throw new AppError(404, 'Assignment not found', 'ASSIGNMENT_NOT_FOUND');
  }

  return {
    assignment: {
      id: assignment.id,
      title: assignment.title,
      totalMarks: assignment.totalMarks,
      passingMarks: assignment.passingMarks,
    },
    submissions: assignment.submissions.map(serializeSubmission),
  };
}

export async function getStudentAssignmentAnalyticsReport(
  studentId: string,
): Promise<StudentAssignmentAnalyticsReport> {
  const student = await prisma.user.findFirst({
    where: { id: studentId, role: Role.STUDENT },
    select: {
      id: true,
      fullName: true,
      email: true,
      trackAssignments: {
        where: { isCurrent: true },
        take: 1,
        select: { trackId: true },
      },
    },
  });

  if (!student) {
    throw new AppError(404, 'Student not found', 'STUDENT_NOT_FOUND');
  }

  const currentTrackId = student.trackAssignments[0]?.trackId;
  if (!currentTrackId) {
    return {
      student: { id: student.id, fullName: student.fullName, email: student.email },
      summary: {
        totalAssignedTasks: 0,
        submittedTasks: 0,
        pendingTasks: 0,
        reviewedTasks: 0,
        averageScorePercentage: 0,
      },
      assignments: [],
    };
  }

  const assignments = await prisma.assignment.findMany({
    where: {
      status: AssignmentStatus.PUBLISHED,
      course: { trackId: currentTrackId },
    },
    orderBy: { createdAt: 'desc' },
    include: {
      course: { select: { title: true } },
      submissions: {
        where: { studentId },
        orderBy: { submissionNumber: 'desc' },
        include: {
          reviews: {
            orderBy: { reviewedAt: 'desc' },
            take: 1,
          },
        },
      },
    },
  });

  const items = assignments.map((a) => {
    const latest = a.submissions[0] ?? null;
    const latestReview = latest?.reviews[0] ?? null;
    const obtainedMarks = latestReview ? latestReview.obtainedMarks : null;
    const passed = obtainedMarks !== null ? obtainedMarks >= a.passingMarks : null;

    return {
      assignmentId: a.id,
      title: a.title,
      courseTitle: a.course.title,
      totalMarks: a.totalMarks,
      passingMarks: a.passingMarks,
      submissionsUsed: a.submissions.length,
      latestStatus: latest ? latest.status : ('NOT_SUBMITTED' as const),
      obtainedMarks,
      reviewStatus: latestReview ? latestReview.reviewStatus : null,
      passed,
      latestSubmittedAt: latest ? latest.submittedAt.toISOString() : null,
    };
  });

  const submittedTasks = items.filter((i) => i.submissionsUsed > 0).length;
  const pendingTasks = items.filter((i) => i.submissionsUsed === 0).length;
  const reviewedItems = items.filter((i) => i.obtainedMarks !== null);
  const avgPct =
    reviewedItems.length === 0
      ? 0
      : Math.round(
          (reviewedItems.reduce((sum, i) => {
            const pct = i.totalMarks > 0 ? ((i.obtainedMarks ?? 0) / i.totalMarks) * 100 : 0;
            return sum + pct;
          }, 0) /
            reviewedItems.length) *
            10,
        ) / 10;

  return {
    student: { id: student.id, fullName: student.fullName, email: student.email },
    summary: {
      totalAssignedTasks: items.length,
      submittedTasks,
      pendingTasks,
      reviewedTasks: reviewedItems.length,
      averageScorePercentage: avgPct,
    },
    assignments: items,
  };
}
