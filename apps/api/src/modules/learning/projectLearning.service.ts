import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import {
  calculateProjectAssignmentProgress,
  serializeAdminProject,
  serializeMilestoneSubmission,
  serializeProjectAssignment,
  serializeProjectMilestone,
} from '../projects/projects.serializers.js';

const studentAssignmentInclude = {
  project: {
    include: {
      track: { select: { id: true, name: true } },
      course: { select: { id: true, title: true } },
      milestones: { orderBy: { order: 'asc' as const } },
      assignments: { select: { id: true, status: true, isActive: true } },
    },
  },
  student: { select: { id: true, fullName: true, email: true } },
  batch: { select: { id: true, name: true, code: true } },
  assignedByUser: { select: { id: true, fullName: true } },
  members: {
    include: { student: { select: { id: true, fullName: true, email: true } } },
  },
  submissions: {
    include: {
      milestone: { select: { id: true, title: true, totalMarks: true } },
      submittedBy: { select: { id: true, fullName: true, email: true } },
      reviews: {
        include: { reviewer: { select: { id: true, fullName: true } } },
        orderBy: { reviewedAt: 'desc' as const },
      },
    },
    orderBy: { submissionNumber: 'desc' as const },
  },
};

export async function listStudentProjects(studentId: string) {
  const assignments = await prisma.projectAssignment.findMany({
    where: {
      isActive: true,
      project: { status: 'PUBLISHED' },
      OR: [{ studentId }, { members: { some: { studentId } } }],
    },
    include: studentAssignmentInclude,
    orderBy: { assignedAt: 'desc' },
  });

  return assignments.map((a) => {
    const progress = calculateProjectAssignmentProgress(
      a.project.milestones,
      a.submissions,
      a.project.totalMarks,
      a.project.passingMarks,
    );
    return {
      assignmentId: a.id,
      projectId: a.project.id,
      title: a.project.title,
      slug: a.project.slug,
      shortDescription: a.project.shortDescription,
      difficultyLevel: a.project.difficultyLevel,
      projectType: a.project.projectType,
      trackName: a.project.track?.name ?? null,
      courseTitle: a.project.course?.title ?? null,
      totalMarks: a.project.totalMarks,
      passingMarks: a.project.passingMarks,
      estimatedDurationDays: a.project.estimatedDurationDays,
      assignedAt: a.assignedAt.toISOString(),
      startedAt: a.startedAt ? a.startedAt.toISOString() : null,
      dueDate: a.dueDate ? a.dueDate.toISOString() : null,
      status: a.status,
      progress,
    };
  });
}

async function findStudentAssignment(studentId: string, idOrProjectId: string) {
  const assignment = await prisma.projectAssignment.findFirst({
    where: {
      isActive: true,
      project: { status: 'PUBLISHED' },
      AND: [
        { OR: [{ id: idOrProjectId }, { projectId: idOrProjectId }] },
        { OR: [{ studentId }, { members: { some: { studentId } } }] },
      ],
    },
    include: studentAssignmentInclude,
  });

  if (!assignment) {
    throw new AppError(404, 'Assigned project not found');
  }
  return assignment;
}

export async function getStudentProjectDetail(studentId: string, idOrProjectId: string) {
  let assignment = await findStudentAssignment(studentId, idOrProjectId);

  if (assignment.status === 'NOT_STARTED' && !assignment.startedAt) {
    assignment = await prisma.projectAssignment.update({
      where: { id: assignment.id },
      data: {
        status: 'IN_PROGRESS',
        startedAt: new Date(),
      },
      include: studentAssignmentInclude,
    });
  }

  const publishedMilestones = assignment.project.milestones.filter((m) => m.status === 'PUBLISHED');

  const milestoneWorkspaces = publishedMilestones.map((m) => {
    const subs = assignment.submissions
      .filter((s) => s.milestoneId === m.id)
      .sort((a, b) => b.submissionNumber - a.submissionNumber)
      .map(serializeMilestoneSubmission);
    const latestSubmission = subs[0] ?? null;
    const isApproved = latestSubmission?.status === 'APPROVED';
    const canSubmit = !latestSubmission || latestSubmission.status === 'NEEDS_REVISION';

    return {
      milestone: serializeProjectMilestone(m),
      submissions: subs,
      latestSubmission,
      isApproved,
      canSubmit,
    };
  });

  return {
    assignment: serializeProjectAssignment(assignment),
    project: serializeAdminProject(assignment.project),
    milestones: milestoneWorkspaces,
  };
}

export async function submitProjectMilestone(
  studentId: string,
  milestoneId: string,
  input: {
    projectAssignmentId: string;
    description: string;
    githubUrl: string | null;
    deploymentUrl: string | null;
    documentUrl: string | null;
  },
) {
  return prisma.$transaction(async (tx) => {
    const assignment = await tx.projectAssignment.findFirst({
      where: {
        id: input.projectAssignmentId,
        isActive: true,
        OR: [{ studentId }, { members: { some: { studentId } } }],
      },
      include: {
        project: { select: { id: true, status: true } },
      },
    });

    if (!assignment) {
      throw new AppError(403, 'You are not assigned to this project');
    }
    if (assignment.project.status !== 'PUBLISHED') {
      throw new AppError(400, 'This project is not currently accepting submissions');
    }

    const milestone = await tx.projectMilestone.findFirst({
      where: {
        id: milestoneId,
        projectId: assignment.projectId,
      },
    });
    if (!milestone) {
      throw new AppError(404, 'Project milestone not found');
    }
    if (milestone.status !== 'PUBLISHED') {
      throw new AppError(400, 'Unpublished milestones cannot be submitted');
    }

    const latestSubmission = await tx.milestoneSubmission.findFirst({
      where: {
        milestoneId,
        projectAssignmentId: assignment.id,
      },
      orderBy: { submissionNumber: 'desc' },
    });

    if (latestSubmission) {
      if (latestSubmission.status === 'APPROVED') {
        throw new AppError(400, 'This milestone has already been approved');
      }
      if (latestSubmission.status === 'SUBMITTED' || latestSubmission.status === 'UNDER_REVIEW') {
        throw new AppError(400, 'A submission is already pending review for this milestone');
      }
    }

    const nextNumber = (latestSubmission?.submissionNumber ?? 0) + 1;

    const created = await tx.milestoneSubmission.create({
      data: {
        milestoneId,
        projectAssignmentId: assignment.id,
        submittedById: studentId,
        submissionNumber: nextNumber,
        description: input.description,
        githubUrl: input.githubUrl,
        deploymentUrl: input.deploymentUrl,
        documentUrl: input.documentUrl,
        status: 'SUBMITTED',
        submittedAt: new Date(),
      },
      include: {
        milestone: { select: { id: true, title: true, totalMarks: true } },
        submittedBy: { select: { id: true, fullName: true, email: true } },
        reviews: { include: { reviewer: { select: { id: true, fullName: true } } } },
      },
    });

    await tx.projectAssignment.update({
      where: { id: assignment.id },
      data: {
        startedAt: assignment.startedAt ?? new Date(),
        status: assignment.status === 'COMPLETED' ? 'COMPLETED' : 'SUBMITTED',
      },
    });

    return serializeMilestoneSubmission(created);
  });
}

export async function listStudentAssignmentSubmissions(studentId: string, assignmentId: string) {
  const assignment = await prisma.projectAssignment.findFirst({
    where: {
      id: assignmentId,
      OR: [{ studentId }, { members: { some: { studentId } } }],
    },
    select: { id: true },
  });

  if (!assignment) {
    throw new AppError(403, 'You do not have access to this project assignment');
  }

  const submissions = await prisma.milestoneSubmission.findMany({
    where: { projectAssignmentId: assignmentId },
    include: {
      milestone: { select: { id: true, title: true, totalMarks: true } },
      submittedBy: { select: { id: true, fullName: true, email: true } },
      reviews: {
        include: { reviewer: { select: { id: true, fullName: true } } },
        orderBy: { reviewedAt: 'desc' },
      },
    },
    orderBy: [{ submittedAt: 'desc' }],
  });

  return submissions.map(serializeMilestoneSubmission);
}
