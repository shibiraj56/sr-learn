import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/appError.js';
import type { Prisma } from '@prisma/client';
import {
  serializeAdminProject,
  serializeMilestoneSubmission,
  serializeProjectAssignment,
  serializeProjectMilestone,
  serializeProjectReview,
} from './projects.serializers.js';

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
  return base || 'project';
}

async function generateUniqueSlug(title: string): Promise<string> {
  const base = slugify(title);
  let candidate = base;
  let suffix = 1;
  while (await prisma.project.findUnique({ where: { slug: candidate }, select: { id: true } })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

async function validateTrackAndCourse(trackId?: string | null, courseId?: string | null) {
  let resolvedTrackId = trackId ?? null;
  if (trackId) {
    const track = await prisma.internshipTrack.findUnique({
      where: { id: trackId },
      select: { id: true },
    });
    if (!track) {
      throw new AppError(404, 'Internship track not found');
    }
  }
  if (courseId) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, trackId: true },
    });
    if (!course) {
      throw new AppError(404, 'Course not found');
    }
    if (resolvedTrackId && course.trackId !== resolvedTrackId) {
      throw new AppError(400, 'Selected course does not belong to the selected track');
    }
    if (!resolvedTrackId) {
      resolvedTrackId = course.trackId;
    }
  }
  return { trackId: resolvedTrackId, courseId: courseId ?? null };
}

export async function listAdminProjects(filters: {
  search?: string;
  trackId?: string;
  courseId?: string;
  difficultyLevel?: string;
  status?: string;
  batchId?: string;
}) {
  const where: Prisma.ProjectWhereInput = {};
  if (filters.trackId) where.trackId = filters.trackId;
  if (filters.courseId) where.courseId = filters.courseId;
  if (filters.difficultyLevel) {
    where.difficultyLevel = filters.difficultyLevel as Prisma.EnumProjectDifficultyFilter;
  }
  if (filters.status) {
    where.status = filters.status as Prisma.EnumProjectStatusFilter;
  }
  if (filters.batchId) {
    where.assignments = { some: { batchId: filters.batchId, isActive: true } };
  }
  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { shortDescription: { contains: filters.search, mode: 'insensitive' } },
      { technologyStack: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  const projects = await prisma.project.findMany({
    where,
    include: {
      track: { select: { id: true, name: true } },
      course: { select: { id: true, title: true } },
      milestones: {
        select: {
          id: true,
          projectId: true,
          title: true,
          description: true,
          instructions: true,
          order: true,
          totalMarks: true,
          dueDate: true,
          isRequired: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { order: 'asc' },
      },
      assignments: { select: { id: true, status: true, isActive: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return projects.map(serializeAdminProject);
}

export async function createProject(input: {
  title: string;
  shortDescription: string;
  description: string;
  objectives: string;
  requirements: string;
  technicalRequirements: string;
  technologyStack: string;
  difficultyLevel: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  projectType: 'INDIVIDUAL' | 'GROUP';
  trackId?: string | null;
  courseId?: string | null;
  totalMarks: number;
  passingMarks: number;
  estimatedDurationDays: number;
}) {
  const { trackId, courseId } = await validateTrackAndCourse(input.trackId, input.courseId);
  const slug = await generateUniqueSlug(input.title);

  const project = await prisma.project.create({
    data: {
      title: input.title,
      slug,
      shortDescription: input.shortDescription,
      description: input.description,
      objectives: input.objectives,
      requirements: input.requirements,
      technicalRequirements: input.technicalRequirements,
      technologyStack: input.technologyStack,
      difficultyLevel: input.difficultyLevel,
      projectType: input.projectType,
      trackId,
      courseId,
      totalMarks: input.totalMarks,
      passingMarks: input.passingMarks,
      estimatedDurationDays: input.estimatedDurationDays,
      status: 'DRAFT',
    },
    include: {
      track: { select: { id: true, name: true } },
      course: { select: { id: true, title: true } },
      milestones: {
        include: { _count: { select: { submissions: true } } },
        orderBy: { order: 'asc' },
      },
      assignments: { select: { id: true, status: true, isActive: true } },
    },
  });

  return serializeAdminProject(project);
}

export async function getAdminProjectById(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      track: { select: { id: true, name: true } },
      course: { select: { id: true, title: true } },
      milestones: {
        include: { _count: { select: { submissions: true } } },
        orderBy: { order: 'asc' },
      },
      assignments: { select: { id: true, status: true, isActive: true } },
    },
  });
  if (!project) {
    throw new AppError(404, 'Project not found');
  }
  return serializeAdminProject(project);
}

export async function updateProject(
  projectId: string,
  input: {
    title?: string;
    shortDescription?: string;
    description?: string;
    objectives?: string;
    requirements?: string;
    technicalRequirements?: string;
    technologyStack?: string;
    difficultyLevel?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
    projectType?: 'INDIVIDUAL' | 'GROUP';
    trackId?: string | null;
    courseId?: string | null;
    totalMarks?: number;
    passingMarks?: number;
    estimatedDurationDays?: number;
  },
) {
  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    include: { milestones: true },
  });
  if (!existing) {
    throw new AppError(404, 'Project not found');
  }

  const nextTotal = input.totalMarks ?? existing.totalMarks;
  const nextPassing = input.passingMarks ?? existing.passingMarks;
  if (nextPassing > nextTotal) {
    throw new AppError(400, 'Passing marks cannot exceed total marks');
  }

  if (existing.status === 'PUBLISHED' && input.totalMarks !== undefined) {
    const publishedSum = existing.milestones
      .filter((m) => m.status === 'PUBLISHED')
      .reduce((acc, m) => acc + m.totalMarks, 0);
    if (Math.abs(publishedSum - nextTotal) > 0.01) {
      throw new AppError(
        400,
        `Published milestone marks sum (${publishedSum}) must equal project total marks (${nextTotal})`,
      );
    }
  }

  const trackAndCourse =
    input.trackId !== undefined || input.courseId !== undefined
      ? await validateTrackAndCourse(
          input.trackId !== undefined ? input.trackId : existing.trackId,
          input.courseId !== undefined ? input.courseId : existing.courseId,
        )
      : {};

  const updated = await prisma.project.update({
    where: { id: projectId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.shortDescription !== undefined ? { shortDescription: input.shortDescription } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.objectives !== undefined ? { objectives: input.objectives } : {}),
      ...(input.requirements !== undefined ? { requirements: input.requirements } : {}),
      ...(input.technicalRequirements !== undefined
        ? { technicalRequirements: input.technicalRequirements }
        : {}),
      ...(input.technologyStack !== undefined ? { technologyStack: input.technologyStack } : {}),
      ...(input.difficultyLevel !== undefined ? { difficultyLevel: input.difficultyLevel } : {}),
      ...(input.projectType !== undefined ? { projectType: input.projectType } : {}),
      ...trackAndCourse,
      ...(input.totalMarks !== undefined ? { totalMarks: input.totalMarks } : {}),
      ...(input.passingMarks !== undefined ? { passingMarks: input.passingMarks } : {}),
      ...(input.estimatedDurationDays !== undefined
        ? { estimatedDurationDays: input.estimatedDurationDays }
        : {}),
    },
    include: {
      track: { select: { id: true, name: true } },
      course: { select: { id: true, title: true } },
      milestones: {
        include: { _count: { select: { submissions: true } } },
        orderBy: { order: 'asc' },
      },
      assignments: { select: { id: true, status: true, isActive: true } },
    },
  });

  return serializeAdminProject(updated);
}

export async function deleteProject(projectId: string) {
  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    include: { _count: { select: { assignments: true } } },
  });
  if (!existing) {
    throw new AppError(404, 'Project not found');
  }
  if (existing._count.assignments > 0) {
    throw new AppError(
      400,
      'Cannot delete a project with existing student assignments. Archive it instead.',
    );
  }
  await prisma.project.delete({ where: { id: projectId } });
}

export async function publishProject(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { milestones: { orderBy: { order: 'asc' } } },
  });
  if (!project) {
    throw new AppError(404, 'Project not found');
  }

  const publishedMilestones = project.milestones.filter((m) => m.status === 'PUBLISHED');
  if (publishedMilestones.length === 0) {
    throw new AppError(400, 'Project must have at least one published milestone before publishing');
  }

  const milestoneMarksSum = publishedMilestones.reduce((sum, m) => sum + m.totalMarks, 0);
  if (Math.abs(milestoneMarksSum - project.totalMarks) > 0.01) {
    throw new AppError(
      400,
      `Sum of published milestone marks (${milestoneMarksSum}) must equal project total marks (${project.totalMarks})`,
    );
  }

  const updated = await prisma.project.update({
    where: { id: projectId },
    data: { status: 'PUBLISHED' },
    include: {
      track: { select: { id: true, name: true } },
      course: { select: { id: true, title: true } },
      milestones: {
        include: { _count: { select: { submissions: true } } },
        orderBy: { order: 'asc' },
      },
      assignments: { select: { id: true, status: true, isActive: true } },
    },
  });

  return serializeAdminProject(updated);
}

export async function archiveProject(projectId: string) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    throw new AppError(404, 'Project not found');
  }

  const updated = await prisma.project.update({
    where: { id: projectId },
    data: { status: 'ARCHIVED' },
    include: {
      track: { select: { id: true, name: true } },
      course: { select: { id: true, title: true } },
      milestones: {
        include: { _count: { select: { submissions: true } } },
        orderBy: { order: 'asc' },
      },
      assignments: { select: { id: true, status: true, isActive: true } },
    },
  });

  return serializeAdminProject(updated);
}

export async function createProjectMilestone(
  projectId: string,
  input: {
    title: string;
    description: string;
    instructions: string;
    order?: number;
    totalMarks: number;
    dueDate?: string | null;
    isRequired: boolean;
    status: 'DRAFT' | 'PUBLISHED';
  },
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { milestones: { select: { order: true } } },
  });
  if (!project) {
    throw new AppError(404, 'Project not found');
  }

  const maxOrder = project.milestones.reduce((max, m) => Math.max(max, m.order), 0);
  const milestone = await prisma.projectMilestone.create({
    data: {
      projectId,
      title: input.title,
      description: input.description,
      instructions: input.instructions,
      order: input.order ?? maxOrder + 1,
      totalMarks: input.totalMarks,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      isRequired: input.isRequired,
      status: input.status,
    },
    include: { _count: { select: { submissions: true } } },
  });

  return serializeProjectMilestone(milestone);
}

export async function updateProjectMilestone(
  projectId: string,
  milestoneId: string,
  input: {
    title?: string;
    description?: string;
    instructions?: string;
    order?: number;
    totalMarks?: number;
    dueDate?: string | null;
    isRequired?: boolean;
    status?: 'DRAFT' | 'PUBLISHED';
  },
) {
  const milestone = await prisma.projectMilestone.findFirst({
    where: { id: milestoneId, projectId },
  });
  if (!milestone) {
    throw new AppError(404, 'Project milestone not found');
  }

  const updated = await prisma.projectMilestone.update({
    where: { id: milestoneId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.instructions !== undefined ? { instructions: input.instructions } : {}),
      ...(input.order !== undefined ? { order: input.order } : {}),
      ...(input.totalMarks !== undefined ? { totalMarks: input.totalMarks } : {}),
      ...(input.dueDate !== undefined
        ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
        : {}),
      ...(input.isRequired !== undefined ? { isRequired: input.isRequired } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
    include: { _count: { select: { submissions: true } } },
  });

  return serializeProjectMilestone(updated);
}

export async function deleteProjectMilestone(projectId: string, milestoneId: string) {
  const milestone = await prisma.projectMilestone.findFirst({
    where: { id: milestoneId, projectId },
    include: { _count: { select: { submissions: true } } },
  });
  if (!milestone) {
    throw new AppError(404, 'Project milestone not found');
  }
  if (milestone._count.submissions > 0) {
    throw new AppError(400, 'Cannot delete a milestone that already has student submissions');
  }
  await prisma.projectMilestone.delete({ where: { id: milestoneId } });
}

export async function reorderProjectMilestones(projectId: string, milestoneIds: string[]) {
  const milestones = await prisma.projectMilestone.findMany({
    where: { projectId },
    select: { id: true },
  });
  if (milestones.length === 0) {
    throw new AppError(404, 'No milestones found for project');
  }

  const existingIds = new Set(milestones.map((m) => m.id));
  for (const id of milestoneIds) {
    if (!existingIds.has(id)) {
      throw new AppError(400, 'Invalid milestone ID in reorder payload');
    }
  }

  await prisma.$transaction(
    milestoneIds.map((id, index) =>
      prisma.projectMilestone.update({
        where: { id },
        data: { order: index + 1 },
      }),
    ),
  );

  const updated = await prisma.projectMilestone.findMany({
    where: { projectId },
    include: { _count: { select: { submissions: true } } },
    orderBy: { order: 'asc' },
  });

  return updated.map(serializeProjectMilestone);
}

const assignmentInclude = {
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
  members: {
    include: { student: { select: { id: true, fullName: true, email: true } } },
  },
  submissions: {
    include: {
      milestone: { select: { id: true, title: true, totalMarks: true } },
      submittedBy: { select: { id: true, fullName: true, email: true } },
      reviews: { include: { reviewer: { select: { id: true, fullName: true } } } },
    },
    orderBy: { submittedAt: 'desc' as const },
  },
};

export async function assignProject(
  projectId: string,
  adminId: string,
  input: {
    studentIds?: string[];
    batchId?: string | null;
    dueDate?: string | null;
    allowDuplicate?: boolean;
    reassign?: boolean;
  },
) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    throw new AppError(404, 'Project not found');
  }
  if (project.status !== 'PUBLISHED') {
    throw new AppError(400, 'Only published projects can be assigned to students');
  }

  const targetStudentIdSet = new Set<string>(input.studentIds ?? []);

  if (input.batchId) {
    const batch = await prisma.internshipBatch.findUnique({
      where: { id: input.batchId },
      select: { id: true },
    });
    if (!batch) {
      throw new AppError(404, 'Internship batch not found');
    }
    const batchAssignments = await prisma.studentTrackAssignment.findMany({
      where: { batchId: input.batchId, isCurrent: true },
      select: { studentId: true },
    });
    for (const item of batchAssignments) {
      targetStudentIdSet.add(item.studentId);
    }
  }

  const targetStudentIds = [...targetStudentIdSet];
  if (targetStudentIds.length === 0) {
    throw new AppError(400, 'No active students found to assign this project');
  }

  const validStudents = await prisma.user.findMany({
    where: { id: { in: targetStudentIds }, role: 'STUDENT', isActive: true },
    select: { id: true },
  });
  if (validStudents.length !== targetStudentIds.length) {
    throw new AppError(400, 'One or more selected students are invalid or inactive');
  }

  const dueDate = input.dueDate
    ? new Date(input.dueDate)
    : new Date(Date.now() + project.estimatedDurationDays * 86400000);

  const createdAssignments = await prisma.$transaction(async (tx) => {
    if (project.projectType === 'GROUP' && targetStudentIds.length > 1 && !input.batchId) {
      const existingGroup = await tx.projectAssignment.findFirst({
        where: {
          projectId,
          isActive: true,
          members: { some: { studentId: { in: targetStudentIds } } },
        },
        select: { id: true },
      });

      if (existingGroup && !input.allowDuplicate && !input.reassign) {
        throw new AppError(
          409,
          'One or more students already have an active assignment for this project',
        );
      }

      if (existingGroup && input.reassign) {
        await tx.projectAssignment.update({
          where: { id: existingGroup.id },
          data: { isActive: false },
        });
      }

      const created = await tx.projectAssignment.create({
        data: {
          projectId,
          studentId: null,
          batchId: null,
          assignedBy: adminId,
          dueDate,
          status: 'NOT_STARTED',
          isActive: true,
          reassignedFromId: input.reassign && existingGroup ? existingGroup.id : null,
          members: {
            create: targetStudentIds.map((sid, idx) => ({
              studentId: sid,
              role: idx === 0 ? 'LEAD' : 'MEMBER',
            })),
          },
        },
        include: assignmentInclude,
      });
      return [created];
    }

    const results = [];
    for (const studentId of targetStudentIds) {
      const existingActive = await tx.projectAssignment.findFirst({
        where: { projectId, studentId, isActive: true },
        select: { id: true },
      });

      if (existingActive) {
        if (input.reassign) {
          await tx.projectAssignment.update({
            where: { id: existingActive.id },
            data: { isActive: false },
          });
        } else if (!input.allowDuplicate) {
          throw new AppError(409, 'Student already has an active assignment for this project');
        }
      }

      const created = await tx.projectAssignment.create({
        data: {
          projectId,
          studentId,
          batchId: input.batchId ?? null,
          assignedBy: adminId,
          dueDate,
          status: 'NOT_STARTED',
          isActive: true,
          reassignedFromId: input.reassign && existingActive ? existingActive.id : null,
        },
        include: assignmentInclude,
      });
      results.push(created);
    }
    return results;
  });

  return createdAssignments.map(serializeProjectAssignment);
}

export async function listProjectAssignments(
  projectId: string,
  filters?: { includeHistory?: boolean },
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true },
  });
  if (!project) {
    throw new AppError(404, 'Project not found');
  }

  const assignments = await prisma.projectAssignment.findMany({
    where: {
      projectId,
      ...(filters?.includeHistory ? {} : { isActive: true }),
    },
    include: assignmentInclude,
    orderBy: [{ isActive: 'desc' }, { assignedAt: 'desc' }],
  });

  return assignments.map(serializeProjectAssignment);
}

export async function getAdminSubmissionDetail(submissionId: string) {
  const submission = await prisma.milestoneSubmission.findUnique({
    where: { id: submissionId },
    include: {
      milestone: true,
      submittedBy: { select: { id: true, fullName: true, email: true } },
      reviews: {
        include: { reviewer: { select: { id: true, fullName: true } } },
        orderBy: { reviewedAt: 'desc' },
      },
      projectAssignment: {
        include: {
          project: { select: { id: true, title: true, totalMarks: true, passingMarks: true } },
          student: { select: { id: true, fullName: true, email: true } },
        },
      },
    },
  });

  if (!submission) {
    throw new AppError(404, 'Milestone submission not found');
  }

  const history = await prisma.milestoneSubmission.findMany({
    where: {
      milestoneId: submission.milestoneId,
      projectAssignmentId: submission.projectAssignmentId,
    },
    include: {
      milestone: { select: { id: true, title: true, totalMarks: true } },
      submittedBy: { select: { id: true, fullName: true, email: true } },
      reviews: {
        include: { reviewer: { select: { id: true, fullName: true } } },
        orderBy: { reviewedAt: 'desc' },
      },
    },
    orderBy: { submissionNumber: 'desc' },
  });

  return {
    submission: serializeMilestoneSubmission(submission),
    milestone: serializeProjectMilestone(submission.milestone),
    project: submission.projectAssignment.project,
    student: submission.projectAssignment.student ?? submission.submittedBy,
    history: history.map(serializeMilestoneSubmission),
  };
}

export async function reviewMilestoneSubmission(
  submissionId: string,
  reviewerId: string,
  input: {
    obtainedMarks: number;
    feedback: string;
    reviewStatus: 'APPROVED' | 'NEEDS_REVISION';
  },
) {
  const result = await prisma.$transaction(async (tx) => {
    const submission = await tx.milestoneSubmission.findUnique({
      where: { id: submissionId },
      include: {
        milestone: true,
        projectAssignment: {
          include: {
            project: {
              include: {
                milestones: { where: { status: 'PUBLISHED' }, orderBy: { order: 'asc' } },
              },
            },
          },
        },
      },
    });

    if (!submission) {
      throw new AppError(404, 'Milestone submission not found');
    }

    if (input.obtainedMarks < 0 || input.obtainedMarks > submission.milestone.totalMarks) {
      throw new AppError(
        400,
        `Obtained marks must be between 0 and ${submission.milestone.totalMarks}`,
      );
    }

    const review = await tx.projectReview.create({
      data: {
        milestoneSubmissionId: submissionId,
        reviewerId,
        obtainedMarks: input.obtainedMarks,
        feedback: input.feedback,
        reviewStatus: input.reviewStatus,
      },
      include: { reviewer: { select: { id: true, fullName: true } } },
    });

    await tx.milestoneSubmission.update({
      where: { id: submissionId },
      data: { status: input.reviewStatus },
    });

    const publishedMilestones = submission.projectAssignment.project.milestones;
    const allSubmissions = await tx.milestoneSubmission.findMany({
      where: { projectAssignmentId: submission.projectAssignmentId },
      orderBy: { submissionNumber: 'desc' },
    });

    const latestByMilestone = new Map<string, (typeof allSubmissions)[number]>();
    for (const s of allSubmissions) {
      if (!latestByMilestone.has(s.milestoneId)) {
        latestByMilestone.set(s.milestoneId, s);
      }
    }

    const requiredMilestones = publishedMilestones.filter((m) => m.isRequired);
    const targetForCompletion =
      requiredMilestones.length > 0 ? requiredMilestones : publishedMilestones;

    const allRequiredApproved =
      targetForCompletion.length > 0 &&
      targetForCompletion.every((m) => latestByMilestone.get(m.id)?.status === 'APPROVED');

    const anyNeedsRevision = publishedMilestones.some(
      (m) => latestByMilestone.get(m.id)?.status === 'NEEDS_REVISION',
    );
    const anyPendingReview = publishedMilestones.some((m) => {
      const status = latestByMilestone.get(m.id)?.status;
      return status === 'SUBMITTED' || status === 'UNDER_REVIEW';
    });

    let nextAssignmentStatus: 'COMPLETED' | 'NEEDS_REVISION' | 'SUBMITTED' | 'IN_PROGRESS' =
      'IN_PROGRESS';

    if (allRequiredApproved) {
      nextAssignmentStatus = 'COMPLETED';
    } else if (anyNeedsRevision) {
      nextAssignmentStatus = 'NEEDS_REVISION';
    } else if (anyPendingReview) {
      nextAssignmentStatus = 'SUBMITTED';
    }

    await tx.projectAssignment.update({
      where: { id: submission.projectAssignmentId },
      data: { status: nextAssignmentStatus },
    });

    return {
      review: serializeProjectReview(review),
      assignmentStatus: nextAssignmentStatus,
    };
  });

  return result;
}
