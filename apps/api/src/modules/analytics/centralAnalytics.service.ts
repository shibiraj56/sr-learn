import { InternshipStatus, Prisma, Role } from '@prisma/client';
import type {
  AnalyticsQueryInput,
  BatchAnalyticsRowDTO,
  CentralDashboardKPIsDTO,
  CompletionCertificateAnalyticsDTO,
  CourseAnalyticsRowDTO,
  CourseDetailAnalyticsDTO,
  InternshipOverviewAnalyticsDTO,
  LearningOverviewAnalyticsDTO,
  PaginationMetaDTO,
  StudentPerformanceProfileDTO,
  StudentPerformanceRowDTO,
  TrackAnalyticsRowDTO,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { buildDateFilter, resolveIstDateRange } from '../../utils/dateRange.js';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export async function getCentralDashboardKPIs(
  filters: AnalyticsQueryInput,
): Promise<CentralDashboardKPIsDTO> {
  const range = resolveIstDateRange(filters.preset, filters.startDate, filters.endDate);
  const dateFilter = buildDateFilter(range);

  const [
    totalStudents,
    activeStudents,
    upcomingInternships,
    activeInternships,
    completedInternships,
    totalTracks,
    publishedCourses,
    totalLessons,
    totalQuizzes,
    totalAssignments,
    totalProjects,
    certificatesIssued,
  ] = await Promise.all([
    prisma.user.count({
      where: { role: Role.STUDENT, ...(dateFilter ? { createdAt: dateFilter } : {}) },
    }),
    prisma.user.count({
      where: {
        role: Role.STUDENT,
        isActive: true,
        ...(dateFilter ? { createdAt: dateFilter } : {}),
      },
    }),
    prisma.studentProfile.count({ where: { internshipStatus: InternshipStatus.UPCOMING } }),
    prisma.studentProfile.count({ where: { internshipStatus: InternshipStatus.ACTIVE } }),
    prisma.studentProfile.count({ where: { internshipStatus: InternshipStatus.COMPLETED } }),
    prisma.internshipTrack.count(),
    prisma.course.count({ where: { status: 'PUBLISHED' } }),
    prisma.lesson.count({
      where: { isPublished: true, module: { isPublished: true, course: { status: 'PUBLISHED' } } },
    }),
    prisma.quiz.count({ where: { status: 'PUBLISHED' } }),
    prisma.assignment.count({ where: { status: 'PUBLISHED' } }),
    prisma.project.count({ where: { status: 'PUBLISHED' } }),
    prisma.certificate.count({
      where: { status: 'ISSUED', ...(dateFilter ? { issueDate: dateFilter } : {}) },
    }),
  ]);

  return {
    totalStudents,
    activeStudents,
    upcomingInternships,
    activeInternships,
    completedInternships,
    totalTracks,
    publishedCourses,
    totalLessons,
    totalQuizzes,
    totalAssignments,
    totalProjects,
    certificatesIssued,
  };
}

export async function getInternshipOverviewAnalytics(
  filters: AnalyticsQueryInput,
): Promise<InternshipOverviewAnalyticsDTO> {
  const now = new Date();
  const in30Days = new Date(now.getTime() + 30 * 86400000);

  const [
    activeInternships,
    completedInternships,
    upcomingInternships,
    tracks,
    batches,
    upcomingEndProfiles,
  ] = await Promise.all([
    prisma.studentProfile.count({ where: { internshipStatus: InternshipStatus.ACTIVE } }),
    prisma.studentProfile.count({ where: { internshipStatus: InternshipStatus.COMPLETED } }),
    prisma.studentProfile.count({ where: { internshipStatus: InternshipStatus.UPCOMING } }),
    prisma.internshipTrack.findMany({
      where: filters.trackId ? { id: filters.trackId } : undefined,
      select: {
        id: true,
        name: true,
        _count: { select: { assignments: { where: { isCurrent: true } } } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.internshipBatch.findMany({
      where: {
        ...(filters.trackId ? { trackId: filters.trackId } : {}),
        ...(filters.batchId ? { id: filters.batchId } : {}),
      },
      select: {
        id: true,
        code: true,
        name: true,
        _count: { select: { assignments: { where: { isCurrent: true } } } },
      },
      orderBy: { startDate: 'desc' },
    }),
    prisma.studentProfile.findMany({
      where: {
        internshipStatus: InternshipStatus.ACTIVE,
        internshipEndDate: { gte: now, lte: in30Days },
      },
      select: {
        internshipEndDate: true,
        user: {
          select: {
            id: true,
            fullName: true,
            trackAssignments: {
              where: { isCurrent: true },
              take: 1,
              select: { track: { select: { name: true } } },
            },
          },
        },
      },
      orderBy: { internshipEndDate: 'asc' },
      take: 10,
    }),
  ]);

  const totalRelevant = activeInternships + completedInternships;

  return {
    activeInternships,
    completedInternships,
    upcomingInternships,
    internshipCompletionRate: pct(completedInternships, totalRelevant),
    enrolmentByTrack: tracks.map((t) => ({
      trackId: t.id,
      trackName: t.name,
      studentCount: t._count.assignments,
    })),
    enrolmentByBatch: batches.map((b) => ({
      batchId: b.id,
      batchCode: b.code,
      batchName: b.name,
      studentCount: b._count.assignments,
    })),
    upcomingEndDates: upcomingEndProfiles
      .filter((p) => p.internshipEndDate !== null)
      .map((p) => ({
        studentId: p.user.id,
        studentName: p.user.fullName,
        trackName: p.user.trackAssignments[0]?.track.name ?? null,
        endDate: p.internshipEndDate!.toISOString(),
      })),
  };
}

export async function getLearningOverviewAnalytics(
  filters: AnalyticsQueryInput,
): Promise<LearningOverviewAnalyticsDTO> {
  const range = resolveIstDateRange(filters.preset, filters.startDate, filters.endDate);
  const dateFilter = buildDateFilter(range);

  const [
    totalLessonsCompleted,
    videoProgressAgg,
    quizAgg,
    publishedAssignmentsCount,
    activeStudentsCount,
    distinctAssignmentSubPairs,
    totalAssignmentSubmissions,
    reviewedAssignmentSubmissions,
    totalProjectAssignments,
    completedProjectAssignments,
  ] = await Promise.all([
    prisma.lessonProgress.count({
      where: {
        status: 'COMPLETED',
        ...(dateFilter ? { completedAt: dateFilter } : {}),
        lesson: {
          isPublished: true,
          module: { isPublished: true, course: { status: 'PUBLISHED' } },
        },
      },
    }),
    prisma.lessonProgress.aggregate({
      where: {
        lesson: { lessonType: 'VIDEO', videoProvider: 'YOUTUBE', isPublished: true },
        ...(dateFilter ? { updatedAt: dateFilter } : {}),
      },
      _avg: { progressPercentage: true },
    }),
    prisma.quizAttempt.aggregate({
      where: {
        status: { in: ['SUBMITTED', 'EXPIRED'] },
        ...(dateFilter ? { submittedAt: dateFilter } : {}),
        quiz: { status: 'PUBLISHED' },
      },
      _count: { id: true },
      _avg: { percentage: true },
    }),
    prisma.assignment.count({ where: { status: 'PUBLISHED' } }),
    prisma.user.count({ where: { role: Role.STUDENT, isActive: true } }),
    prisma.assignmentSubmission.groupBy({
      by: ['assignmentId', 'studentId'],
      where: dateFilter ? { submittedAt: dateFilter } : undefined,
    }),
    prisma.assignmentSubmission.count({
      where: dateFilter ? { submittedAt: dateFilter } : undefined,
    }),
    prisma.assignmentSubmission.count({
      where: {
        status: { in: ['REVIEWED', 'RETURNED'] },
        ...(dateFilter ? { submittedAt: dateFilter } : {}),
      },
    }),
    prisma.projectAssignment.count({
      where: { isActive: true, project: { status: 'PUBLISHED' } },
    }),
    prisma.projectAssignment.count({
      where: { isActive: true, status: 'COMPLETED', project: { status: 'PUBLISHED' } },
    }),
  ]);

  const expectedSubmissions = publishedAssignmentsCount * activeStudentsCount;

  return {
    totalLessonsCompleted,
    averageVideoProgress: round2(videoProgressAgg._avg.progressPercentage ?? 0),
    videoTelemetryNote:
      'Video progress is an engagement indicator based on player telemetry, not verified attendance.',
    quizParticipationCount: quizAgg._count.id,
    averageQuizScore: round2(quizAgg._avg.percentage ?? 0),
    assignmentSubmissionRate: pct(distinctAssignmentSubPairs.length, expectedSubmissions),
    assignmentReviewCompletionRate: pct(reviewedAssignmentSubmissions, totalAssignmentSubmissions),
    projectCompletionRate: pct(completedProjectAssignments, totalProjectAssignments),
  };
}

export async function getStudentPerformanceList(filters: AnalyticsQueryInput): Promise<{
  students: StudentPerformanceRowDTO[];
  pagination: PaginationMetaDTO;
}> {
  const where: Prisma.UserWhereInput = {
    role: Role.STUDENT,
    ...(filters.search
      ? {
          OR: [
            { fullName: { contains: filters.search, mode: 'insensitive' } },
            { email: { contains: filters.search, mode: 'insensitive' } },
          ],
        }
      : {}),
    ...(filters.trackId || filters.batchId
      ? {
          trackAssignments: {
            some: {
              isCurrent: true,
              ...(filters.trackId ? { trackId: filters.trackId } : {}),
              ...(filters.batchId ? { batchId: filters.batchId } : {}),
            },
          },
        }
      : {}),
  };

  const totalItems = await prisma.user.count({ where });
  const totalPages = Math.max(1, Math.ceil(totalItems / filters.pageSize));
  const skip = (filters.page - 1) * filters.pageSize;

  const students = await prisma.user.findMany({
    where,
    select: {
      id: true,
      fullName: true,
      email: true,
      isActive: true,
      studentProfile: {
        select: {
          internshipStatus: true,
          internshipStartDate: true,
          internshipEndDate: true,
        },
      },
      trackAssignments: {
        where: { isCurrent: true },
        take: 1,
        select: {
          trackId: true,
          track: { select: { name: true } },
          batchId: true,
          batch: { select: { code: true } },
        },
      },
      completions: {
        orderBy: { updatedAt: 'desc' },
        take: 1,
        select: {
          status: true,
          certificates: {
            orderBy: { issueDate: 'desc' },
            take: 1,
            select: { status: true },
          },
        },
      },
    },
    orderBy: { fullName: 'asc' },
    skip,
    take: filters.pageSize,
  });

  if (students.length === 0) {
    return {
      students: [],
      pagination: {
        page: filters.page,
        pageSize: filters.pageSize,
        totalItems,
        totalPages,
      },
    };
  }

  const studentIds = students.map((s) => s.id);
  const trackIds = Array.from(
    new Set(students.map((s) => s.trackAssignments[0]?.trackId).filter(Boolean) as string[]),
  );

  // Batch queries to avoid N+1
  const [
    publishedLessons,
    completedLessonsByStudent,
    quizAvgByStudent,
    assignmentSubs,
    projectAssignments,
  ] = await Promise.all([
    trackIds.length > 0
      ? prisma.lesson.findMany({
          where: {
            isPublished: true,
            module: {
              isPublished: true,
              course: { status: 'PUBLISHED', trackId: { in: trackIds } },
            },
          },
          select: { id: true, module: { select: { course: { select: { trackId: true } } } } },
        })
      : [],
    prisma.lessonProgress.groupBy({
      by: ['studentId'],
      where: { studentId: { in: studentIds }, status: 'COMPLETED' },
      _count: { lessonId: true },
    }),
    prisma.quizAttempt.groupBy({
      by: ['studentId'],
      where: { studentId: { in: studentIds }, status: { in: ['SUBMITTED', 'EXPIRED'] } },
      _avg: { percentage: true },
    }),
    prisma.assignmentSubmission.findMany({
      where: { studentId: { in: studentIds } },
      select: {
        studentId: true,
        assignmentId: true,
        status: true,
        assignment: { select: { totalMarks: true } },
        reviews: {
          orderBy: { reviewedAt: 'desc' },
          take: 1,
          select: { obtainedMarks: true, reviewStatus: true },
        },
      },
    }),
    prisma.projectAssignment.findMany({
      where: { studentId: { in: studentIds }, isActive: true, project: { status: 'PUBLISHED' } },
      select: {
        studentId: true,
        project: { select: { totalMarks: true } },
        submissions: {
          select: {
            milestoneId: true,
            submissionNumber: true,
            status: true,
            reviews: {
              orderBy: { reviewedAt: 'desc' },
              take: 1,
              select: { obtainedMarks: true },
            },
          },
        },
      },
    }),
  ]);

  const lessonCountByTrack = new Map<string, number>();
  for (const l of publishedLessons) {
    const tId = l.module.course.trackId;
    lessonCountByTrack.set(tId, (lessonCountByTrack.get(tId) ?? 0) + 1);
  }

  const completedLessonsMap = new Map(
    completedLessonsByStudent.map((r) => [r.studentId, r._count.lessonId]),
  );
  const quizAvgMap = new Map(
    quizAvgByStudent.map((r) => [r.studentId, round2(r._avg.percentage ?? 0)]),
  );

  const rows: StudentPerformanceRowDTO[] = students.map((s) => {
    const ta = s.trackAssignments[0];
    const trackId = ta?.trackId ?? null;
    const totalLessons = trackId ? (lessonCountByTrack.get(trackId) ?? 0) : 0;
    const completedLessons = completedLessonsMap.get(s.id) ?? 0;

    const myAssignSubs = assignmentSubs.filter((sub) => sub.studentId === s.id);
    let approvedAssignments = 0;
    let assignPctSum = 0;
    let assignReviewedCount = 0;
    let pendingAssignReviews = 0;
    for (const sub of myAssignSubs) {
      if (sub.status === 'SUBMITTED' || sub.status === 'UNDER_REVIEW' || sub.status === 'LATE') {
        pendingAssignReviews += 1;
      }
      const rev = sub.reviews[0];
      if (rev) {
        assignReviewedCount += 1;
        assignPctSum += pct(rev.obtainedMarks, sub.assignment.totalMarks);
        if (rev.reviewStatus === 'APPROVED') approvedAssignments += 1;
      }
    }

    const myProjects = projectAssignments.filter((pa) => pa.studentId === s.id);
    let approvedMilestones = 0;
    let pendingProjectReviews = 0;
    let projectPctSum = 0;
    let projectScoredCount = 0;
    for (const pa of myProjects) {
      const latestByMs = new Map<string, (typeof pa.submissions)[number]>();
      for (const sub of pa.submissions) {
        const prev = latestByMs.get(sub.milestoneId);
        if (!prev || sub.submissionNumber > prev.submissionNumber) {
          latestByMs.set(sub.milestoneId, sub);
        }
      }
      let marksSum = 0;
      let hasReview = false;
      for (const sub of latestByMs.values()) {
        if (sub.status === 'APPROVED') approvedMilestones += 1;
        if (sub.status === 'SUBMITTED' || sub.status === 'UNDER_REVIEW') {
          pendingProjectReviews += 1;
        }
        if (sub.reviews[0]) {
          marksSum += sub.reviews[0].obtainedMarks;
          hasReview = true;
        }
      }
      if (hasReview && pa.project.totalMarks > 0) {
        projectPctSum += pct(marksSum, pa.project.totalMarks);
        projectScoredCount += 1;
      }
    }

    const latestComp = s.completions[0];
    const latestCert = latestComp?.certificates[0];

    return {
      studentId: s.id,
      fullName: s.fullName,
      email: s.email,
      isActive: s.isActive,
      internshipStatus: s.studentProfile?.internshipStatus ?? 'UPCOMING',
      trackId,
      trackName: ta?.track.name ?? null,
      batchId: ta?.batchId ?? null,
      batchCode: ta?.batch?.code ?? null,
      internshipStartDate: s.studentProfile?.internshipStartDate?.toISOString() ?? null,
      internshipEndDate: s.studentProfile?.internshipEndDate?.toISOString() ?? null,
      learningCompletionPercentage: pct(completedLessons, totalLessons),
      averageQuizPercentage: quizAvgMap.get(s.id) ?? 0,
      assignmentAverageScore:
        assignReviewedCount > 0 ? round2(assignPctSum / assignReviewedCount) : 0,
      projectAverageScore: projectScoredCount > 0 ? round2(projectPctSum / projectScoredCount) : 0,
      approvedAssignments,
      approvedProjectMilestones: approvedMilestones,
      pendingReviews: pendingAssignReviews + pendingProjectReviews,
      completionStatus: latestComp?.status ?? 'NOT_ELIGIBLE',
      certificateStatus: latestCert?.status ?? 'NONE',
    };
  });

  return {
    students: rows,
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      totalItems,
      totalPages,
    },
  };
}

export async function getStudentPerformanceProfile(
  studentId: string,
): Promise<StudentPerformanceProfileDTO> {
  const user = await prisma.user.findFirst({
    where: { id: studentId, role: Role.STUDENT },
    select: {
      id: true,
      fullName: true,
      email: true,
      isActive: true,
      studentProfile: true,
      trackAssignments: {
        where: { isCurrent: true },
        take: 1,
        include: { track: true, batch: true },
      },
      completions: {
        orderBy: { updatedAt: 'desc' },
        take: 1,
        include: { certificates: { orderBy: { issueDate: 'desc' }, take: 1 } },
      },
    },
  });

  if (!user) {
    throw new AppError(404, 'Student not found');
  }

  const ta = user.trackAssignments[0];
  const trackId = ta?.trackId ?? null;

  const [
    totalPublishedLessons,
    completedLessons,
    videoAgg,
    totalQuizzesCount,
    quizAttempts,
    totalAssignmentsCount,
    assignmentSubs,
    projectAssignments,
  ] = await Promise.all([
    trackId
      ? prisma.lesson.count({
          where: {
            isPublished: true,
            module: { isPublished: true, course: { status: 'PUBLISHED', trackId } },
          },
        })
      : 0,
    prisma.lessonProgress.count({ where: { studentId, status: 'COMPLETED' } }),
    prisma.lessonProgress.aggregate({
      where: { studentId, lesson: { lessonType: 'VIDEO' } },
      _avg: { progressPercentage: true },
    }),
    trackId ? prisma.quiz.count({ where: { status: 'PUBLISHED', course: { trackId } } }) : 0,
    prisma.quizAttempt.findMany({
      where: { studentId, status: { in: ['SUBMITTED', 'EXPIRED'] } },
      select: { quizId: true, percentage: true, passed: true },
    }),
    trackId ? prisma.assignment.count({ where: { status: 'PUBLISHED', course: { trackId } } }) : 0,
    prisma.assignmentSubmission.findMany({
      where: { studentId },
      select: {
        status: true,
        assignment: { select: { totalMarks: true } },
        reviews: {
          orderBy: { reviewedAt: 'desc' },
          take: 1,
          select: { obtainedMarks: true, reviewStatus: true },
        },
      },
    }),
    prisma.projectAssignment.findMany({
      where: { studentId, isActive: true, project: { status: 'PUBLISHED' } },
      select: {
        status: true,
        project: { select: { totalMarks: true } },
        submissions: {
          select: {
            milestoneId: true,
            submissionNumber: true,
            status: true,
            reviews: {
              orderBy: { reviewedAt: 'desc' },
              take: 1,
              select: { obtainedMarks: true },
            },
          },
        },
      },
    }),
  ]);

  const avgQuizPct =
    quizAttempts.length > 0
      ? round2(quizAttempts.reduce((s, a) => s + a.percentage, 0) / quizAttempts.length)
      : 0;
  const passedQuizzesCount = new Set(quizAttempts.filter((a) => a.passed).map((a) => a.quizId))
    .size;

  let approvedAssignments = 0;
  let assignPctSum = 0;
  let assignReviewedCount = 0;
  let pendingAssignReviews = 0;
  for (const sub of assignmentSubs) {
    if (sub.status === 'SUBMITTED' || sub.status === 'UNDER_REVIEW' || sub.status === 'LATE') {
      pendingAssignReviews += 1;
    }
    if (sub.reviews[0]) {
      assignReviewedCount += 1;
      assignPctSum += pct(sub.reviews[0].obtainedMarks, sub.assignment.totalMarks);
      if (sub.reviews[0].reviewStatus === 'APPROVED') approvedAssignments += 1;
    }
  }

  let approvedProjectMilestones = 0;
  let pendingProjectReviews = 0;
  let projectPctSum = 0;
  let projectScoredCount = 0;
  for (const pa of projectAssignments) {
    const latestByMs = new Map<string, (typeof pa.submissions)[number]>();
    for (const sub of pa.submissions) {
      const prev = latestByMs.get(sub.milestoneId);
      if (!prev || sub.submissionNumber > prev.submissionNumber) {
        latestByMs.set(sub.milestoneId, sub);
      }
    }
    let marksSum = 0;
    let hasReview = false;
    for (const sub of latestByMs.values()) {
      if (sub.status === 'APPROVED') approvedProjectMilestones += 1;
      if (sub.status === 'SUBMITTED' || sub.status === 'UNDER_REVIEW') {
        pendingProjectReviews += 1;
      }
      if (sub.reviews[0]) {
        marksSum += sub.reviews[0].obtainedMarks;
        hasReview = true;
      }
    }
    if (hasReview && pa.project.totalMarks > 0) {
      projectPctSum += pct(marksSum, pa.project.totalMarks);
      projectScoredCount += 1;
    }
  }

  const latestComp = user.completions[0];
  const latestCert = latestComp?.certificates[0];

  return {
    studentId: user.id,
    fullName: user.fullName,
    email: user.email,
    isActive: user.isActive,
    internshipStatus: user.studentProfile?.internshipStatus ?? 'UPCOMING',
    trackId,
    trackName: ta?.track.name ?? null,
    batchId: ta?.batchId ?? null,
    batchCode: ta?.batch?.code ?? null,
    internshipStartDate: user.studentProfile?.internshipStartDate?.toISOString() ?? null,
    internshipEndDate: user.studentProfile?.internshipEndDate?.toISOString() ?? null,
    learningCompletionPercentage: pct(completedLessons, totalPublishedLessons),
    averageQuizPercentage: avgQuizPct,
    assignmentAverageScore:
      assignReviewedCount > 0 ? round2(assignPctSum / assignReviewedCount) : 0,
    projectAverageScore: projectScoredCount > 0 ? round2(projectPctSum / projectScoredCount) : 0,
    approvedAssignments,
    approvedProjectMilestones,
    pendingReviews: pendingAssignReviews + pendingProjectReviews,
    completionStatus: latestComp?.status ?? 'NOT_ELIGIBLE',
    certificateStatus: latestCert?.status ?? 'NONE',
    completedLessons,
    totalPublishedLessons,
    averageVideoProgress: round2(videoAgg._avg.progressPercentage ?? 0),
    quizAttemptsCount: quizAttempts.length,
    passedQuizzesCount,
    totalQuizzesCount,
    assignmentSubmissionsCount: assignmentSubs.length,
    totalAssignmentsCount,
    assignedProjectsCount: projectAssignments.length,
    completedProjectsCount: projectAssignments.filter((p) => p.status === 'COMPLETED').length,
    methodologyNotes: [
      'Learning completion = completed published lessons / total published lessons in assigned track.',
      'Quiz average = mean percentage across submitted/expired quiz attempts.',
      'Assignment average = mean (obtainedMarks / assignment.totalMarks * 100) across reviewed submissions.',
      'Project average = mean (sum of latest milestone review marks / project.totalMarks * 100) across evaluated projects.',
      'Video progress is an engagement indicator and does not represent verified attendance.',
    ],
  };
}

export async function getTrackAnalyticsList(
  filters: AnalyticsQueryInput,
): Promise<TrackAnalyticsRowDTO[]> {
  const tracks = await prisma.internshipTrack.findMany({
    where: filters.trackId ? { id: filters.trackId } : undefined,
    orderBy: { name: 'asc' },
  });

  const results: TrackAnalyticsRowDTO[] = [];
  for (const track of tracks) {
    const [assignments, publishedLessonsCount, publishedAssignmentsCount, certificatesIssued] =
      await Promise.all([
        prisma.studentTrackAssignment.findMany({
          where: { trackId: track.id, isCurrent: true },
          select: {
            studentId: true,
            student: { select: { studentProfile: { select: { internshipStatus: true } } } },
          },
        }),
        prisma.lesson.count({
          where: {
            isPublished: true,
            module: { isPublished: true, course: { status: 'PUBLISHED', trackId: track.id } },
          },
        }),
        prisma.assignment.count({ where: { status: 'PUBLISHED', course: { trackId: track.id } } }),
        prisma.certificate.count({
          where: { status: 'ISSUED', completion: { trackId: track.id } },
        }),
      ]);

    const studentIds = assignments.map((a) => a.studentId);
    const totalEnrolled = studentIds.length;
    const activeStudents = assignments.filter(
      (a) => a.student.studentProfile?.internshipStatus === 'ACTIVE',
    ).length;
    const completedStudents = assignments.filter(
      (a) => a.student.studentProfile?.internshipStatus === 'COMPLETED',
    ).length;

    let avgCourseProgress = 0;
    let avgQuizPerformance = 0;
    let assignmentSubmissionRate = 0;
    let projectCompletionRate = 0;

    if (studentIds.length > 0) {
      const [completedLessons, quizAvg, assignSubGroups, projTotal, projDone] = await Promise.all([
        prisma.lessonProgress.count({
          where: {
            studentId: { in: studentIds },
            status: 'COMPLETED',
            lesson: { isPublished: true, module: { course: { trackId: track.id } } },
          },
        }),
        prisma.quizAttempt.aggregate({
          where: {
            studentId: { in: studentIds },
            status: { in: ['SUBMITTED', 'EXPIRED'] },
            quiz: { course: { trackId: track.id } },
          },
          _avg: { percentage: true },
        }),
        prisma.assignmentSubmission.groupBy({
          by: ['assignmentId', 'studentId'],
          where: {
            studentId: { in: studentIds },
            assignment: { course: { trackId: track.id } },
          },
        }),
        prisma.projectAssignment.count({
          where: { isActive: true, studentId: { in: studentIds }, project: { trackId: track.id } },
        }),
        prisma.projectAssignment.count({
          where: {
            isActive: true,
            status: 'COMPLETED',
            studentId: { in: studentIds },
            project: { trackId: track.id },
          },
        }),
      ]);

      avgCourseProgress = pct(completedLessons, publishedLessonsCount * totalEnrolled);
      avgQuizPerformance = round2(quizAvg._avg.percentage ?? 0);
      assignmentSubmissionRate = pct(
        assignSubGroups.length,
        publishedAssignmentsCount * totalEnrolled,
      );
      projectCompletionRate = pct(projDone, projTotal);
    }

    results.push({
      trackId: track.id,
      trackName: track.name,
      isActive: track.isActive,
      totalEnrolled,
      activeStudents,
      completedStudents,
      completionPercentage: pct(completedStudents, totalEnrolled),
      averageCourseProgress: avgCourseProgress,
      averageQuizPerformance: avgQuizPerformance,
      assignmentSubmissionRate,
      projectCompletionRate,
      certificatesIssued,
    });
  }

  return results;
}

export async function getTrackAnalyticsDetail(trackId: string) {
  const list = await getTrackAnalyticsList({
    preset: 'ALL',
    trackId,
    page: 1,
    pageSize: 20,
    format: 'json',
  });
  if (!list[0]) {
    throw new AppError(404, 'Internship track not found');
  }
  const { students } = await getStudentPerformanceList({
    preset: 'ALL',
    trackId,
    page: 1,
    pageSize: 100,
    format: 'json',
  });
  return { track: list[0], students };
}

export async function getBatchAnalyticsList(
  filters: AnalyticsQueryInput,
): Promise<BatchAnalyticsRowDTO[]> {
  const batches = await prisma.internshipBatch.findMany({
    where: {
      ...(filters.trackId ? { trackId: filters.trackId } : {}),
      ...(filters.batchId ? { id: filters.batchId } : {}),
    },
    include: { track: { select: { name: true } } },
    orderBy: { startDate: 'desc' },
  });

  const rows: BatchAnalyticsRowDTO[] = [];
  for (const b of batches) {
    const assignments = await prisma.studentTrackAssignment.findMany({
      where: { batchId: b.id, isCurrent: true },
      select: {
        studentId: true,
        student: { select: { studentProfile: { select: { internshipStatus: true } } } },
      },
    });
    const studentIds = assignments.map((a) => a.studentId);
    const totalStudents = studentIds.length;
    const completedInternships = assignments.filter(
      (a) => a.student.studentProfile?.internshipStatus === 'COMPLETED',
    ).length;

    let averageCourseProgress = 0;
    let averageQuizPerformance = 0;
    let pendingWorkCount = 0;
    let certificatesIssued = 0;

    if (studentIds.length > 0) {
      const [publishedLessonsCount, completedLessons, quizAvg, pendingAssign, pendingMs, certs] =
        await Promise.all([
          prisma.lesson.count({
            where: {
              isPublished: true,
              module: { isPublished: true, course: { status: 'PUBLISHED', trackId: b.trackId } },
            },
          }),
          prisma.lessonProgress.count({
            where: { studentId: { in: studentIds }, status: 'COMPLETED' },
          }),
          prisma.quizAttempt.aggregate({
            where: {
              studentId: { in: studentIds },
              status: { in: ['SUBMITTED', 'EXPIRED'] },
            },
            _avg: { percentage: true },
          }),
          prisma.assignmentSubmission.count({
            where: { studentId: { in: studentIds }, status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
          }),
          prisma.milestoneSubmission.count({
            where: {
              submittedById: { in: studentIds },
              status: { in: ['SUBMITTED', 'UNDER_REVIEW'] },
            },
          }),
          prisma.certificate.count({
            where: { status: 'ISSUED', completion: { batchId: b.id } },
          }),
        ]);

      averageCourseProgress = pct(completedLessons, publishedLessonsCount * totalStudents);
      averageQuizPerformance = round2(quizAvg._avg.percentage ?? 0);
      pendingWorkCount = pendingAssign + pendingMs;
      certificatesIssued = certs;
    }

    rows.push({
      batchId: b.id,
      code: b.code,
      name: b.name,
      trackId: b.trackId,
      trackName: b.track.name,
      status: b.status,
      startDate: b.startDate.toISOString(),
      endDate: b.endDate.toISOString(),
      totalStudents,
      averageCourseProgress,
      averageQuizPerformance,
      pendingWorkCount,
      completedInternships,
      certificatesIssued,
    });
  }

  return rows;
}

export async function getBatchAnalyticsDetail(batchId: string) {
  const list = await getBatchAnalyticsList({
    preset: 'ALL',
    batchId,
    page: 1,
    pageSize: 20,
    format: 'json',
  });
  if (!list[0]) {
    throw new AppError(404, 'Internship batch not found');
  }
  const { students } = await getStudentPerformanceList({
    preset: 'ALL',
    batchId,
    page: 1,
    pageSize: 100,
    format: 'json',
  });
  return { batch: list[0], students };
}

export async function getCourseAnalyticsList(
  filters: AnalyticsQueryInput,
): Promise<CourseAnalyticsRowDTO[]> {
  const courses = await prisma.course.findMany({
    where: {
      status: { not: 'ARCHIVED' },
      ...(filters.trackId ? { trackId: filters.trackId } : {}),
      ...(filters.courseId ? { id: filters.courseId } : {}),
    },
    include: {
      track: {
        select: {
          name: true,
          _count: { select: { assignments: { where: { isCurrent: true } } } },
        },
      },
      modules: {
        where: { isPublished: true },
        select: {
          id: true,
          lessons: {
            where: { isPublished: true },
            select: { id: true, lessonType: true, videoProvider: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const rows: CourseAnalyticsRowDTO[] = [];
  for (const c of courses) {
    const lessonIds = c.modules.flatMap((m) => m.lessons.map((l) => l.id));
    const videoLessonIds = c.modules.flatMap((m) =>
      m.lessons
        .filter((l) => l.lessonType === 'VIDEO' && l.videoProvider === 'YOUTUBE')
        .map((l) => l.id),
    );
    const enrolledStudents = c.track._count.assignments;

    const [completedLessons, videoAvg, quizAgg, assignSubsCount] = await Promise.all([
      lessonIds.length > 0
        ? prisma.lessonProgress.count({
            where: { lessonId: { in: lessonIds }, status: 'COMPLETED' },
          })
        : 0,
      videoLessonIds.length > 0
        ? prisma.lessonProgress.aggregate({
            where: { lessonId: { in: videoLessonIds } },
            _avg: { progressPercentage: true },
          })
        : { _avg: { progressPercentage: 0 } },
      prisma.quizAttempt.aggregate({
        where: { quiz: { courseId: c.id }, status: { in: ['SUBMITTED', 'EXPIRED'] } },
        _count: { id: true },
        _avg: { percentage: true },
      }),
      prisma.assignmentSubmission.count({ where: { assignment: { courseId: c.id } } }),
    ]);

    rows.push({
      courseId: c.id,
      title: c.title,
      trackName: c.track.name,
      status: c.status,
      enrolledStudents,
      publishedModulesCount: c.modules.length,
      publishedLessonsCount: lessonIds.length,
      averageLearningProgress: pct(completedLessons, lessonIds.length * enrolledStudents),
      averageVideoEngagement: round2(videoAvg._avg.progressPercentage ?? 0),
      quizAttemptsCount: quizAgg._count.id,
      averageQuizScore: round2(quizAgg._avg.percentage ?? 0),
      assignmentSubmissionsCount: assignSubsCount,
    });
  }

  return rows;
}

export async function getCourseAnalyticsDetail(
  courseId: string,
): Promise<CourseDetailAnalyticsDTO> {
  const list = await getCourseAnalyticsList({
    preset: 'ALL',
    courseId,
    page: 1,
    pageSize: 20,
    format: 'json',
  });
  if (!list[0]) {
    throw new AppError(404, 'Course not found');
  }

  const lessons = await prisma.lesson.findMany({
    where: { module: { courseId, isPublished: true }, isPublished: true },
    select: {
      id: true,
      title: true,
      lessonType: true,
      module: { select: { title: true, order: true } },
      progressRecords: {
        select: { status: true, progressPercentage: true },
      },
    },
    orderBy: [{ module: { order: 'asc' } }, { order: 'asc' }],
  });

  const enrolled = list[0].enrolledStudents;

  return {
    course: list[0],
    lessons: lessons.map((l) => {
      const openedCount = l.progressRecords.length;
      const startedCount = l.progressRecords.filter(
        (p) => p.status === 'IN_PROGRESS' || p.status === 'COMPLETED',
      ).length;
      const completedCount = l.progressRecords.filter((p) => p.status === 'COMPLETED').length;
      const avgObs =
        openedCount > 0
          ? round2(l.progressRecords.reduce((s, p) => s + p.progressPercentage, 0) / openedCount)
          : 0;

      return {
        lessonId: l.id,
        title: l.title,
        moduleTitle: l.module.title,
        lessonType: l.lessonType,
        openedCount,
        startedCount,
        completedCount,
        averageObservedProgress: avgObs,
        completionPercentage: pct(completedCount, enrolled),
      };
    }),
    telemetryNote:
      'Video engagement metrics reflect observed playback progress and do not verify attendance.',
  };
}

export async function getCompletionCertificateAnalytics(
  filters: AnalyticsQueryInput,
): Promise<CompletionCertificateAnalyticsDTO> {
  const range = resolveIstDateRange(filters.preset, filters.startDate, filters.endDate);
  const dateFilter = buildDateFilter(range);

  const compWhere: Prisma.InternshipCompletionWhereInput = {
    ...(filters.trackId ? { trackId: filters.trackId } : {}),
    ...(filters.batchId ? { batchId: filters.batchId } : {}),
    ...(dateFilter ? { updatedAt: dateFilter } : {}),
  };

  const certWhere: Prisma.CertificateWhereInput = {
    ...(filters.trackId || filters.batchId
      ? {
          completion: {
            ...(filters.trackId ? { trackId: filters.trackId } : {}),
            ...(filters.batchId ? { batchId: filters.batchId } : {}),
          },
        }
      : {}),
    ...(dateFilter ? { issueDate: dateFilter } : {}),
  };

  const [groupedComps, certificatesIssued, certificatesRevoked, certificatesReissued] =
    await Promise.all([
      prisma.internshipCompletion.groupBy({
        by: ['status'],
        where: compWhere,
        _count: { id: true },
      }),
      prisma.certificate.count({ where: { ...certWhere, status: 'ISSUED' } }),
      prisma.certificate.count({ where: { ...certWhere, status: 'REVOKED' } }),
      prisma.certificate.count({
        where: { ...certWhere, replacesCertificateId: { not: null } },
      }),
    ]);

  const countByStatus = new Map(groupedComps.map((g) => [g.status, g._count.id]));

  return {
    eligibleStudents: countByStatus.get('ELIGIBLE') ?? 0,
    pendingApprovals: countByStatus.get('PENDING_APPROVAL') ?? 0,
    approvedCompletions: countByStatus.get('APPROVED') ?? 0,
    rejectedCompletions: countByStatus.get('REJECTED') ?? 0,
    notEligibleStudents: countByStatus.get('NOT_ELIGIBLE') ?? 0,
    certificatesIssued,
    certificatesRevoked,
    certificatesReissued,
  };
}
