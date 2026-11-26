import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import {
  calculateProjectAssignmentProgress,
  serializeMilestoneSubmission,
  serializeProjectAssignment,
} from '../projects/projects.serializers.js';

export async function getProjectAnalyticsOverview() {
  const [projects, activeAssignments, pendingReviews] = await Promise.all([
    prisma.project.findMany({
      select: { id: true, status: true },
    }),
    prisma.projectAssignment.findMany({
      where: { isActive: true },
      include: {
        project: {
          select: {
            totalMarks: true,
            passingMarks: true,
            milestones: { select: { id: true, isRequired: true, status: true, totalMarks: true } },
          },
        },
        submissions: {
          include: {
            reviews: true,
          },
        },
      },
    }),
    prisma.milestoneSubmission.count({
      where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
    }),
  ]);

  const totalProjects = projects.length;
  const publishedProjects = projects.filter((p) => p.status === 'PUBLISHED').length;
  const completedAssignments = activeAssignments.filter((a) => a.status === 'COMPLETED');

  let marksTotal = 0;
  for (const a of completedAssignments) {
    const prog = calculateProjectAssignmentProgress(
      a.project.milestones,
      a.submissions,
      a.project.totalMarks,
      a.project.passingMarks,
    );
    marksTotal += prog.obtainedMarks;
  }

  const averageProjectMarks =
    completedAssignments.length > 0
      ? Math.round((marksTotal / completedAssignments.length) * 100) / 100
      : 0;

  const projectCompletionPercentage =
    activeAssignments.length > 0
      ? Math.round((completedAssignments.length / activeAssignments.length) * 100)
      : 0;

  return {
    totalProjects,
    publishedProjects,
    activeAssignments: activeAssignments.length,
    completedProjects: completedAssignments.length,
    pendingReviews,
    averageProjectMarks,
    projectCompletionPercentage,
  };
}

export async function listProjectLevelAnalytics() {
  const projects = await prisma.project.findMany({
    include: {
      track: { select: { name: true } },
      course: { select: { title: true } },
      milestones: { select: { id: true, isRequired: true, status: true, totalMarks: true } },
      assignments: {
        where: { isActive: true },
        include: {
          submissions: { include: { reviews: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return projects.map((p) => {
    const assignedStudents = p.assignments.length;
    const startedProjects = p.assignments.filter((a) => a.status !== 'NOT_STARTED').length;
    const completedProjects = p.assignments.filter((a) => a.status === 'COMPLETED').length;
    const needsRevisionCount = p.assignments.filter((a) => a.status === 'NEEDS_REVISION').length;

    let totalMilestonePct = 0;
    let totalScore = 0;
    let scoredCount = 0;

    for (const a of p.assignments) {
      const prog = calculateProjectAssignmentProgress(
        p.milestones,
        a.submissions,
        p.totalMarks,
        p.passingMarks,
      );
      totalMilestonePct += prog.progressPercentage;
      if (prog.obtainedMarks > 0 || a.status === 'COMPLETED') {
        totalScore += prog.obtainedMarks;
        scoredCount += 1;
      }
    }

    return {
      projectId: p.id,
      title: p.title,
      trackName: p.track?.name ?? null,
      courseTitle: p.course?.title ?? null,
      difficultyLevel: p.difficultyLevel,
      status: p.status,
      assignedStudents,
      startedProjects,
      completedProjects,
      needsRevisionCount,
      milestoneCompletionRate:
        assignedStudents > 0 ? Math.round(totalMilestonePct / assignedStudents) : 0,
      averageProjectScore: scoredCount > 0 ? Math.round((totalScore / scoredCount) * 100) / 100 : 0,
    };
  });
}

export async function getProjectDetailAnalytics(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      track: { select: { name: true } },
      course: { select: { title: true } },
      milestones: { select: { id: true, isRequired: true, status: true, totalMarks: true } },
      assignments: {
        where: { isActive: true },
        include: {
          project: {
            select: {
              title: true,
              totalMarks: true,
              passingMarks: true,
              milestones: {
                select: { id: true, isRequired: true, status: true, totalMarks: true },
              },
            },
          },
          student: { select: { id: true, fullName: true, email: true } },
          batch: { select: { id: true, name: true, code: true } },
          assignedByUser: { select: { id: true, fullName: true } },
          members: { include: { student: { select: { id: true, fullName: true, email: true } } } },
          submissions: {
            include: {
              milestone: { select: { id: true, title: true, totalMarks: true } },
              submittedBy: { select: { id: true, fullName: true, email: true } },
              reviews: { include: { reviewer: { select: { id: true, fullName: true } } } },
            },
            orderBy: { submittedAt: 'desc' },
          },
        },
      },
    },
  });

  if (!project) {
    throw new AppError(404, 'Project not found');
  }

  return {
    projectId: project.id,
    title: project.title,
    assignments: project.assignments.map(serializeProjectAssignment),
  };
}

export async function getStudentProjectAnalytics(studentId: string) {
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: { id: true },
  });
  if (!student) {
    throw new AppError(404, 'Student not found');
  }

  const assignments = await prisma.projectAssignment.findMany({
    where: {
      isActive: true,
      OR: [{ studentId }, { members: { some: { studentId } } }],
    },
    include: {
      project: {
        select: {
          id: true,
          title: true,
          totalMarks: true,
          passingMarks: true,
          milestones: { select: { id: true, isRequired: true, status: true, totalMarks: true } },
        },
      },
      submissions: {
        include: {
          milestone: { select: { id: true, title: true, totalMarks: true } },
          submittedBy: { select: { id: true, fullName: true, email: true } },
          reviews: {
            include: { reviewer: { select: { id: true, fullName: true } } },
            orderBy: { reviewedAt: 'desc' },
          },
        },
        orderBy: { submittedAt: 'desc' },
      },
    },
    orderBy: { assignedAt: 'desc' },
  });

  const projects = assignments.map((a) => ({
    assignmentId: a.id,
    projectId: a.project.id,
    projectTitle: a.project.title,
    status: a.status,
    dueDate: a.dueDate ? a.dueDate.toISOString() : null,
    assignedAt: a.assignedAt.toISOString(),
    progress: calculateProjectAssignmentProgress(
      a.project.milestones,
      a.submissions,
      a.project.totalMarks,
      a.project.passingMarks,
    ),
    submissions: a.submissions.map(serializeMilestoneSubmission),
  }));

  return {
    studentId,
    totalAssigned: projects.length,
    completedProjects: projects.filter((p) => p.status === 'COMPLETED').length,
    inProgressProjects: projects.filter(
      (p) => p.status !== 'COMPLETED' && p.status !== 'NOT_STARTED',
    ).length,
    projects,
  };
}
