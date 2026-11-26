import { CourseStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

const PREFIX = `m6-${Date.now()}`;
const ADMIN_EMAIL = `${PREFIX}-admin@srcodelabs.local`;
const STUDENT_1_EMAIL = `${PREFIX}-s1@srcodelabs.local`;
const STUDENT_2_EMAIL = `${PREFIX}-s2@srcodelabs.local`;
const STUDENT_OTHER_EMAIL = `${PREFIX}-other@srcodelabs.local`;
const PASSWORD = 'Password123!';

let adminId: string;
let student1Id: string;
let student2Id: string;
let studentOtherId: string;
let trackAId: string;
let trackBId: string;
let courseAId: string;
let courseBId: string;
let moduleAId: string;

describe('SR Learn Milestone 6 — Assignments, Submissions, Reviews & Analytics', () => {
  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);

    const [admin, trackA, trackB] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'M6 Admin',
          email: ADMIN_EMAIL,
          passwordHash,
          role: Role.ADMIN,
          isActive: true,
        },
      }),
      prisma.internshipTrack.create({
        data: {
          name: `${PREFIX}-Track-A`,
          description: 'Track A for Milestone 6',
          isActive: true,
        },
      }),
      prisma.internshipTrack.create({
        data: {
          name: `${PREFIX}-Track-B`,
          description: 'Track B for Milestone 6',
          isActive: true,
        },
      }),
    ]);

    adminId = admin.id;
    trackAId = trackA.id;
    trackBId = trackB.id;

    const [s1, s2, sOther, courseA, courseB] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'Task Student 1',
          email: STUDENT_1_EMAIL,
          passwordHash,
          role: Role.STUDENT,
          isActive: true,
          studentProfile: { create: {} },
          trackAssignments: {
            create: { trackId: trackAId, assignedBy: adminId, isCurrent: true },
          },
        },
      }),
      prisma.user.create({
        data: {
          fullName: 'Task Student 2',
          email: STUDENT_2_EMAIL,
          passwordHash,
          role: Role.STUDENT,
          isActive: true,
          studentProfile: { create: {} },
          trackAssignments: {
            create: { trackId: trackAId, assignedBy: adminId, isCurrent: true },
          },
        },
      }),
      prisma.user.create({
        data: {
          fullName: 'Other Track Student',
          email: STUDENT_OTHER_EMAIL,
          passwordHash,
          role: Role.STUDENT,
          isActive: true,
          studentProfile: { create: {} },
          trackAssignments: {
            create: { trackId: trackBId, assignedBy: adminId, isCurrent: true },
          },
        },
      }),
      prisma.course.create({
        data: {
          trackId: trackAId,
          title: 'Course A',
          description: 'Published Course A',
          status: CourseStatus.PUBLISHED,
          modules: {
            create: {
              title: 'Module A1',
              description: 'Published Module A1',
              weekNumber: 1,
              order: 1,
              isPublished: true,
            },
          },
        },
        include: { modules: true },
      }),
      prisma.course.create({
        data: {
          trackId: trackBId,
          title: 'Course B',
          description: 'Published Course B',
          status: CourseStatus.PUBLISHED,
        },
      }),
    ]);

    student1Id = s1.id;
    student2Id = s2.id;
    studentOtherId = sOther.id;
    courseAId = courseA.id;
    courseBId = courseB.id;
    moduleAId = courseA.modules[0]!.id;
  });

  afterAll(async () => {
    await prisma.course.deleteMany({ where: { id: { in: [courseAId, courseBId] } } });
    await prisma.studentTrackAssignment.deleteMany({
      where: { studentId: { in: [student1Id, student2Id, studentOtherId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, student1Id, student2Id, studentOtherId] } },
    });
    await prisma.internshipTrack.deleteMany({ where: { id: { in: [trackAId, trackBId] } } });
    await prisma.$disconnect();
  });

  it('enforces assignment lifecycle, submission validation, file upload/download security, deadlines, resubmissions, reviews, and analytics', async () => {
    const adminAgent = request.agent(app);
    const s1Agent = request.agent(app);
    const s2Agent = request.agent(app);
    const otherAgent = request.agent(app);

    await Promise.all([
      adminAgent.post('/api/auth/login').send({ email: ADMIN_EMAIL, password: PASSWORD }),
      s1Agent.post('/api/auth/login').send({ email: STUDENT_1_EMAIL, password: PASSWORD }),
      s2Agent.post('/api/auth/login').send({ email: STUDENT_2_EMAIL, password: PASSWORD }),
      otherAgent.post('/api/auth/login').send({ email: STUDENT_OTHER_EMAIL, password: PASSWORD }),
    ]);

    // 1. Reject mismatched course/module and passingMarks > totalMarks
    expect(
      (
        await adminAgent.post('/api/tasks').send({
          courseId: courseBId,
          moduleId: moduleAId,
          title: 'Invalid Module Assoc',
          description: 'Should fail',
          totalMarks: 100,
          passingMarks: 40,
        })
      ).status,
    ).toBe(400);

    expect(
      (
        await adminAgent.post('/api/tasks').send({
          courseId: courseAId,
          title: 'Bad Marks',
          description: 'Passing exceeds total',
          totalMarks: 50,
          passingMarks: 60,
        })
      ).status,
    ).toBe(400);

    // 2. Create and publish TEXT assignment with maxSubmissions: 2
    const createTextTaskRes = await adminAgent.post('/api/tasks').send({
      courseId: courseAId,
      moduleId: moduleAId,
      title: 'Week 1: Semantic HTML Exercise',
      description: 'Build a semantic webpage structure.',
      instructions: '## Instructions\nSubmit your HTML explanation.',
      submissionType: 'TEXT',
      totalMarks: 100,
      passingMarks: 40,
      allowLateSubmission: false,
      allowResubmission: true,
      maxSubmissions: 2,
    });
    expect(createTextTaskRes.status).toBe(201);
    const textTaskId = createTextTaskRes.body.assignment.id as string;

    // Draft hidden from students
    expect((await s1Agent.get(`/api/learning/assignments/${textTaskId}`)).status).toBe(404);

    // Publish
    expect((await adminAgent.post(`/api/tasks/${textTaskId}/publish`)).status).toBe(200);

    // Eligible student sees it; other track student does not
    expect((await s1Agent.get(`/api/learning/assignments/${textTaskId}`)).status).toBe(200);
    expect((await otherAgent.get(`/api/learning/assignments/${textTaskId}`)).status).toBe(404);

    // 3. Reject empty text submission, then submit valid text #1
    expect(
      (await s1Agent.post(`/api/learning/assignments/${textTaskId}/submissions`).send({})).status,
    ).toBe(400);

    const sub1Res = await s1Agent
      .post(`/api/learning/assignments/${textTaskId}/submissions`)
      .send({ textContent: 'Initial HTML5 semantic markup solution.' });
    expect(sub1Res.status).toBe(201);
    expect(sub1Res.body.submission.submissionNumber).toBe(1);
    const sub1Id = sub1Res.body.submission.id as string;

    // Resubmit #2 -> history preserved
    const sub2Res = await s1Agent
      .post(`/api/learning/assignments/${textTaskId}/submissions`)
      .send({ textContent: 'Improved HTML5 solution with ARIA landmarks.' });
    expect(sub2Res.status).toBe(201);
    expect(sub2Res.body.submission.submissionNumber).toBe(2);

    // 3rd submission blocked by maxSubmissions: 2
    const sub3Res = await s1Agent
      .post(`/api/learning/assignments/${textTaskId}/submissions`)
      .send({ textContent: 'Third attempt should be blocked.' });
    expect(sub3Res.status).toBe(400);
    expect(sub3Res.body.code).toBe('MAX_SUBMISSIONS_REACHED');

    // Student 2 cannot view Student 1's submission
    expect((await s2Agent.get(`/api/learning/submissions/${sub1Id}`)).status).toBe(404);

    // 4. Student cannot review submission; Admin validates marks bounds & preserves review history
    expect(
      (
        await s1Agent.post(`/api/tasks/submissions/${sub2Res.body.submission.id}/review`).send({
          obtainedMarks: 95,
          feedback: 'Self-grading blocked',
          reviewStatus: 'APPROVED',
        })
      ).status,
    ).toBe(403);

    expect(
      (
        await adminAgent.post(`/api/tasks/submissions/${sub2Res.body.submission.id}/review`).send({
          obtainedMarks: -5,
          feedback: 'Negative marks invalid',
          reviewStatus: 'NEEDS_IMPROVEMENT',
        })
      ).status,
    ).toBe(400);

    expect(
      (
        await adminAgent.post(`/api/tasks/submissions/${sub2Res.body.submission.id}/review`).send({
          obtainedMarks: 150,
          feedback: 'Exceeds total marks',
          reviewStatus: 'APPROVED',
        })
      ).status,
    ).toBe(400);

    const reviewRes = await adminAgent
      .post(`/api/tasks/submissions/${sub2Res.body.submission.id}/review`)
      .send({
        obtainedMarks: 88,
        feedback: 'Clean semantic structure and accessible landmarks.',
        reviewStatus: 'APPROVED',
      });
    expect(reviewRes.status).toBe(200);
    expect(reviewRes.body.submission.status).toBe('REVIEWED');
    expect(reviewRes.body.submission.latestReview.obtainedMarks).toBe(88);

    // Student sees feedback & marks
    const s1ViewSub = await s1Agent.get(`/api/learning/submissions/${sub2Res.body.submission.id}`);
    expect(s1ViewSub.status).toBe(200);
    expect(s1ViewSub.body.submission.latestReview.obtainedMarks).toBe(88);

    // 5. File upload & download security + LINK validation + Late submission rules
    const fileTaskRes = await adminAgent.post('/api/tasks').send({
      courseId: courseAId,
      title: 'Week 2: Project Zip Upload',
      description: 'Upload project notes.',
      instructions: 'Upload a .txt or .pdf file.',
      submissionType: 'FILE',
      totalMarks: 50,
      passingMarks: 25,
      dueDate: new Date(Date.now() - 60_000).toISOString(),
      allowLateSubmission: true,
      allowResubmission: false,
      maxSubmissions: 1,
    });
    const fileTaskId = fileTaskRes.body.assignment.id as string;
    await adminAgent.post(`/api/tasks/${fileTaskId}/publish`);

    const uploadRes = await s1Agent
      .post(`/api/learning/assignments/${fileTaskId}/submissions`)
      .attach('files', Buffer.from('SR Learn test submission'), 'solution.txt');
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.submission.status).toBe('LATE');
    const uploadedFileId = uploadRes.body.submission.files[0].id as string;

    // Owner and Admin can download; Student 2 cannot
    expect((await s1Agent.get(`/api/learning/files/${uploadedFileId}`)).status).toBe(200);
    expect((await adminAgent.get(`/api/tasks/files/${uploadedFileId}`)).status).toBe(200);
    expect((await s2Agent.get(`/api/learning/files/${uploadedFileId}`)).status).toBe(404);

    // LINK assignment rejects invalid URL and enforces hard deadline when allowLateSubmission: false
    const linkTaskRes = await adminAgent.post('/api/tasks').send({
      courseId: courseAId,
      title: 'Week 3: GitHub Repo',
      description: 'Submit repo URL.',
      instructions: 'Provide a valid GitHub link.',
      submissionType: 'LINK',
      totalMarks: 50,
      passingMarks: 25,
      dueDate: new Date(Date.now() - 60_000).toISOString(),
      allowLateSubmission: false,
    });
    const linkTaskId = linkTaskRes.body.assignment.id as string;
    await adminAgent.post(`/api/tasks/${linkTaskId}/publish`);

    const pastDeadlineRes = await s1Agent
      .post(`/api/learning/assignments/${linkTaskId}/submissions`)
      .send({ externalUrl: 'https://github.com/srcodelabs/demo' });
    expect(pastDeadlineRes.status).toBe(400);
    expect(pastDeadlineRes.body.code).toBe('DEADLINE_PASSED');

    // 6. Admin Assignment Analytics & student restriction
    expect((await s1Agent.get('/api/analytics/assignments/overview')).status).toBe(403);

    const overviewRes = await adminAgent.get(
      `/api/analytics/assignments/overview?courseId=${courseAId}`,
    );
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.overview.totalSubmissions).toBe(3);
    expect(overviewRes.body.overview.reviewedSubmissions).toBe(1);
    expect(overviewRes.body.overview.lateSubmissions).toBe(1);
    expect(overviewRes.body.overview.averageMarksPercentage).toBe(88);

    const studentAnalyticsRes = await adminAgent.get(
      `/api/analytics/assignments/students/${student1Id}`,
    );
    expect(studentAnalyticsRes.status).toBe(200);
    expect(studentAnalyticsRes.body.summary.submittedTasks).toBe(2);

    // 7. Archive assignment
    const archiveRes = await adminAgent.post(`/api/tasks/${textTaskId}/archive`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.assignment.status).toBe('ARCHIVED');
  });
});
