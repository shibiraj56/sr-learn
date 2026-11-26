import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

describe('SR Learn Milestone 8 — Internship Completion, Eligibility, Certificates & Public Verification', () => {
  const adminEmail = `m8-admin-${Date.now()}@srl.test`;
  const student1Email = `m8-stu1-${Date.now()}@srl.test`;
  const student2Email = `m8-stu2-${Date.now()}@srl.test`;
  const password = 'Password123!';

  let adminId = '';
  let student1Id = '';
  let student2Id = '';
  let trackId = '';
  let batchId = '';
  let courseId = '';
  let moduleId = '';
  let lessonId = '';
  let quizId = '';
  let assignmentId = '';
  let projectId = '';
  let milestoneId = '';
  let projectAssignmentId = '';
  let completionId = '';
  let optionalReqId = '';

  const adminAgent = request.agent(app);
  const student1Agent = request.agent(app);
  const student2Agent = request.agent(app);

  beforeAll(async () => {
    const hash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: { fullName: 'M8 Admin', email: adminEmail, passwordHash: hash, role: 'ADMIN' },
    });
    const s1 = await prisma.user.create({
      data: {
        fullName: 'Priya Sharma',
        email: student1Email,
        passwordHash: hash,
        role: 'STUDENT',
        studentProfile: {
          create: {
            internshipStatus: 'ACTIVE',
            internshipStartDate: new Date(Date.now() - 60 * 86400000),
            internshipEndDate: new Date(Date.now() + 7 * 86400000), // not yet ended initially
          },
        },
      },
    });
    const s2 = await prisma.user.create({
      data: {
        fullName: 'Other Student',
        email: student2Email,
        passwordHash: hash,
        role: 'STUDENT',
        studentProfile: { create: { internshipStatus: 'ACTIVE' } },
      },
    });

    adminId = admin.id;
    student1Id = s1.id;
    student2Id = s2.id;

    const track = await prisma.internshipTrack.create({
      data: {
        name: `M8 Track ${Date.now()}`,
        description: 'Completion evaluation track',
        recommendedDurationWeeks: 8,
      },
    });
    trackId = track.id;

    const batch = await prisma.internshipBatch.create({
      data: {
        code: `M8B-${Date.now()}`,
        name: 'M8 Summer Batch',
        trackId,
        startDate: new Date(Date.now() - 60 * 86400000),
        endDate: new Date(Date.now() - 1 * 86400000),
        status: 'ACTIVE',
      },
    });
    batchId = batch.id;

    await prisma.studentTrackAssignment.create({
      data: { studentId: student1Id, trackId, batchId, assignedBy: adminId, isCurrent: true },
    });

    const course = await prisma.course.create({
      data: {
        trackId,
        title: `M8 Course ${Date.now()}`,
        description: 'Core engineering curriculum',
        status: 'PUBLISHED',
      },
    });
    courseId = course.id;

    const mod = await prisma.courseModule.create({
      data: {
        courseId,
        title: 'Module 1',
        description: 'Foundations',
        order: 1,
        isPublished: true,
      },
    });
    moduleId = mod.id;

    const lesson = await prisma.lesson.create({
      data: {
        moduleId,
        title: 'Lesson 1',
        description: 'Intro lesson',
        content: 'Content',
        order: 1,
        isPublished: true,
      },
    });
    lessonId = lesson.id;

    const quiz = await prisma.quiz.create({
      data: {
        courseId,
        title: 'Final Quiz',
        description: 'Assessment',
        totalMarks: 20,
        passingMarks: 10,
        status: 'PUBLISHED',
      },
    });
    quizId = quiz.id;

    const task = await prisma.assignment.create({
      data: {
        courseId,
        title: 'Capstone Task',
        description: 'Practical task',
        submissionType: 'LINK',
        totalMarks: 50,
        passingMarks: 25,
        status: 'PUBLISHED',
      },
    });
    assignmentId = task.id;

    const proj = await prisma.project.create({
      data: {
        title: 'M8 Capstone Project',
        slug: `m8-project-${Date.now()}`,
        shortDescription: 'Capstone project',
        description: 'Detailed capstone project description',
        trackId,
        courseId,
        totalMarks: 100,
        passingMarks: 50,
        status: 'PUBLISHED',
      },
    });
    projectId = proj.id;

    const ms = await prisma.projectMilestone.create({
      data: {
        projectId,
        title: 'Final Milestone',
        description: 'Deliverable',
        order: 1,
        totalMarks: 100,
        isRequired: true,
        status: 'PUBLISHED',
      },
    });
    milestoneId = ms.id;

    const pa = await prisma.projectAssignment.create({
      data: {
        projectId,
        studentId: student1Id,
        assignedBy: adminId,
        status: 'IN_PROGRESS',
        isActive: true,
      },
    });
    projectAssignmentId = pa.id;

    await adminAgent.post('/api/auth/login').send({ email: adminEmail, password });
    await student1Agent.post('/api/auth/login').send({ email: student1Email, password });
    await student2Agent.post('/api/auth/login').send({ email: student2Email, password });
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { actorId: adminId } });
    await prisma.certificate.deleteMany({ where: { studentId: student1Id } });
    await prisma.internshipCompletion.deleteMany({ where: { studentId: student1Id } });
    if (optionalReqId) {
      await prisma.completionRequirement.deleteMany({ where: { id: optionalReqId } });
    }
    if (projectId) await prisma.project.deleteMany({ where: { id: projectId } });
    if (assignmentId) await prisma.assignment.deleteMany({ where: { id: assignmentId } });
    if (quizId) await prisma.quiz.deleteMany({ where: { id: quizId } });
    if (courseId) await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.studentTrackAssignment.deleteMany({ where: { trackId } });
    if (batchId) await prisma.internshipBatch.deleteMany({ where: { id: batchId } });
    if (trackId) await prisma.internshipTrack.deleteMany({ where: { id: trackId } });
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, student1Id, student2Id].filter(Boolean) } },
    });
  });

  it('evaluates eligibility, handles approval/rejection, issues/revokes/reissues PDFs, enforces download RBAC, and serves public verification', async () => {
    // 1. Add an optional OVERALL_SCORE requirement (isRequired: false) -> should NOT block eligibility
    const optReqRes = await adminAgent.post('/api/completion-requirements').send({
      batchId,
      requirementType: 'OVERALL_SCORE',
      isRequired: false,
      minimumScore: 99,
    });
    expect(optReqRes.status).toBe(201);
    optionalReqId = optReqRes.body.requirement.id;

    // 2. Initially student1 is NOT_ELIGIBLE (duration, lesson, quiz, assignment, project incomplete)
    const initCompRes = await student1Agent.get('/api/learning/completion');
    expect(initCompRes.status).toBe(200);
    expect(initCompRes.body.completion.status).toBe('NOT_ELIGIBLE');
    expect(initCompRes.body.completion.breakdown.missingRequirements.length).toBeGreaterThanOrEqual(
      1,
    );
    completionId = initCompRes.body.completion.id;

    // Cannot issue certificate before approval
    const preIssueRes = await adminAgent
      .post(`/api/completions/${completionId}/certificates/issue`)
      .send({});
    expect(preIssueRes.status).toBe(400);

    // Student cannot approve own completion
    const stuApproveRes = await student1Agent
      .post(`/api/completions/${completionId}/approve`)
      .send({});
    expect(stuApproveRes.status).toBe(403);

    // 3. Complete all learning records in DB
    await prisma.studentProfile.update({
      where: { userId: student1Id },
      data: {
        internshipEndDate: new Date(Date.now() - 1 * 86400000),
        internshipStatus: 'COMPLETED',
      },
    });
    await prisma.lessonProgress.create({
      data: {
        studentId: student1Id,
        lessonId,
        status: 'COMPLETED',
        progressPercentage: 100,
        completedAt: new Date(),
      },
    });
    await prisma.quizAttempt.create({
      data: {
        quizId,
        studentId: student1Id,
        attemptNumber: 1,
        status: 'SUBMITTED',
        expiresAt: new Date(Date.now() + 3600000),
        submittedAt: new Date(),
        totalMarks: 20,
        obtainedMarks: 18,
        percentage: 90,
        passed: true,
      },
    });
    const assignSub = await prisma.assignmentSubmission.create({
      data: {
        assignmentId,
        studentId: student1Id,
        submissionNumber: 1,
        externalUrl: 'https://github.com/srlabs/task',
        status: 'REVIEWED',
      },
    });
    await prisma.assignmentReview.create({
      data: {
        submissionId: assignSub.id,
        reviewerId: adminId,
        obtainedMarks: 45,
        feedback: 'Well done',
        reviewStatus: 'APPROVED',
      },
    });
    const msSub = await prisma.milestoneSubmission.create({
      data: {
        milestoneId,
        projectAssignmentId,
        submittedById: student1Id,
        submissionNumber: 1,
        description: 'Completed milestone',
        githubUrl: 'https://github.com/srlabs/capstone',
        status: 'APPROVED',
      },
    });
    await prisma.projectReview.create({
      data: {
        milestoneSubmissionId: msSub.id,
        reviewerId: adminId,
        obtainedMarks: 92,
        feedback: 'Excellent capstone',
        reviewStatus: 'APPROVED',
      },
    });
    await prisma.projectAssignment.update({
      where: { id: projectAssignmentId },
      data: { status: 'COMPLETED' },
    });

    // 4. Recalculate eligibility -> becomes ELIGIBLE
    const recalcRes = await adminAgent.post(`/api/completions/${completionId}/recalculate`);
    expect(recalcRes.status).toBe(200);
    expect(recalcRes.body.completion.status).toBe('ELIGIBLE');
    expect(recalcRes.body.completion.eligibilityPercentage).toBe(100);

    // 5. Reject with validation & then approve
    const badReject = await adminAgent
      .post(`/api/completions/${completionId}/reject`)
      .send({ rejectionReason: 'no' });
    expect(badReject.status).toBe(400);

    const rejectRes = await adminAgent
      .post(`/api/completions/${completionId}/reject`)
      .send({ rejectionReason: 'Need final code walkthrough check' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.completion.status).toBe('REJECTED');

    // Approve completion
    const approveRes = await adminAgent
      .post(`/api/completions/${completionId}/approve`)
      .send({ adminNotes: 'Verified all work' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.completion.status).toBe('APPROVED');

    // Prevent duplicate approval
    const dupApprove = await adminAgent.post(`/api/completions/${completionId}/approve`).send({});
    expect(dupApprove.status).toBe(400);

    // 6. Issue Certificate
    const issueRes = await adminAgent
      .post(`/api/completions/${completionId}/certificates/issue`)
      .send({});
    expect(issueRes.status).toBe(201);
    const cert1 = issueRes.body.certificate;
    expect(cert1.certificateNumber).toMatch(/^SRL-\d{4}-/);
    expect(cert1.verificationToken.length).toBeGreaterThanOrEqual(32);
    expect(cert1.studentNameSnapshot).toBe('Priya Sharma');

    // Prevent duplicate issuance
    const dupIssue = await adminAgent
      .post(`/api/completions/${completionId}/certificates/issue`)
      .send({});
    expect(dupIssue.status).toBe(409);

    // Snapshot preserved even if user's fullName is updated later
    await prisma.user.update({
      where: { id: student1Id },
      data: { fullName: 'Priya S. Updated' },
    });
    const certCheck = await adminAgent.get(`/api/certificates/${cert1.id}`);
    expect(certCheck.body.certificate.studentNameSnapshot).toBe('Priya Sharma');

    // 7. Downloads & RBAC
    const unauthDownload = await request(app).get(
      `/api/learning/certificates/${cert1.id}/download`,
    );
    expect(unauthDownload.status).toBe(401);

    const otherDownload = await student2Agent.get(
      `/api/learning/certificates/${cert1.id}/download`,
    );
    expect(otherDownload.status).toBe(403);

    const ownDownload = await student1Agent.get(`/api/learning/certificates/${cert1.id}/download`);
    expect(ownDownload.status).toBe(200);
    expect(ownDownload.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(ownDownload.body).subarray(0, 4).toString()).toBe('%PDF');

    const adminDownload = await adminAgent.get(`/api/certificates/${cert1.id}/download`);
    expect(adminDownload.status).toBe(200);

    // 8. Public Verification (Valid & Invalid, no PII)
    const verifyValid = await request(app).get(
      `/api/public/certificates/verify/${cert1.verificationToken}`,
    );
    expect(verifyValid.status).toBe(200);
    expect(verifyValid.body.verification.valid).toBe(true);
    expect(verifyValid.body.verification.status).toBe('VALID');
    expect(verifyValid.body.verification.email).toBeUndefined();
    expect(verifyValid.body.verification.studentId).toBeUndefined();

    const verifyInvalid = await request(app).get(
      '/api/public/certificates/verify/nonexistent-invalid-token-123456',
    );
    expect(verifyInvalid.status).toBe(404);
    expect(verifyInvalid.body.verification.status).toBe('INVALID');

    // 9. Revoke & Reissue preserving history
    const revokeRes = await adminAgent
      .post(`/api/certificates/${cert1.id}/revoke`)
      .send({ revocationReason: 'Typo in track label' });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.certificate.status).toBe('REVOKED');

    const verifyRevoked = await request(app).get(
      `/api/public/certificates/verify/${cert1.verificationToken}`,
    );
    expect(verifyRevoked.status).toBe(200);
    expect(verifyRevoked.body.verification.valid).toBe(false);
    expect(verifyRevoked.body.verification.status).toBe('REVOKED');

    const reissueRes = await adminAgent.post(`/api/certificates/${cert1.id}/reissue`).send({
      correctionReason: 'Corrected student full name',
      studentNameSnapshot: 'Priya S. Updated',
    });
    expect(reissueRes.status).toBe(201);
    const cert2 = reissueRes.body.certificate;
    expect(cert2.certificateNumber).not.toBe(cert1.certificateNumber);
    expect(cert2.replacesCertificateId).toBe(cert1.id);

    const oldCertAfter = await adminAgent.get(`/api/certificates/${cert1.id}`);
    expect(oldCertAfter.body.certificate.replacedByCertificateId).toBe(cert2.id);
  });
});
