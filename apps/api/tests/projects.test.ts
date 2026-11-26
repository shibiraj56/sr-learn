import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

describe('SR Learn Milestone 7 — Project Management, Milestones, Submissions, Reviews & Analytics', () => {
  const adminEmail = `m7-admin-${Date.now()}@srl.test`;
  const student1Email = `m7-stu1-${Date.now()}@srl.test`;
  const student2Email = `m7-stu2-${Date.now()}@srl.test`;
  const student3Email = `m7-stu3-${Date.now()}@srl.test`;
  const password = 'Password123!';

  let adminId = '';
  let student1Id = '';
  let student2Id = '';
  let student3Id = '';
  let trackId = '';
  let batchId = '';
  let courseId = '';
  let projectId = '';
  let milestone1Id = '';
  let milestone2Id = '';
  let draftMilestoneId = '';
  let assignment1Id = '';

  const adminAgent = request.agent(app);
  const student1Agent = request.agent(app);
  const student2Agent = request.agent(app);
  const student3Agent = request.agent(app);

  beforeAll(async () => {
    const hash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: { fullName: 'M7 Admin', email: adminEmail, passwordHash: hash, role: 'ADMIN' },
    });
    const s1 = await prisma.user.create({
      data: {
        fullName: 'M7 Student One',
        email: student1Email,
        passwordHash: hash,
        role: 'STUDENT',
        studentProfile: { create: { internshipStatus: 'ACTIVE' } },
      },
    });
    const s2 = await prisma.user.create({
      data: {
        fullName: 'M7 Student Two',
        email: student2Email,
        passwordHash: hash,
        role: 'STUDENT',
        studentProfile: { create: { internshipStatus: 'ACTIVE' } },
      },
    });
    const s3 = await prisma.user.create({
      data: {
        fullName: 'M7 Student Three',
        email: student3Email,
        passwordHash: hash,
        role: 'STUDENT',
        studentProfile: { create: { internshipStatus: 'ACTIVE' } },
      },
    });
    adminId = admin.id;
    student1Id = s1.id;
    student2Id = s2.id;
    student3Id = s3.id;

    const track = await prisma.internshipTrack.create({
      data: {
        name: `M7 Track ${Date.now()}`,
        description: 'Project engineering track',
        recommendedDurationWeeks: 8,
      },
    });
    trackId = track.id;

    const batch = await prisma.internshipBatch.create({
      data: {
        code: `M7B-${Date.now()}`,
        name: 'M7 Batch Alpha',
        trackId,
        startDate: new Date(),
        endDate: new Date(Date.now() + 60 * 86400000),
        status: 'ACTIVE',
      },
    });
    batchId = batch.id;

    await prisma.studentTrackAssignment.createMany({
      data: [
        { studentId: student1Id, trackId, batchId, assignedBy: adminId, isCurrent: true },
        { studentId: student2Id, trackId, batchId, assignedBy: adminId, isCurrent: true },
      ],
    });

    const course = await prisma.course.create({
      data: {
        trackId,
        title: `M7 Course ${Date.now()}`,
        description: 'Full stack capstone course',
        status: 'PUBLISHED',
      },
    });
    courseId = course.id;

    await adminAgent.post('/api/auth/login').send({ email: adminEmail, password });
    await student1Agent.post('/api/auth/login').send({ email: student1Email, password });
    await student2Agent.post('/api/auth/login').send({ email: student2Email, password });
    await student3Agent.post('/api/auth/login').send({ email: student3Email, password });
  });

  afterAll(async () => {
    if (projectId) {
      await prisma.project.deleteMany({ where: { id: projectId } });
    }
    if (courseId) {
      await prisma.course.deleteMany({ where: { id: courseId } });
    }
    await prisma.studentTrackAssignment.deleteMany({ where: { trackId } });
    if (batchId) {
      await prisma.internshipBatch.deleteMany({ where: { id: batchId } });
    }
    if (trackId) {
      await prisma.internshipTrack.deleteMany({ where: { id: trackId } });
    }
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, student1Id, student2Id, student3Id].filter(Boolean) } },
    });
  });

  it('supports full project lifecycle: creation, milestones, publishing, assignment, submission, review, completion, and analytics', async () => {
    // 1. Reject invalid project (passingMarks > totalMarks)
    const invalidProjRes = await adminAgent.post('/api/projects').send({
      title: 'Invalid Project',
      shortDescription: 'Passing marks exceed total marks',
      description: 'Detailed description with at least twenty characters.',
      totalMarks: 50,
      passingMarks: 60,
    });
    expect(invalidProjRes.status).toBe(400);

    // 2. Create project
    const createRes = await adminAgent.post('/api/projects').send({
      title: 'E-Commerce Order Platform',
      shortDescription: 'Build a full-stack order management web application.',
      description:
        'Design and build an end-to-end e-commerce order platform with authentication, catalog, and checkout.',
      objectives: 'Practice REST APIs, database modeling, and responsive UI.',
      requirements: 'User auth, product catalog, cart, order placement.',
      technicalRequirements: 'TypeScript, PostgreSQL, React, Zod.',
      technologyStack: 'React, Node.js, PostgreSQL, Prisma',
      difficultyLevel: 'INTERMEDIATE',
      projectType: 'INDIVIDUAL',
      trackId,
      courseId,
      totalMarks: 100,
      passingMarks: 50,
      estimatedDurationDays: 21,
    });
    expect(createRes.status).toBe(201);
    projectId = createRes.body.project.id;
    expect(createRes.body.project.status).toBe('DRAFT');

    // 3. Edit project
    const editRes = await adminAgent.patch(`/api/projects/${projectId}`).send({
      estimatedDurationDays: 28,
    });
    expect(editRes.status).toBe(200);
    expect(editRes.body.project.estimatedDurationDays).toBe(28);

    // 4. Cannot publish without milestones
    const emptyPubRes = await adminAgent.post(`/api/projects/${projectId}/publish`);
    expect(emptyPubRes.status).toBe(400);

    // 5. Add milestones (40 + 60 = 100, plus 1 draft milestone)
    const m1Res = await adminAgent.post(`/api/projects/${projectId}/milestones`).send({
      title: 'Milestone 1: Backend API & Schema',
      description: 'Build database schema and REST endpoints.',
      instructions: 'Push Express + Prisma code to GitHub.',
      totalMarks: 40,
      isRequired: true,
      status: 'PUBLISHED',
    });
    expect(m1Res.status).toBe(201);
    milestone1Id = m1Res.body.milestone.id;

    const m2Res = await adminAgent.post(`/api/projects/${projectId}/milestones`).send({
      title: 'Milestone 2: Frontend & Deployment',
      description: 'Connect React UI and deploy live.',
      instructions: 'Provide GitHub repo and live URL.',
      totalMarks: 60,
      isRequired: true,
      status: 'PUBLISHED',
    });
    expect(m2Res.status).toBe(201);
    milestone2Id = m2Res.body.milestone.id;

    const mDraftRes = await adminAgent.post(`/api/projects/${projectId}/milestones`).send({
      title: 'Optional Bonus Draft',
      description: 'Not published yet.',
      totalMarks: 10,
      isRequired: false,
      status: 'DRAFT',
    });
    expect(mDraftRes.status).toBe(201);
    draftMilestoneId = mDraftRes.body.milestone.id;

    // 6. Reorder milestones
    const reorderRes = await adminAgent
      .patch(`/api/projects/${projectId}/milestones/reorder`)
      .send({ milestoneIds: [milestone2Id, milestone1Id, draftMilestoneId] });
    expect(reorderRes.status).toBe(200);
    expect(reorderRes.body.milestones[0].id).toBe(milestone2Id);
    expect(reorderRes.body.milestones[0].order).toBe(1);

    // 7. Publish project (published sum = 40 + 60 = 100)
    const pubRes = await adminAgent.post(`/api/projects/${projectId}/publish`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.project.status).toBe('PUBLISHED');

    // 8. Assign project to student1
    const assignRes = await adminAgent.post(`/api/projects/${projectId}/assign`).send({
      studentIds: [student1Id],
    });
    expect(assignRes.status).toBe(201);
    expect(assignRes.body.assignments).toHaveLength(1);
    assignment1Id = assignRes.body.assignments[0].id;

    // 9. Prevent duplicate active assignment
    const dupAssignRes = await adminAgent.post(`/api/projects/${projectId}/assign`).send({
      studentIds: [student1Id],
    });
    expect(dupAssignRes.status).toBe(409);

    // 10. Assign to batch (student2 is in batch, student1 already active -> fails without allowDuplicate/reassign)
    const batchDupRes = await adminAgent.post(`/api/projects/${projectId}/assign`).send({
      batchId,
    });
    expect(batchDupRes.status).toBe(409);

    // Reassigning student1 preserves history
    const reassignRes = await adminAgent.post(`/api/projects/${projectId}/assign`).send({
      studentIds: [student1Id],
      reassign: true,
    });
    expect(reassignRes.status).toBe(201);
    const newAssignment1Id = reassignRes.body.assignments[0].id;
    expect(newAssignment1Id).not.toBe(assignment1Id);
    expect(reassignRes.body.assignments[0].reassignedFromId).toBe(assignment1Id);
    assignment1Id = newAssignment1Id;

    const historyAssignRes = await adminAgent.get(
      `/api/projects/${projectId}/assignments?includeHistory=true`,
    );
    expect(historyAssignRes.status).toBe(200);
    expect(historyAssignRes.body.assignments.length).toBe(2);

    // Assign student2 individually
    const assign2Res = await adminAgent.post(`/api/projects/${projectId}/assign`).send({
      studentIds: [student2Id],
    });
    expect(assign2Res.status).toBe(201);

    // 11. Student access control
    const s1List = await student1Agent.get('/api/learning/projects');
    expect(s1List.status).toBe(200);
    expect(s1List.body.projects).toHaveLength(1);

    const s3List = await student3Agent.get('/api/learning/projects');
    expect(s3List.status).toBe(200);
    expect(s3List.body.projects).toHaveLength(0);

    const s3Detail = await student3Agent.get(`/api/learning/projects/${projectId}`);
    expect(s3Detail.status).toBe(404);

    // 12. Student1 opens project -> status becomes IN_PROGRESS
    const s1Detail = await student1Agent.get(`/api/learning/projects/${projectId}`);
    expect(s1Detail.status).toBe(200);
    expect(s1Detail.body.assignment.status).toBe('IN_PROGRESS');
    expect(s1Detail.body.milestones).toHaveLength(2); // draft milestone hidden

    // 13. Unpublished milestone cannot be submitted
    const draftSubRes = await student1Agent
      .post(`/api/learning/projects/milestones/${draftMilestoneId}/submissions`)
      .send({
        projectAssignmentId: assignment1Id,
        description: 'Attempting to submit a draft milestone.',
        githubUrl: 'https://github.com/srlabs/demo-repo',
      });
    expect(draftSubRes.status).toBe(400);

    // 14. Invalid GitHub / deployment URL rejected
    const badUrlRes = await student1Agent
      .post(`/api/learning/projects/milestones/${milestone1Id}/submissions`)
      .send({
        projectAssignmentId: assignment1Id,
        description: 'Submitted with invalid URL.',
        githubUrl: 'https://example.com/not-github',
      });
    expect(badUrlRes.status).toBe(400);

    // 15. Student1 submits Milestone 1
    const sub1Res = await student1Agent
      .post(`/api/learning/projects/milestones/${milestone1Id}/submissions`)
      .send({
        projectAssignmentId: assignment1Id,
        description: 'Implemented Express API, Prisma migrations, and auth.',
        githubUrl: 'https://github.com/srlabs/ecommerce-api',
        deploymentUrl: 'https://api-demo.srlabs.dev',
      });
    expect(sub1Res.status).toBe(201);
    expect(sub1Res.body.submission.submissionNumber).toBe(1);
    const sub1Id = sub1Res.body.submission.id;

    // Duplicate pending submission prevented
    const dupSubRes = await student1Agent
      .post(`/api/learning/projects/milestones/${milestone1Id}/submissions`)
      .send({
        projectAssignmentId: assignment1Id,
        description: 'Trying to submit twice while pending review.',
        githubUrl: 'https://github.com/srlabs/ecommerce-api',
      });
    expect(dupSubRes.status).toBe(400);

    // Student2 cannot access student1's assignment submissions (IDOR check)
    const s2Idor = await student2Agent.get(
      `/api/learning/projects/assignments/${assignment1Id}/submissions`,
    );
    expect(s2Idor.status).toBe(403);

    // 16. Admin cannot award marks > milestone totalMarks
    const badMarksRes = await adminAgent.post(`/api/projects/submissions/${sub1Id}/review`).send({
      obtainedMarks: 45,
      feedback: 'Marks exceed max.',
      reviewStatus: 'APPROVED',
    });
    expect(badMarksRes.status).toBe(400);

    // 17. Admin requests revision on Milestone 1
    const rev1Res = await adminAgent.post(`/api/projects/submissions/${sub1Id}/review`).send({
      obtainedMarks: 25,
      feedback: 'Add pagination to orders endpoint.',
      reviewStatus: 'NEEDS_REVISION',
    });
    expect(rev1Res.status).toBe(201);
    expect(rev1Res.body.assignmentStatus).toBe('NEEDS_REVISION');

    // 18. Student1 resubmits Milestone 1 (submissionNumber = 2, history preserved)
    const sub2Res = await student1Agent
      .post(`/api/learning/projects/milestones/${milestone1Id}/submissions`)
      .send({
        projectAssignmentId: assignment1Id,
        description: 'Added pagination and unit tests for orders endpoint.',
        githubUrl: 'https://github.com/srlabs/ecommerce-api',
        deploymentUrl: 'https://api-demo.srlabs.dev',
      });
    expect(sub2Res.status).toBe(201);
    expect(sub2Res.body.submission.submissionNumber).toBe(2);
    const sub2Id = sub2Res.body.submission.id;

    // 19. Admin approves Milestone 1 resubmission (project still NOT completed because M2 is pending)
    const approve1Res = await adminAgent.post(`/api/projects/submissions/${sub2Id}/review`).send({
      obtainedMarks: 38,
      feedback: 'Great pagination and tests!',
      reviewStatus: 'APPROVED',
    });
    expect(approve1Res.status).toBe(201);
    expect(approve1Res.body.assignmentStatus).toBe('IN_PROGRESS');

    // 20. Student1 submits Milestone 2 & Admin approves -> Project COMPLETED
    const m2SubRes = await student1Agent
      .post(`/api/learning/projects/milestones/${milestone2Id}/submissions`)
      .send({
        projectAssignmentId: assignment1Id,
        description: 'Built React frontend and deployed on cloud.',
        githubUrl: 'https://github.com/srlabs/ecommerce-web',
        deploymentUrl: 'https://shop-demo.srlabs.dev',
      });
    expect(m2SubRes.status).toBe(201);

    const approve2Res = await adminAgent
      .post(`/api/projects/submissions/${m2SubRes.body.submission.id}/review`)
      .send({
        obtainedMarks: 55,
        feedback: 'Clean responsive UI and working live deployment.',
        reviewStatus: 'APPROVED',
      });
    expect(approve2Res.status).toBe(201);
    expect(approve2Res.body.assignmentStatus).toBe('COMPLETED');

    // Verify student progress calculation (38 + 55 = 93 / 100, 100%, passed = true)
    const finalDetail = await student1Agent.get(`/api/learning/projects/${projectId}`);
    expect(finalDetail.status).toBe(200);
    expect(finalDetail.body.assignment.status).toBe('COMPLETED');
    expect(finalDetail.body.assignment.progress.progressPercentage).toBe(100);
    expect(finalDetail.body.assignment.progress.obtainedMarks).toBe(93);
    expect(finalDetail.body.assignment.progress.passed).toBe(true);

    // 21. Analytics (admin-only)
    const studentAnalyticsForbidden = await student1Agent.get('/api/analytics/projects/overview');
    expect(studentAnalyticsForbidden.status).toBe(403);

    const overviewRes = await adminAgent.get('/api/analytics/projects/overview');
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.overview.totalProjects).toBeGreaterThanOrEqual(1);
    expect(overviewRes.body.overview.completedProjects).toBeGreaterThanOrEqual(1);

    const studentAnalyticsRes = await adminAgent.get(
      `/api/analytics/projects/students/${student1Id}`,
    );
    expect(studentAnalyticsRes.status).toBe(200);
    expect(studentAnalyticsRes.body.completedProjects).toBe(1);
    expect(studentAnalyticsRes.body.projects[0].progress.obtainedMarks).toBe(93);
  });
});
