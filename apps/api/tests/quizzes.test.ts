import { CourseStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

const PREFIX = `m5-${Date.now()}`;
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

describe('SR Learn Milestone 5 — Quizzes, Assessments, Evaluation & Analytics', () => {
  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);

    const [admin, trackA, trackB] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'M5 Admin',
          email: ADMIN_EMAIL,
          passwordHash,
          role: Role.ADMIN,
          isActive: true,
        },
      }),
      prisma.internshipTrack.create({
        data: {
          name: `${PREFIX}-Track-A`,
          description: 'Track A for Milestone 5',
          isActive: true,
        },
      }),
      prisma.internshipTrack.create({
        data: {
          name: `${PREFIX}-Track-B`,
          description: 'Track B for Milestone 5',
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
          fullName: 'Quiz Student 1',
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
          fullName: 'Quiz Student 2',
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

  it('supports quiz/question CRUD, publishing validation, student isolation, attempt lifecycle, server-side evaluation, expiration, and analytics', async () => {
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

    // 1. Reject invalid quiz (module from Course A with Course B)
    const invalidQuizRes = await adminAgent.post('/api/quizzes').send({
      courseId: courseBId,
      moduleId: moduleAId,
      title: 'Invalid Assoc Quiz',
      description: 'Should fail association check',
    });
    expect(invalidQuizRes.status).toBe(400);

    // 2. Create valid DRAFT quiz in Course A
    const createQuizRes = await adminAgent.post('/api/quizzes').send({
      courseId: courseAId,
      moduleId: moduleAId,
      title: 'Week 1 Mastery Quiz',
      description: 'Evaluates HTML, CSS, and HTTP basics.',
      instructions: 'Answer all questions carefully.',
      durationMinutes: 15,
      passingMarks: 6,
      maxAttempts: 2,
      showResultsImmediately: true,
      allowReview: true,
    });
    expect(createQuizRes.status).toBe(201);
    const quizId = createQuizRes.body.quiz.id as string;

    // 3. Cannot publish quiz without questions
    expect((await adminAgent.post(`/api/quizzes/${quizId}/publish`)).status).toBe(400);

    // 4. Draft quiz is hidden from Student 1
    const s1ListDraft = await s1Agent.get('/api/learning/quizzes');
    expect(s1ListDraft.status).toBe(200);
    expect(s1ListDraft.body.quizzes.some((q: { id: string }) => q.id === quizId)).toBe(false);
    expect((await s1Agent.get(`/api/learning/quizzes/${quizId}`)).status).toBe(404);

    // 5. Add SINGLE_CHOICE (4 marks), MULTIPLE_CHOICE (4 marks), TRUE_FALSE (2 marks) -> totalMarks = 10
    const q1Res = await adminAgent.post(`/api/quizzes/${quizId}/questions`).send({
      questionText: 'Which HTTP status indicates Unauthorized?',
      questionType: 'SINGLE_CHOICE',
      marks: 4,
      explanation: '401 means authentication is required.',
      options: [
        { optionText: '401', isCorrect: true },
        { optionText: '404', isCorrect: false },
        { optionText: '500', isCorrect: false },
      ],
    });
    expect(q1Res.status).toBe(201);
    const q1 = q1Res.body.question;
    const q1CorrectId = q1.options.find((o: { isCorrect: boolean }) => o.isCorrect).id as string;
    const q1WrongId = q1.options.find((o: { isCorrect: boolean }) => !o.isCorrect).id as string;

    const q2Res = await adminAgent.post(`/api/quizzes/${quizId}/questions`).send({
      questionText: 'Select all valid JavaScript primitive types.',
      questionType: 'MULTIPLE_CHOICE',
      marks: 4,
      options: [
        { optionText: 'string', isCorrect: true },
        { optionText: 'boolean', isCorrect: true },
        { optionText: 'array', isCorrect: false },
      ],
    });
    expect(q2Res.status).toBe(201);
    const q2 = q2Res.body.question;
    const q2CorrectIds = q2.options
      .filter((o: { isCorrect: boolean }) => o.isCorrect)
      .map((o: { id: string }) => o.id) as string[];
    const q2PartialIds = [q2CorrectIds[0]!];

    const q3Res = await adminAgent.post(`/api/quizzes/${quizId}/questions`).send({
      questionText: 'HTTP-only cookies can be read via document.cookie.',
      questionType: 'TRUE_FALSE',
      marks: 2,
      options: [
        { optionText: 'True', isCorrect: false },
        { optionText: 'False', isCorrect: true },
      ],
    });
    expect(q3Res.status).toBe(201);
    const q3 = q3Res.body.question;
    const q3CorrectId = q3.options.find((o: { isCorrect: boolean }) => o.isCorrect).id as string;

    // Verify auto-calculated totalMarks = 10
    const fetchedQuiz = await adminAgent.get(`/api/quizzes/${quizId}`);
    expect(fetchedQuiz.body.quiz.totalMarks).toBe(10);

    // 6. Publish quiz
    const pubRes = await adminAgent.post(`/api/quizzes/${quizId}/publish`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.quiz.status).toBe('PUBLISHED');

    // 7. Student 1 sees quiz; Other-track student does NOT
    const s1Quizzes = await s1Agent.get('/api/learning/quizzes');
    expect(s1Quizzes.body.quizzes.some((q: { id: string }) => q.id === quizId)).toBe(true);
    expect((await otherAgent.get(`/api/learning/quizzes/${quizId}`)).status).toBe(404);

    // 8. Student 1 starts attempt; correct answers & explanations are NOT exposed
    const startRes = await s1Agent.post(`/api/learning/quizzes/${quizId}/attempts`);
    expect(startRes.status).toBe(200);
    const attempt1Id = startRes.body.attempt.id as string;
    for (const q of startRes.body.attempt.questions) {
      expect(q.explanation).toBeUndefined();
      for (const opt of q.options) {
        expect(opt.isCorrect).toBeUndefined();
      }
    }

    // Calling start again returns the SAME in-progress attempt (no duplicates)
    const resumeStartRes = await s1Agent.post(`/api/learning/quizzes/${quizId}/attempts`);
    expect(resumeStartRes.body.attempt.id).toBe(attempt1Id);

    // Student 2 cannot access Student 1's attempt
    expect((await s2Agent.get(`/api/learning/attempts/${attempt1Id}`)).status).toBe(404);

    // 9. Save answers & verify refresh restores them
    const saveRes = await s1Agent.patch(`/api/learning/attempts/${attempt1Id}/answers`).send({
      answers: [
        { questionId: q1.id, selectedOptions: [q1CorrectId] }, // +4
        { questionId: q2.id, selectedOptions: q2CorrectIds }, // +4 (exact match)
        { questionId: q3.id, selectedOptions: [q3CorrectId] }, // +2
      ],
    });
    expect(saveRes.status).toBe(200);

    const refreshRes = await s1Agent.get(`/api/learning/attempts/${attempt1Id}`);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.attempt.answers.length).toBe(3);

    // 10. Submit attempt -> 10/10 = 100%, passed = true, reviewItems included
    const submitRes = await s1Agent.post(`/api/learning/attempts/${attempt1Id}/submit`);
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.attempt.obtainedMarks).toBe(10);
    expect(submitRes.body.attempt.percentage).toBe(100);
    expect(submitRes.body.attempt.passed).toBe(true);
    expect(submitRes.body.reviewItems.length).toBe(3);

    // Duplicate submission is rejected
    expect((await s1Agent.post(`/api/learning/attempts/${attempt1Id}/submit`)).status).toBe(400);

    // 11. Student 1's 2nd attempt: wrong Q1, partial Q2 (0 marks), correct Q3 -> 2/10 = 20%, failed
    const start2Res = await s1Agent.post(`/api/learning/quizzes/${quizId}/attempts`);
    expect(start2Res.status).toBe(200);
    const attempt2Id = start2Res.body.attempt.id as string;
    await s1Agent.patch(`/api/learning/attempts/${attempt2Id}/answers`).send({
      answers: [
        { questionId: q1.id, selectedOptions: [q1WrongId] },
        { questionId: q2.id, selectedOptions: q2PartialIds },
        { questionId: q3.id, selectedOptions: [q3CorrectId] },
      ],
    });
    const submit2Res = await s1Agent.post(`/api/learning/attempts/${attempt2Id}/submit`);
    expect(submit2Res.status).toBe(200);
    expect(submit2Res.body.attempt.obtainedMarks).toBe(2);
    expect(submit2Res.body.attempt.percentage).toBe(20);
    expect(submit2Res.body.attempt.passed).toBe(false);

    // 12. Max attempts (2) enforced on 3rd attempt
    const thirdRes = await s1Agent.post(`/api/learning/quizzes/${quizId}/attempts`);
    expect(thirdRes.status).toBe(400);
    expect(thirdRes.body.code).toBe('MAX_ATTEMPTS_REACHED');

    // 13. Expired attempt cannot be submitted
    const s2StartRes = await s2Agent.post(`/api/learning/quizzes/${quizId}/attempts`);
    const s2AttemptId = s2StartRes.body.attempt.id as string;
    await prisma.quizAttempt.update({
      where: { id: s2AttemptId },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const expiredSubmitRes = await s2Agent.post(`/api/learning/attempts/${s2AttemptId}/submit`);
    expect(expiredSubmitRes.status).toBe(400);
    expect(expiredSubmitRes.body.code).toBe('ATTEMPT_EXPIRED');

    // 14. Admin quiz analytics & student access restriction
    expect((await s1Agent.get('/api/analytics/quizzes/overview')).status).toBe(403);

    const overviewRes = await adminAgent.get(`/api/analytics/quizzes/overview?quizId=${quizId}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.overview.totalAttempts).toBe(3);
    expect(overviewRes.body.overview.completedAttempts).toBe(2);
    expect(overviewRes.body.overview.averagePercentage).toBe(60);

    const studentAnalyticsRes = await adminAgent.get(
      `/api/analytics/quizzes/students/${student1Id}`,
    );
    expect(studentAnalyticsRes.status).toBe(200);
    expect(studentAnalyticsRes.body.quizzes[0].bestPercentage).toBe(100);
    expect(studentAnalyticsRes.body.quizzes[0].latestPercentage).toBe(20);

    // 15. Archive quiz
    const archiveRes = await adminAgent.post(`/api/quizzes/${quizId}/archive`);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.quiz.status).toBe('ARCHIVED');
  });
});
