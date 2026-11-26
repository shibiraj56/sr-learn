import { Prisma } from '@prisma/client';
import type {
  CompletionCriterionResultDTO,
  CompletionEvaluationBreakdownDTO,
  CompletionRequirementType,
  CriterionStatus,
} from '@sr-learn/shared';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import { calculateProjectAssignmentProgress } from '../projects/projects.serializers.js';

interface RequirementConfig {
  requirementType: CompletionRequirementType;
  isRequired: boolean;
  minimumScore: number | null;
  configuration: Record<string, unknown> | null;
}

const DEFAULT_REQUIREMENTS: RequirementConfig[] = [
  {
    requirementType: 'INTERNSHIP_DURATION',
    isRequired: true,
    minimumScore: null,
    configuration: null,
  },
  {
    requirementType: 'COURSE_COMPLETION',
    isRequired: true,
    minimumScore: 100,
    configuration: null,
  },
  {
    requirementType: 'QUIZ_SCORE',
    isRequired: true,
    minimumScore: null,
    configuration: null,
  },
  {
    requirementType: 'ASSIGNMENT_APPROVAL',
    isRequired: true,
    minimumScore: null,
    configuration: null,
  },
  {
    requirementType: 'PROJECT_COMPLETION',
    isRequired: true,
    minimumScore: null,
    configuration: null,
  },
];

async function resolveRequirements(
  batchId: string | null,
  trackId: string | null,
): Promise<RequirementConfig[]> {
  const merged = new Map<CompletionRequirementType, RequirementConfig>();
  for (const def of DEFAULT_REQUIREMENTS) {
    merged.set(def.requirementType, def);
  }

  const applyRows = (
    rows: Array<{
      requirementType: string;
      isRequired: boolean;
      minimumScore: number | null;
      configuration: unknown;
    }>,
  ) => {
    for (const r of rows) {
      const reqType = r.requirementType as CompletionRequirementType;
      merged.set(reqType, {
        requirementType: reqType,
        isRequired: r.isRequired,
        minimumScore: r.minimumScore,
        configuration: (r.configuration as Record<string, unknown> | null) ?? null,
      });
    }
  };

  const globalReqs = await prisma.completionRequirement.findMany({
    where: { batchId: null, trackId: null },
  });
  applyRows(globalReqs);

  if (trackId) {
    const trackReqs = await prisma.completionRequirement.findMany({
      where: { trackId, batchId: null },
    });
    applyRows(trackReqs);
  }

  if (batchId) {
    const batchReqs = await prisma.completionRequirement.findMany({ where: { batchId } });
    applyRows(batchReqs);
  }

  return Array.from(merged.values());
}

export async function evaluateStudentEligibility(
  studentId: string,
  trackAssignmentId?: string | null,
) {
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    include: {
      studentProfile: true,
      trackAssignments: {
        include: { track: true, batch: true },
        orderBy: [{ isCurrent: 'desc' }, { assignedAt: 'desc' }],
      },
    },
  });

  if (!student || student.role !== 'STUDENT') {
    throw new AppError(404, 'Student not found');
  }

  const targetAssignment = trackAssignmentId
    ? student.trackAssignments.find((a) => a.id === trackAssignmentId)
    : student.trackAssignments[0];

  if (!targetAssignment) {
    throw new AppError(400, 'Student does not have an internship track assignment');
  }

  const trackId = targetAssignment.trackId;
  const batchId = targetAssignment.batchId;

  const requirements = await resolveRequirements(batchId, trackId);

  // 1. Course & Lesson Completion
  const courses = await prisma.course.findMany({
    where: { trackId, status: 'PUBLISHED' },
    include: {
      modules: {
        where: { isPublished: true },
        include: { lessons: { where: { isPublished: true }, select: { id: true } } },
      },
    },
  });
  const publishedLessonIds = courses.flatMap((c) =>
    c.modules.flatMap((m) => m.lessons.map((l) => l.id)),
  );
  const completedLessonsCount =
    publishedLessonIds.length > 0
      ? await prisma.lessonProgress.count({
          where: {
            studentId,
            lessonId: { in: publishedLessonIds },
            status: 'COMPLETED',
          },
        })
      : 0;
  const courseProgressPercentage =
    publishedLessonIds.length > 0
      ? Math.round((completedLessonsCount / publishedLessonIds.length) * 100)
      : 100;

  // 2. Quizzes
  const publishedQuizzes = await prisma.quiz.findMany({
    where: { course: { trackId }, status: 'PUBLISHED' },
    select: { id: true, title: true, totalMarks: true, passingMarks: true },
  });
  const quizAttempts =
    publishedQuizzes.length > 0
      ? await prisma.quizAttempt.findMany({
          where: {
            studentId,
            quizId: { in: publishedQuizzes.map((q) => q.id) },
            status: { in: ['SUBMITTED', 'EXPIRED'] },
          },
          orderBy: { percentage: 'desc' },
        })
      : [];

  let passedQuizzes = 0;
  let quizScoreSum = 0;
  let quizMaxSum = 0;
  let quizPctSum = 0;
  for (const quiz of publishedQuizzes) {
    const best = quizAttempts.find((a) => a.quizId === quiz.id);
    quizMaxSum += quiz.totalMarks;
    if (best) {
      quizScoreSum += best.obtainedMarks;
      quizPctSum += best.percentage;
      if (best.passed) passedQuizzes += 1;
    }
  }
  const quizAveragePercentage =
    publishedQuizzes.length > 0 ? Math.round(quizPctSum / publishedQuizzes.length) : 100;

  // 3. Assignments (Milestone 6)
  const publishedAssignments = await prisma.assignment.findMany({
    where: { course: { trackId }, status: 'PUBLISHED' },
    select: { id: true, title: true, totalMarks: true, passingMarks: true },
  });
  const assignmentSubmissions =
    publishedAssignments.length > 0
      ? await prisma.assignmentSubmission.findMany({
          where: {
            studentId,
            assignmentId: { in: publishedAssignments.map((a) => a.id) },
          },
          include: {
            reviews: { orderBy: { reviewedAt: 'desc' }, take: 1 },
          },
          orderBy: { submissionNumber: 'desc' },
        })
      : [];

  let approvedAssignments = 0;
  let assignmentScoreSum = 0;
  let assignmentMaxSum = 0;
  for (const task of publishedAssignments) {
    assignmentMaxSum += task.totalMarks;
    const subsForTask = assignmentSubmissions.filter((s) => s.assignmentId === task.id);
    const approvedSub = subsForTask.find((s) => s.reviews[0]?.reviewStatus === 'APPROVED');
    const latestReview = subsForTask[0]?.reviews[0];
    if (approvedSub) {
      approvedAssignments += 1;
      assignmentScoreSum += approvedSub.reviews[0]?.obtainedMarks ?? 0;
    } else if (latestReview) {
      assignmentScoreSum += latestReview.obtainedMarks;
    }
  }

  // 4. Projects (Milestone 7)
  const projectAssignments = await prisma.projectAssignment.findMany({
    where: {
      isActive: true,
      project: { status: 'PUBLISHED' },
      OR: [{ studentId }, { members: { some: { studentId } } }],
    },
    include: {
      project: {
        include: {
          milestones: { select: { id: true, isRequired: true, status: true, totalMarks: true } },
        },
      },
      submissions: {
        include: { reviews: true },
      },
    },
  });

  let completedProjects = 0;
  let projectScoreSum = 0;
  let projectMaxSum = 0;
  for (const pa of projectAssignments) {
    const prog = calculateProjectAssignmentProgress(
      pa.project.milestones,
      pa.submissions,
      pa.project.totalMarks,
      pa.project.passingMarks,
    );
    projectMaxSum += prog.totalProjectMarks;
    projectScoreSum += prog.obtainedMarks;
    if (pa.status === 'COMPLETED') {
      completedProjects += 1;
    }
  }

  // 5. Duration Check
  const now = new Date();
  const effectiveEndDate =
    student.studentProfile?.internshipEndDate ?? targetAssignment.batch?.endDate ?? null;
  const durationCompleted =
    student.studentProfile?.internshipStatus === 'COMPLETED' ||
    !effectiveEndDate ||
    now.getTime() >= effectiveEndDate.getTime();

  // Overall Score
  const totalScore = Math.round((quizScoreSum + assignmentScoreSum + projectScoreSum) * 100) / 100;
  const maximumScore = Math.round((quizMaxSum + assignmentMaxSum + projectMaxSum) * 100) / 100;
  const overallScorePercentage =
    maximumScore > 0 ? Math.round((totalScore / maximumScore) * 100) : 100;

  // Evaluate each configured requirement
  const criteria: CompletionCriterionResultDTO[] = [];
  const missingRequirements: string[] = [];

  for (const req of requirements) {
    let status: CriterionStatus = 'PENDING';
    let met = false;
    let label = '';
    let currentValue = '';
    let targetValue = '';
    let missingReason: string | null = null;

    if (req.requirementType === 'INTERNSHIP_DURATION') {
      label = 'Internship Duration';
      status = durationCompleted ? 'COMPLETED' : 'PENDING';
      met = status === 'COMPLETED';
      currentValue = durationCompleted ? 'Completed' : 'In Progress';
      targetValue = effectiveEndDate
        ? `End date ${effectiveEndDate.toISOString().slice(0, 10)}`
        : 'Active';
      if (status === 'PENDING') {
        missingReason = `Internship end date (${effectiveEndDate?.toISOString().slice(0, 10)}) has not been reached`;
      }
    } else if (req.requirementType === 'COURSE_COMPLETION') {
      label = 'Course & Lesson Completion';
      const targetPct = req.minimumScore ?? 100;
      if (publishedLessonIds.length === 0) {
        status = 'NOT_CONFIGURED';
        met = false;
        currentValue = '0/0 applicable lessons';
        targetValue = `${targetPct}%`;
      } else if (courseProgressPercentage >= targetPct) {
        status = 'COMPLETED';
        met = true;
        currentValue = `${completedLessonsCount}/${publishedLessonIds.length} lessons (${courseProgressPercentage}%)`;
        targetValue = `${targetPct}%`;
      } else {
        status = 'PENDING';
        met = false;
        currentValue = `${completedLessonsCount}/${publishedLessonIds.length} lessons (${courseProgressPercentage}%)`;
        targetValue = `${targetPct}%`;
        missingReason = `Course completion is ${courseProgressPercentage}% (required ${targetPct}%)`;
      }
    } else if (req.requirementType === 'QUIZ_SCORE') {
      label = 'Quizzes Passed';
      const configuredMinCount =
        typeof req.configuration?.minimumCount === 'number' ? req.configuration.minimumCount : null;
      const targetCount = configuredMinCount ?? publishedQuizzes.length;

      if (targetCount === 0) {
        status = 'NOT_CONFIGURED';
        met = false;
        currentValue = '0/0 applicable quizzes';
        targetValue =
          req.minimumScore !== null
            ? `All passed & >= ${req.minimumScore}%`
            : 'All required quizzes passed';
      } else {
        const allPassed = publishedQuizzes.length >= targetCount && passedQuizzes >= targetCount;
        const minPctOk = req.minimumScore === null || quizAveragePercentage >= req.minimumScore;
        status = allPassed && minPctOk ? 'COMPLETED' : 'PENDING';
        met = status === 'COMPLETED';
        currentValue = `${passedQuizzes}/${targetCount} passed (avg ${quizAveragePercentage}%)`;
        targetValue =
          req.minimumScore !== null
            ? `All passed & >= ${req.minimumScore}%`
            : 'All required quizzes passed';
        if (status === 'PENDING') {
          missingReason = !allPassed
            ? `Only ${passedQuizzes} of ${targetCount} required quizzes passed`
            : `Quiz average ${quizAveragePercentage}% is below ${req.minimumScore}%`;
        }
      }
    } else if (req.requirementType === 'ASSIGNMENT_APPROVAL') {
      label = 'Assignments Approved';
      const configuredMinCount =
        typeof req.configuration?.minimumCount === 'number' ? req.configuration.minimumCount : null;
      const targetCount = configuredMinCount ?? publishedAssignments.length;

      if (targetCount === 0) {
        status = 'NOT_CONFIGURED';
        met = false;
        currentValue = '0/0 applicable assignments';
        targetValue = 'All required assignments approved';
      } else {
        const allApproved =
          publishedAssignments.length >= targetCount && approvedAssignments >= targetCount;
        status = allApproved ? 'COMPLETED' : 'PENDING';
        met = status === 'COMPLETED';
        currentValue = `${approvedAssignments}/${targetCount} approved`;
        targetValue = 'All required assignments approved';
        if (status === 'PENDING') {
          missingReason = `${Math.max(0, targetCount - approvedAssignments)} assignment(s) not yet approved`;
        }
      }
    } else if (req.requirementType === 'PROJECT_COMPLETION') {
      label = 'Projects Completed';
      const configuredMinCount =
        typeof req.configuration?.minimumCount === 'number' ? req.configuration.minimumCount : null;
      const targetCount = configuredMinCount ?? projectAssignments.length;

      if (targetCount === 0) {
        status = 'NOT_CONFIGURED';
        met = false;
        currentValue = '0/0 applicable projects';
        targetValue =
          req.minimumScore !== null
            ? `All completed & >= ${req.minimumScore}%`
            : 'All assigned projects completed';
      } else {
        const allCompleted =
          projectAssignments.length >= targetCount && completedProjects >= targetCount;
        const minProjectPct =
          projectMaxSum > 0 ? Math.round((projectScoreSum / projectMaxSum) * 100) : 0;
        const minScoreOk =
          req.minimumScore === null || (projectMaxSum > 0 && minProjectPct >= req.minimumScore);
        status = allCompleted && minScoreOk ? 'COMPLETED' : 'PENDING';
        met = status === 'COMPLETED';
        currentValue = `${completedProjects}/${targetCount} completed (${minProjectPct}%)`;
        targetValue =
          req.minimumScore !== null
            ? `All completed & >= ${req.minimumScore}%`
            : 'All assigned projects completed';
        if (status === 'PENDING') {
          missingReason = !allCompleted
            ? `${Math.max(0, targetCount - completedProjects)} project(s) not yet completed`
            : `Project score ${minProjectPct}% is below ${req.minimumScore}%`;
        }
      }
    } else if (req.requirementType === 'OVERALL_SCORE') {
      label = 'Overall Score';
      const targetPct = req.minimumScore ?? 50;
      if (maximumScore === 0) {
        status = 'NOT_CONFIGURED';
        met = false;
        currentValue = 'No scored items configured';
        targetValue = `>= ${targetPct}%`;
      } else {
        status = overallScorePercentage >= targetPct ? 'COMPLETED' : 'PENDING';
        met = status === 'COMPLETED';
        currentValue = `${overallScorePercentage}% (${totalScore}/${maximumScore})`;
        targetValue = `>= ${targetPct}%`;
        if (status === 'PENDING') {
          missingReason = `Overall score ${overallScorePercentage}% is below minimum ${targetPct}%`;
        }
      }
    }

    criteria.push({
      requirementType: req.requirementType,
      label,
      isRequired: req.isRequired,
      status,
      met,
      currentValue,
      targetValue,
      missingReason: req.isRequired ? missingReason : null,
    });

    if (req.isRequired && status === 'PENDING' && missingReason) {
      missingRequirements.push(missingReason);
    }
  }

  const applicableRequiredCriteria = criteria.filter(
    (c) => c.isRequired && c.status !== 'NOT_CONFIGURED',
  );
  const completedRequiredCount = applicableRequiredCriteria.filter(
    (c) => c.status === 'COMPLETED',
  ).length;
  const eligibilityPercentage =
    applicableRequiredCriteria.length > 0
      ? Math.round((completedRequiredCount / applicableRequiredCriteria.length) * 100)
      : 100;

  const isEligible = missingRequirements.length === 0;

  const breakdown: CompletionEvaluationBreakdownDTO = {
    criteria,
    missingRequirements,
    courseProgressPercentage,
    completedLessons: completedLessonsCount,
    totalLessons: publishedLessonIds.length,
    quizAveragePercentage,
    passedQuizzes,
    requiredQuizzesCount: publishedQuizzes.length,
    approvedAssignments,
    requiredAssignmentsCount: publishedAssignments.length,
    completedProjects,
    requiredProjectsCount: projectAssignments.length,
    overallScorePercentage,
    durationCompleted,
  };

  const existing = await prisma.internshipCompletion.findUnique({
    where: {
      studentId_trackAssignmentId: {
        studentId,
        trackAssignmentId: targetAssignment.id,
      },
    },
  });

  const nextStatus =
    existing?.status === 'APPROVED' ? 'APPROVED' : isEligible ? 'ELIGIBLE' : 'NOT_ELIGIBLE';

  const saved = await prisma.internshipCompletion.upsert({
    where: {
      studentId_trackAssignmentId: {
        studentId,
        trackAssignmentId: targetAssignment.id,
      },
    },
    create: {
      studentId,
      trackAssignmentId: targetAssignment.id,
      batchId,
      trackId,
      status: nextStatus,
      eligibilityPercentage,
      totalScore,
      maximumScore,
      completionDate: isEligible ? (effectiveEndDate ?? now) : null,
      evaluationSnapshot: breakdown as unknown as Prisma.InputJsonValue,
    },
    update: {
      batchId,
      trackId,
      status: nextStatus,
      eligibilityPercentage,
      totalScore,
      maximumScore,
      completionDate:
        existing?.status === 'APPROVED'
          ? existing.completionDate
          : isEligible
            ? (effectiveEndDate ?? now)
            : null,
      evaluationSnapshot: breakdown as unknown as Prisma.InputJsonValue,
    },
  });

  return {
    completion: saved,
    breakdown,
    isEligible,
  };
}
