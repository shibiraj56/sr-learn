import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

describe('SR Learn — Completion Checklist Statuses (COMPLETED, PENDING, NOT_CONFIGURED)', () => {
  const adminEmail = `cc-admin-${Date.now()}@srl.test`;
  const studentEmail = `cc-stu-${Date.now()}@srl.test`;
  const password = 'Password123!';

  let adminId = '';
  let studentId = '';
  let trackId = '';
  let courseId = '';
  let quizId = '';
  let assignmentId = '';
  let projectId = '';
  let milestoneId = '';
  let projectAssignmentId = '';
  let optionalReqId = '';

  const adminAgent = request.agent(app);
  const studentAgent = request.agent(app);

  beforeAll(async () => {
    const hash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: { fullName: 'CC Admin', email: adminEmail, passwordHash: hash, role: 'ADMIN' },
    });
    const student = await prisma.user.create({
      data: {
        fullName: 'CC Student',
        email: studentEmail,
        passwordHash: hash,
        role: 'STUDENT',
        studentProfile: {
          create: {
            internshipStatus: 'ACTIVE',
            internshipStartDate: new Date(Date.now() - 30 * 86400000),
            internshipEndDate: new Date(Date.now() + 10 * 86400000), // future end date
          },
        },
      },
    });
    adminId = admin.id;
    studentId = student.id;

    const track = await prisma.internshipTrack.create({
      data: { name: `CC Track ${Date.now()}`, description: 'Checklist test track' },
    });
    trackId = track.id;

    await prisma.studentTrackAssignment.create({
      data: { studentId, trackId, assignedBy: adminId, isCurrent: true },
    });

    const course = await prisma.course.create({
      data: {
        trackId,
        title: `CC Course ${Date.now()}`,
        description: 'Checklist test course',
        status: 'PUBLISHED',
      },
    });
    courseId = course.id;

    await adminAgent.post('/api/auth/login').send({ email: adminEmail, password });
    await studentAgent.post('/api/auth/login').send({ email: studentEmail, password });
  });

  afterAll(async () => {
    await prisma.internshipCompletion.deleteMany({ where: { studentId } });
    if (optionalReqId) {
      await prisma.completionRequirement.deleteMany({ where: { id: optionalReqId } });
    }
    if (projectId) await prisma.project.deleteMany({ where: { id: projectId } });
    if (assignmentId) await prisma.assignment.deleteMany({ where: { id: assignmentId } });
    if (quizId) await prisma.quiz.deleteMany({ where: { id: quizId } });
    if (courseId) await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.studentTrackAssignment.deleteMany({ where: { trackId } });
    if (trackId) await prisma.internshipTrack.deleteMany({ where: { id: trackId } });
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, studentId].filter(Boolean) } },
    });
  });

  it('marks 0/0 requirements as NOT_CONFIGURED, tracks PENDING vs COMPLETED accurately, and enforces eligibility & certificate gating', async () => {
    // Add optional OVERALL_SCORE requirement
    const optRes = await adminAgent.post('/api/completion-requirements').send({
      trackId,
      requirementType: 'OVERALL_SCORE',
      isRequired: false,
      minimumScore: 95,
    });
    expect(optRes.status).toBe(201);
    optionalReqId = optRes.body.requirement.id;

    // 1. With 0 quizzes, 0 assignments, 0 projects, 0 lessons, and future endDate:
    // - Quizzes, Assignments, Projects, Course, Overall Score -> NOT_CONFIGURED (never COMPLETED!)
    // - Internship Duration -> PENDING
    const res1 = await studentAgent.get('/api/learning/completion');
    expect(res1.status).toBe(200);
    const comp1 = res1.body.completion;
    const findCrit = (
      criteria: Array<{ requirementType: string; status: string; currentValue: string }>,
      type: string,
    ) => criteria.find((c) => c.requirementType === type);

    expect(findCrit(comp1.breakdown.criteria, 'QUIZ_SCORE')?.status).toBe('NOT_CONFIGURED');
    expect(findCrit(comp1.breakdown.criteria, 'QUIZ_SCORE')?.currentValue).toBe(
      '0/0 applicable quizzes',
    );
    expect(findCrit(comp1.breakdown.criteria, 'ASSIGNMENT_APPROVAL')?.status).toBe(
      'NOT_CONFIGURED',
    );
    expect(findCrit(comp1.breakdown.criteria, 'PROJECT_COMPLETION')?.status).toBe('NOT_CONFIGURED');
    expect(findCrit(comp1.breakdown.criteria, 'INTERNSHIP_DURATION')?.status).toBe('PENDING');
    expect(comp1.status).toBe('NOT_ELIGIBLE');

    // Certificate cannot be issued prematurely
    const preCertRes = await adminAgent
      .post(`/api/completions/${comp1.id}/certificates/issue`)
      .send({});
    expect(preCertRes.status).toBe(400);

    // 2. Add 1 published quiz, 1 published assignment, 1 assigned project -> all become PENDING
    const quiz = await prisma.quiz.create({
      data: {
        courseId,
        title: 'CC Quiz',
        description: 'Quiz',
        totalMarks: 10,
        passingMarks: 5,
        status: 'PUBLISHED',
      },
    });
    quizId = quiz.id;

    const task = await prisma.assignment.create({
      data: {
        courseId,
        title: 'CC Assignment',
        description: 'Task',
        submissionType: 'LINK',
        totalMarks: 20,
        passingMarks: 10,
        status: 'PUBLISHED',
      },
    });
    assignmentId = task.id;

    const proj = await prisma.project.create({
      data: {
        title: 'CC Project',
        slug: `cc-proj-${Date.now()}`,
        shortDescription: 'Project',
        description: 'Project description',
        trackId,
        courseId,
        totalMarks: 50,
        passingMarks: 25,
        status: 'PUBLISHED',
      },
    });
    projectId = proj.id;

    const ms = await prisma.projectMilestone.create({
      data: {
        projectId,
        title: 'MS1',
        description: 'Milestone 1',
        order: 1,
        totalMarks: 50,
        isRequired: true,
        status: 'PUBLISHED',
      },
    });
    milestoneId = ms.id;

    const pa = await prisma.projectAssignment.create({
      data: {
        projectId,
        studentId,
        assignedBy: adminId,
        status: 'IN_PROGRESS',
        isActive: true,
      },
    });
    projectAssignmentId = pa.id;

    const res2 = await studentAgent.get('/api/learning/completion');
    expect(res2.status).toBe(200);
    expect(findCrit(res2.body.completion.breakdown.criteria, 'QUIZ_SCORE')?.status).toBe('PENDING');
    expect(findCrit(res2.body.completion.breakdown.criteria, 'ASSIGNMENT_APPROVAL')?.status).toBe(
      'PENDING',
    );
    expect(findCrit(res2.body.completion.breakdown.criteria, 'PROJECT_COMPLETION')?.status).toBe(
      'PENDING',
    );

    // 3. Complete quiz, assignment, project, and reach end date -> all applicable become COMPLETED & ELIGIBLE
    await prisma.studentProfile.update({
      where: { userId: studentId },
      data: {
        internshipEndDate: new Date(Date.now() - 86400000),
        internshipStatus: 'COMPLETED',
      },
    });
    await prisma.quizAttempt.create({
      data: {
        quizId,
        studentId,
        attemptNumber: 1,
        status: 'SUBMITTED',
        expiresAt: new Date(Date.now() + 3600000),
        submittedAt: new Date(),
        totalMarks: 10,
        obtainedMarks: 8,
        percentage: 80,
        passed: true,
      },
    });
    const sub = await prisma.assignmentSubmission.create({
      data: {
        assignmentId,
        studentId,
        submissionNumber: 1,
        externalUrl: 'https://github.com/srlabs/cc',
        status: 'REVIEWED',
      },
    });
    await prisma.assignmentReview.create({
      data: {
        submissionId: sub.id,
        reviewerId: adminId,
        obtainedMarks: 16,
        feedback: 'Good',
        reviewStatus: 'APPROVED',
      },
    });
    const msSub = await prisma.milestoneSubmission.create({
      data: {
        milestoneId,
        projectAssignmentId,
        submittedById: studentId,
        submissionNumber: 1,
        description: 'Done',
        githubUrl: 'https://github.com/srlabs/cc-proj',
        status: 'APPROVED',
      },
    });
    await prisma.projectReview.create({
      data: {
        milestoneSubmissionId: msSub.id,
        reviewerId: adminId,
        obtainedMarks: 40,
        feedback: 'Approved',
        reviewStatus: 'APPROVED',
      },
    });
    await prisma.projectAssignment.update({
      where: { id: projectAssignmentId },
      data: { status: 'COMPLETED' },
    });

    const res3 = await studentAgent.get('/api/learning/completion');
    expect(res3.status).toBe(200);
    const comp3 = res3.body.completion;
    expect(findCrit(comp3.breakdown.criteria, 'INTERNSHIP_DURATION')?.status).toBe('COMPLETED');
    expect(findCrit(comp3.breakdown.criteria, 'QUIZ_SCORE')?.status).toBe('COMPLETED');
    expect(findCrit(comp3.breakdown.criteria, 'ASSIGNMENT_APPROVAL')?.status).toBe('COMPLETED');
    expect(findCrit(comp3.breakdown.criteria, 'PROJECT_COMPLETION')?.status).toBe('COMPLETED');
    // Optional OVERALL_SCORE (80% < 95%) is PENDING but does NOT block eligibility
    expect(findCrit(comp3.breakdown.criteria, 'OVERALL_SCORE')?.status).toBe('PENDING');
    expect(comp3.status).toBe('ELIGIBLE');
  });
});
