import { AttemptStatus, Prisma, QuizStatus, Role } from '@prisma/client';
import type {
  QuizAnalyticsItem,
  QuizAnalyticsOverview,
  QuizAttemptAnalyticsRow,
  StudentQuizAnalyticsReport,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';

export interface QuizAnalyticsFilters {
  trackId?: string;
  courseId?: string;
  batchId?: string;
  quizId?: string;
  status?: AttemptStatus;
}

export async function getQuizAnalyticsOverview(
  filters: QuizAnalyticsFilters,
): Promise<QuizAnalyticsOverview> {
  const quizWhere: Prisma.QuizWhereInput = {
    ...(filters.quizId ? { id: filters.quizId } : {}),
    ...(filters.courseId ? { courseId: filters.courseId } : {}),
    ...(filters.trackId ? { course: { trackId: filters.trackId } } : {}),
  };

  const attemptWhere: Prisma.QuizAttemptWhereInput = {
    quiz: quizWhere,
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

  const [totalQuizzes, publishedQuizzes, totalAttempts, completedAttempts, submittedAttempts] =
    await Promise.all([
      prisma.quiz.count({ where: quizWhere }),
      prisma.quiz.count({ where: { ...quizWhere, status: QuizStatus.PUBLISHED } }),
      prisma.quizAttempt.count({ where: attemptWhere }),
      prisma.quizAttempt.count({
        where: { ...attemptWhere, status: AttemptStatus.SUBMITTED },
      }),
      prisma.quizAttempt.findMany({
        where: { ...attemptWhere, status: AttemptStatus.SUBMITTED },
        select: { percentage: true, passed: true },
      }),
    ]);

  const count = submittedAttempts.length;
  const avgPct =
    count === 0
      ? 0
      : Math.round((submittedAttempts.reduce((sum, a) => sum + a.percentage, 0) / count) * 10) / 10;
  const passedCount = submittedAttempts.filter((a) => a.passed).length;
  const passPct = count === 0 ? 0 : Math.round((passedCount / count) * 1000) / 10;
  const failPct = count === 0 ? 0 : Math.round(((count - passedCount) / count) * 1000) / 10;

  return {
    totalQuizzes,
    publishedQuizzes,
    totalAttempts,
    completedAttempts,
    averagePercentage: avgPct,
    passPercentage: passPct,
    failurePercentage: failPct,
  };
}

export async function getQuizAnalyticsList(
  filters: QuizAnalyticsFilters,
): Promise<QuizAnalyticsItem[]> {
  const quizzes = await prisma.quiz.findMany({
    where: {
      ...(filters.quizId ? { id: filters.quizId } : {}),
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
      attempts: {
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
        select: {
          studentId: true,
          status: true,
          percentage: true,
          passed: true,
        },
      },
    },
  });

  return quizzes.map((quiz) => {
    const startedStudentIds = new Set(quiz.attempts.map((a) => a.studentId));
    const submitted = quiz.attempts.filter((a) => a.status === AttemptStatus.SUBMITTED);
    const submittedStudentIds = new Set(submitted.map((a) => a.studentId));
    const passedStudentIds = new Set(submitted.filter((a) => a.passed).map((a) => a.studentId));

    const percentages = submitted.map((a) => a.percentage);
    const avg =
      percentages.length === 0
        ? 0
        : Math.round((percentages.reduce((s, p) => s + p, 0) / percentages.length) * 10) / 10;
    const highest = percentages.length === 0 ? 0 : Math.max(...percentages);
    const lowest = percentages.length === 0 ? 0 : Math.min(...percentages);

    return {
      quizId: quiz.id,
      quizTitle: quiz.title,
      courseId: quiz.course.id,
      courseTitle: quiz.course.title,
      trackId: quiz.course.track.id,
      trackName: quiz.course.track.name,
      totalAssignedStudents: quiz.course.track._count.assignments,
      studentsStarted: startedStudentIds.size,
      studentsSubmitted: submittedStudentIds.size,
      studentsPassed: passedStudentIds.size,
      studentsFailed: Math.max(0, submittedStudentIds.size - passedStudentIds.size),
      averagePercentage: avg,
      highestPercentage: highest,
      lowestPercentage: lowest,
    };
  });
}

export async function getQuizAnalyticsDetail(quizId: string): Promise<{
  quiz: {
    id: string;
    title: string;
    courseTitle: string;
    totalMarks: number;
    passingMarks: number;
  };
  attempts: QuizAttemptAnalyticsRow[];
}> {
  const quiz = await prisma.quiz.findUnique({
    where: { id: quizId },
    include: {
      course: { select: { title: true } },
      attempts: {
        orderBy: [{ submittedAt: 'desc' }, { startedAt: 'desc' }],
        include: {
          student: {
            select: { id: true, fullName: true, email: true },
          },
        },
      },
    },
  });

  if (!quiz) {
    throw new AppError(404, 'Quiz not found', 'QUIZ_NOT_FOUND');
  }

  return {
    quiz: {
      id: quiz.id,
      title: quiz.title,
      courseTitle: quiz.course.title,
      totalMarks: quiz.totalMarks,
      passingMarks: quiz.passingMarks,
    },
    attempts: quiz.attempts.map((a) => ({
      attemptId: a.id,
      studentId: a.student.id,
      studentName: a.student.fullName,
      studentEmail: a.student.email,
      attemptNumber: a.attemptNumber,
      status: a.status,
      obtainedMarks: a.obtainedMarks,
      totalMarks: a.totalMarks,
      percentage: a.percentage,
      passed: a.passed,
      startedAt: a.startedAt.toISOString(),
      submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    })),
  };
}

export async function getStudentQuizAnalyticsReport(
  studentId: string,
): Promise<StudentQuizAnalyticsReport> {
  const student = await prisma.user.findFirst({
    where: { id: studentId, role: Role.STUDENT },
    select: { id: true, fullName: true, email: true },
  });

  if (!student) {
    throw new AppError(404, 'Student not found', 'STUDENT_NOT_FOUND');
  }

  const attempts = await prisma.quizAttempt.findMany({
    where: { studentId },
    orderBy: [{ quizId: 'asc' }, { attemptNumber: 'desc' }],
    include: {
      quiz: {
        select: {
          id: true,
          title: true,
          maxAttempts: true,
          course: { select: { title: true } },
        },
      },
    },
  });

  const byQuiz = new Map<string, typeof attempts>();
  for (const a of attempts) {
    const list = byQuiz.get(a.quizId) ?? [];
    list.push(a);
    byQuiz.set(a.quizId, list);
  }

  const quizzes = Array.from(byQuiz.entries()).map(([quizId, list]) => {
    const first = list[0]!;
    const submitted = list.filter((a) => a.status === AttemptStatus.SUBMITTED);
    const bestPercentage =
      submitted.length > 0 ? Math.max(...submitted.map((a) => a.percentage)) : null;
    const latestSubmitted = submitted[0] ?? null;
    const passed = submitted.some((a) => a.passed);

    return {
      quizId,
      quizTitle: first.quiz.title,
      courseTitle: first.quiz.course.title,
      attemptsUsed: list.length,
      maxAttempts: first.quiz.maxAttempts,
      bestPercentage,
      latestPercentage: latestSubmitted ? latestSubmitted.percentage : null,
      passed,
      latestSubmittedAt: latestSubmitted?.submittedAt
        ? latestSubmitted.submittedAt.toISOString()
        : null,
      attempts: list.map((a) => ({
        id: a.id,
        attemptNumber: a.attemptNumber,
        status: a.status,
        startedAt: a.startedAt.toISOString(),
        expiresAt: a.expiresAt.toISOString(),
        submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
        totalMarks: a.totalMarks,
        obtainedMarks: a.obtainedMarks,
        percentage: a.percentage,
        passed: a.passed,
      })),
    };
  });

  return { student, quizzes };
}
