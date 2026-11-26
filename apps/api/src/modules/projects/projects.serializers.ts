import type {
  AdminProjectDTO,
  MilestoneStatus,
  MilestoneSubmissionDTO,
  MilestoneSubmissionStatus,
  ProjectAssignmentDTO,
  ProjectAssignmentProgressDTO,
  ProjectAssignmentStatus,
  ProjectDifficulty,
  ProjectMemberDTO,
  ProjectMilestoneDTO,
  ProjectReviewDTO,
  ProjectReviewStatus,
  ProjectStatus,
  ProjectType,
} from '@sr-learn/shared';

interface RawMilestone {
  id: string;
  projectId: string;
  title: string;
  description: string;
  instructions: string;
  order: number;
  totalMarks: number;
  dueDate: Date | null;
  isRequired: boolean;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  _count?: { submissions: number };
}

interface RawReview {
  id: string;
  milestoneSubmissionId: string;
  reviewerId: string;
  obtainedMarks: number;
  feedback: string;
  reviewStatus: string;
  reviewedAt: Date;
  createdAt: Date;
  reviewer?: { id: string; fullName: string } | null;
}

interface RawSubmission {
  id: string;
  milestoneId: string;
  projectAssignmentId: string;
  submittedById: string;
  submissionNumber: number;
  description: string;
  githubUrl: string | null;
  deploymentUrl: string | null;
  documentUrl: string | null;
  status: string;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  milestone?: { id: string; title: string; totalMarks: number };
  submittedBy?: { id: string; fullName: string; email: string };
  reviews?: RawReview[];
}

export function serializeProjectMilestone(m: RawMilestone): ProjectMilestoneDTO {
  return {
    id: m.id,
    projectId: m.projectId,
    title: m.title,
    description: m.description,
    instructions: m.instructions,
    order: m.order,
    totalMarks: m.totalMarks,
    dueDate: m.dueDate ? m.dueDate.toISOString() : null,
    isRequired: m.isRequired,
    status: m.status as MilestoneStatus,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
    ...(m._count ? { submissionCount: m._count.submissions } : {}),
  };
}

export function serializeProjectReview(r: RawReview): ProjectReviewDTO {
  return {
    id: r.id,
    milestoneSubmissionId: r.milestoneSubmissionId,
    reviewerId: r.reviewerId,
    reviewerName: r.reviewer?.fullName ?? null,
    obtainedMarks: r.obtainedMarks,
    feedback: r.feedback,
    reviewStatus: r.reviewStatus as ProjectReviewStatus,
    reviewedAt: r.reviewedAt.toISOString(),
    createdAt: r.createdAt.toISOString(),
  };
}

export function serializeMilestoneSubmission(s: RawSubmission): MilestoneSubmissionDTO {
  const sortedReviews = [...(s.reviews ?? [])]
    .sort((a, b) => b.reviewedAt.getTime() - a.reviewedAt.getTime())
    .map(serializeProjectReview);

  return {
    id: s.id,
    milestoneId: s.milestoneId,
    milestoneTitle: s.milestone?.title ?? '',
    milestoneTotalMarks: s.milestone?.totalMarks ?? 0,
    projectAssignmentId: s.projectAssignmentId,
    submittedById: s.submittedById,
    submittedByName: s.submittedBy?.fullName ?? '',
    submittedByEmail: s.submittedBy?.email ?? '',
    submissionNumber: s.submissionNumber,
    description: s.description,
    githubUrl: s.githubUrl,
    deploymentUrl: s.deploymentUrl,
    documentUrl: s.documentUrl,
    status: s.status as MilestoneSubmissionStatus,
    submittedAt: s.submittedAt.toISOString(),
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    reviews: sortedReviews,
    latestReview: sortedReviews[0] ?? null,
  };
}

export function calculateProjectAssignmentProgress(
  milestones: Array<{ id: string; isRequired: boolean; status: string; totalMarks: number }>,
  submissions: RawSubmission[],
  totalProjectMarks: number,
  passingMarks: number,
): ProjectAssignmentProgressDTO {
  const publishedMilestones = milestones.filter((m) => m.status === 'PUBLISHED');
  const latestByMilestone = new Map<string, RawSubmission>();

  for (const sub of submissions) {
    const existing = latestByMilestone.get(sub.milestoneId);
    if (!existing || sub.submissionNumber > existing.submissionNumber) {
      latestByMilestone.set(sub.milestoneId, sub);
    }
  }

  let completedMilestones = 0;
  let requiredMilestones = 0;
  let approvedRequiredMilestones = 0;
  let obtainedMarks = 0;

  for (const m of publishedMilestones) {
    if (m.isRequired) {
      requiredMilestones += 1;
    }
    const latest = latestByMilestone.get(m.id);
    if (latest) {
      if (latest.status === 'APPROVED') {
        completedMilestones += 1;
        if (m.isRequired) {
          approvedRequiredMilestones += 1;
        }
      }
      if (latest.reviews && latest.reviews.length > 0) {
        const sorted = [...latest.reviews].sort(
          (a, b) => b.reviewedAt.getTime() - a.reviewedAt.getTime(),
        );
        if (sorted[0]) {
          obtainedMarks += sorted[0].obtainedMarks;
        }
      }
    }
  }

  const totalMilestones = publishedMilestones.length;
  const remainingMilestones = Math.max(0, totalMilestones - completedMilestones);
  const progressPercentage =
    totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;

  const allRequiredApproved =
    requiredMilestones > 0
      ? approvedRequiredMilestones === requiredMilestones
      : totalMilestones > 0 && completedMilestones === totalMilestones;

  return {
    completedMilestones,
    requiredMilestones,
    approvedRequiredMilestones,
    totalMilestones,
    remainingMilestones,
    progressPercentage,
    obtainedMarks: Math.round(obtainedMarks * 100) / 100,
    totalProjectMarks,
    passingMarks,
    passed: allRequiredApproved ? obtainedMarks >= passingMarks : null,
  };
}

export function serializeProjectAssignment(assignment: {
  id: string;
  projectId: string;
  studentId: string | null;
  batchId: string | null;
  assignedBy: string;
  assignedAt: Date;
  startedAt: Date | null;
  dueDate: Date | null;
  status: string;
  isActive: boolean;
  reassignedFromId: string | null;
  project: {
    title: string;
    totalMarks: number;
    passingMarks: number;
    milestones: Array<{ id: string; isRequired: boolean; status: string; totalMarks: number }>;
  };
  student: { id: string; fullName: string; email: string } | null;
  batch: { id: string; name: string; code: string } | null;
  assignedByUser: { id: string; fullName: string };
  members?: Array<{
    id: string;
    studentId: string;
    role: string;
    joinedAt: Date;
    student: { id: string; fullName: string; email: string };
  }>;
  submissions: RawSubmission[];
}): ProjectAssignmentDTO {
  const progress = calculateProjectAssignmentProgress(
    assignment.project.milestones,
    assignment.submissions,
    assignment.project.totalMarks,
    assignment.project.passingMarks,
  );

  const pendingReviewCount = assignment.submissions.filter(
    (s) => s.status === 'SUBMITTED' || s.status === 'UNDER_REVIEW',
  ).length;

  const members: ProjectMemberDTO[] = (assignment.members ?? []).map((m) => ({
    id: m.id,
    studentId: m.studentId,
    studentName: m.student.fullName,
    studentEmail: m.student.email,
    role: m.role,
    joinedAt: m.joinedAt.toISOString(),
  }));

  return {
    id: assignment.id,
    projectId: assignment.projectId,
    projectTitle: assignment.project.title,
    studentId: assignment.studentId,
    studentName: assignment.student?.fullName ?? null,
    studentEmail: assignment.student?.email ?? null,
    batchId: assignment.batchId,
    batchName: assignment.batch?.name ?? null,
    batchCode: assignment.batch?.code ?? null,
    assignedBy: assignment.assignedBy,
    assignedByName: assignment.assignedByUser.fullName,
    assignedAt: assignment.assignedAt.toISOString(),
    startedAt: assignment.startedAt ? assignment.startedAt.toISOString() : null,
    dueDate: assignment.dueDate ? assignment.dueDate.toISOString() : null,
    status: assignment.status as ProjectAssignmentStatus,
    isActive: assignment.isActive,
    reassignedFromId: assignment.reassignedFromId,
    members,
    progress,
    pendingReviewCount,
    submissionsCount: assignment.submissions.length,
    submissions: assignment.submissions.map(serializeMilestoneSubmission),
  };
}

export function serializeAdminProject(project: {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  objectives: string;
  requirements: string;
  technicalRequirements: string;
  technologyStack: string;
  difficultyLevel: string;
  projectType: string;
  trackId: string | null;
  courseId: string | null;
  totalMarks: number;
  passingMarks: number;
  estimatedDurationDays: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  track?: { id: string; name: string } | null;
  course?: { id: string; title: string } | null;
  milestones?: RawMilestone[];
  assignments?: Array<{ id: string; status: string; isActive: boolean }>;
}): AdminProjectDTO {
  const milestones = project.milestones ?? [];
  const activeAssignments = (project.assignments ?? []).filter((a) => a.isActive);
  const completedCount = activeAssignments.filter((a) => a.status === 'COMPLETED').length;
  const assignedCount = activeAssignments.length;
  const completionRate = assignedCount > 0 ? Math.round((completedCount / assignedCount) * 100) : 0;

  return {
    id: project.id,
    title: project.title,
    slug: project.slug,
    shortDescription: project.shortDescription,
    description: project.description,
    objectives: project.objectives,
    requirements: project.requirements,
    technicalRequirements: project.technicalRequirements,
    technologyStack: project.technologyStack,
    difficultyLevel: project.difficultyLevel as ProjectDifficulty,
    projectType: project.projectType as ProjectType,
    trackId: project.trackId,
    trackName: project.track?.name ?? null,
    courseId: project.courseId,
    courseTitle: project.course?.title ?? null,
    totalMarks: project.totalMarks,
    passingMarks: project.passingMarks,
    estimatedDurationDays: project.estimatedDurationDays,
    status: project.status as ProjectStatus,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
    milestoneCount: milestones.length,
    publishedMilestoneCount: milestones.filter((m) => m.status === 'PUBLISHED').length,
    assignedCount,
    completedCount,
    completionRate,
    ...(project.milestones
      ? {
          milestones: [...project.milestones]
            .sort((a, b) => a.order - b.order)
            .map(serializeProjectMilestone),
        }
      : {}),
  };
}
