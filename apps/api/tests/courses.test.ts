import { Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

const PREFIX = `m3-${Date.now()}`;
const ADMIN_EMAIL = `${PREFIX}-admin@srcodelabs.local`;
const STUDENT_A_EMAIL = `${PREFIX}-student-a@srcodelabs.local`;
const STUDENT_B_EMAIL = `${PREFIX}-student-b@srcodelabs.local`;
const PASSWORD = 'Password123!';

let adminId: string;
let studentAId: string;
let studentBId: string;
let trackAId: string;
let trackBId: string;
const createdCourseIds: string[] = [];

describe('SR Learn Milestone 3 — Course, Module, Lesson & Student Learning APIs', () => {
  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);

    const [admin, trackA, trackB] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'M3 Admin',
          email: ADMIN_EMAIL,
          passwordHash,
          role: Role.ADMIN,
          isActive: true,
        },
      }),
      prisma.internshipTrack.create({
        data: {
          name: `${PREFIX}-Track-A`,
          description: 'Track A for Milestone 3 tests',
          isActive: true,
        },
      }),
      prisma.internshipTrack.create({
        data: {
          name: `${PREFIX}-Track-B`,
          description: 'Track B for Milestone 3 cross-track isolation tests',
          isActive: true,
        },
      }),
    ]);

    adminId = admin.id;
    trackAId = trackA.id;
    trackBId = trackB.id;

    const [studentA, studentB] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'Student A',
          email: STUDENT_A_EMAIL,
          passwordHash,
          role: Role.STUDENT,
          isActive: true,
          studentProfile: { create: {} },
          trackAssignments: {
            create: {
              trackId: trackAId,
              assignedBy: adminId,
              isCurrent: true,
            },
          },
        },
      }),
      prisma.user.create({
        data: {
          fullName: 'Student B',
          email: STUDENT_B_EMAIL,
          passwordHash,
          role: Role.STUDENT,
          isActive: true,
          studentProfile: { create: {} },
          trackAssignments: {
            create: {
              trackId: trackBId,
              assignedBy: adminId,
              isCurrent: true,
            },
          },
        },
      }),
    ]);

    studentAId = studentA.id;
    studentBId = studentB.id;
  });

  afterAll(async () => {
    await prisma.course.deleteMany({
      where: { id: { in: createdCourseIds } },
    });
    await prisma.studentTrackAssignment.deleteMany({
      where: { studentId: { in: [studentAId, studentBId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, studentAId, studentBId] } },
    });
    await prisma.internshipTrack.deleteMany({
      where: { id: { in: [trackAId, trackBId] } },
    });
    await prisma.$disconnect();
  });

  it('enforces course creation, duplicate active curriculum prevention, publishing rules, module/lesson ordering, and strict student access control', async () => {
    const adminAgent = request.agent(app);
    const studentAAgent = request.agent(app);
    const studentBAgent = request.agent(app);

    await adminAgent.post('/api/auth/login').send({ email: ADMIN_EMAIL, password: PASSWORD });
    await studentAAgent
      .post('/api/auth/login')
      .send({ email: STUDENT_A_EMAIL, password: PASSWORD });
    await studentBAgent
      .post('/api/auth/login')
      .send({ email: STUDENT_B_EMAIL, password: PASSWORD });

    // 1. Admin creates a draft course for Track A
    const createCourseRes = await adminAgent.post('/api/courses').send({
      trackId: trackAId,
      title: 'Web Development Curriculum',
      description: 'Structured 4-week web development internship course.',
      status: 'DRAFT',
    });
    expect(createCourseRes.status).toBe(201);
    const courseId = createCourseRes.body.course.id as string;
    createdCourseIds.push(courseId);

    // 2. Duplicate active/draft curriculum for the same track is rejected
    const dupCourseRes = await adminAgent.post('/api/courses').send({
      trackId: trackAId,
      title: 'Duplicate Web Course',
      description: 'Should be rejected while active/draft course exists.',
    });
    expect(dupCourseRes.status).toBe(409);

    // 3. Cannot publish an empty course
    const emptyPublishRes = await adminAgent
      .patch(`/api/courses/${courseId}/status`)
      .send({ status: 'PUBLISHED' });
    expect(emptyPublishRes.status).toBe(400);

    // 4. Draft course is hidden from Student A
    const studentDraftCourseRes = await studentAAgent.get('/api/learning/my-course');
    expect(studentDraftCourseRes.status).toBe(200);
    expect(studentDraftCourseRes.body.course).toBeNull();

    // 5. Admin creates 2 modules (Week 1 and Week 2)
    const mod1Res = await adminAgent.post(`/api/courses/${courseId}/modules`).send({
      title: 'HTML Fundamentals',
      description: 'Semantic markup and document structure.',
      weekNumber: 1,
      estimatedDurationMinutes: 90,
    });
    expect(mod1Res.status).toBe(201);
    const mod1Id = mod1Res.body.module.id as string;

    const mod2Res = await adminAgent.post(`/api/courses/${courseId}/modules`).send({
      title: 'CSS & Responsive Design',
      description: 'Flexbox, Grid, and mobile-first layouts.',
      weekNumber: 2,
      estimatedDurationMinutes: 120,
    });
    expect(mod2Res.status).toBe(201);
    const mod2Id = mod2Res.body.module.id as string;

    // 6. Module cannot be published under a DRAFT course
    const modPublishUnderDraftRes = await adminAgent
      .patch(`/api/modules/${mod1Id}/status`)
      .send({ isPublished: true });
    expect(modPublishUnderDraftRes.status).toBe(400);

    // 7. Reorder modules (swap mod2 first, then restore mod1 first)
    const reorderModsRes = await adminAgent
      .patch(`/api/courses/${courseId}/modules/reorder`)
      .send({ orderedIds: [mod2Id, mod1Id] });
    expect(reorderModsRes.status).toBe(200);
    expect(reorderModsRes.body.modules[0].id).toBe(mod2Id);

    await adminAgent
      .patch(`/api/courses/${courseId}/modules/reorder`)
      .send({ orderedIds: [mod1Id, mod2Id] });

    // 8. Create 2 lessons in Module 1
    const lesson1Res = await adminAgent.post(`/api/modules/${mod1Id}/lessons`).send({
      title: 'Introduction to HTML5',
      description: 'Tags, attributes, and semantic elements.',
      learningObjectives: 'Understand HTML structure\nUse semantic tags',
      content: '# HTML5\n\nWelcome to **SR Learn**!',
      estimatedDurationMinutes: 25,
    });
    expect(lesson1Res.status).toBe(201);
    const lesson1Id = lesson1Res.body.lesson.id as string;

    const lesson2Res = await adminAgent.post(`/api/modules/${mod1Id}/lessons`).send({
      title: 'Forms & Accessibility',
      description: 'Accessible inputs and labels.',
      content: '## Forms\n\nAlways pair `<label>` with `<input>`.',
      estimatedDurationMinutes: 30,
    });
    expect(lesson2Res.status).toBe(201);
    const lesson2Id = lesson2Res.body.lesson.id as string;

    // 9. Reorder lessons
    const reorderLessonsRes = await adminAgent
      .patch(`/api/modules/${mod1Id}/lessons/reorder`)
      .send({ orderedIds: [lesson2Id, lesson1Id] });
    expect(reorderLessonsRes.status).toBe(200);
    expect(reorderLessonsRes.body.lessons[0].id).toBe(lesson2Id);

    await adminAgent
      .patch(`/api/modules/${mod1Id}/lessons/reorder`)
      .send({ orderedIds: [lesson1Id, lesson2Id] });

    // 10. Publish course (modules & lessons remain unpublished initially)
    const publishCourseRes = await adminAgent
      .patch(`/api/courses/${courseId}/status`)
      .send({ status: 'PUBLISHED' });
    expect(publishCourseRes.status).toBe(200);

    // 11. Lesson cannot be published under an unpublished module
    const lessonPubUnpubModRes = await adminAgent
      .patch(`/api/lessons/${lesson1Id}/status`)
      .send({ isPublished: true });
    expect(lessonPubUnpubModRes.status).toBe(400);

    // 12. Publish Module 1 and Lesson 1 (leave Module 2 and Lesson 2 unpublished)
    expect(
      (await adminAgent.patch(`/api/modules/${mod1Id}/status`).send({ isPublished: true })).status,
    ).toBe(200);
    expect(
      (await adminAgent.patch(`/api/lessons/${lesson1Id}/status`).send({ isPublished: true }))
        .status,
    ).toBe(200);

    // 13. Student A sees only published course, Module 1, and Lesson 1
    const myCourseRes = await studentAAgent.get('/api/learning/my-course');
    expect(myCourseRes.status).toBe(200);
    expect(myCourseRes.body.course.id).toBe(courseId);
    expect(myCourseRes.body.course.modules.length).toBe(1);
    expect(myCourseRes.body.course.modules[0].id).toBe(mod1Id);
    expect(myCourseRes.body.course.modules[0].lessons.length).toBe(1);
    expect(myCourseRes.body.course.modules[0].lessons[0].id).toBe(lesson1Id);

    // Student A can read Lesson 1
    const studentLesson1Res = await studentAAgent.get(`/api/learning/lessons/${lesson1Id}`);
    expect(studentLesson1Res.status).toBe(200);
    expect(studentLesson1Res.body.lesson.title).toBe('Introduction to HTML5');

    // Student A CANNOT access unpublished Module 2 or unpublished Lesson 2
    expect((await studentAAgent.get(`/api/learning/modules/${mod2Id}`)).status).toBe(404);
    expect((await studentAAgent.get(`/api/learning/lessons/${lesson2Id}`)).status).toBe(404);

    // 14. Student B (assigned to Track B) CANNOT access Track A's module or lesson
    expect((await studentBAgent.get(`/api/learning/modules/${mod1Id}`)).status).toBe(404);
    expect((await studentBAgent.get(`/api/learning/lessons/${lesson1Id}`)).status).toBe(404);

    // 15. Students CANNOT call admin content-management endpoints
    expect((await studentAAgent.get('/api/courses')).status).toBe(403);
    expect(
      (
        await studentAAgent.post('/api/courses').send({
          trackId: trackAId,
          title: 'Hacked Course',
          description: 'Not allowed',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await studentAAgent.patch(`/api/lessons/${lesson1Id}`).send({
          title: 'Hacked Lesson',
        })
      ).status,
    ).toBe(403);

    // 16. Admin can edit and archive course, which then allows creating a new course on Track A
    const editCourseRes = await adminAgent.patch(`/api/courses/${courseId}`).send({
      title: 'Web Development Curriculum v1',
    });
    expect(editCourseRes.status).toBe(200);
    expect(editCourseRes.body.course.title).toBe('Web Development Curriculum v1');

    const archiveRes = await adminAgent
      .patch(`/api/courses/${courseId}/status`)
      .send({ status: 'ARCHIVED' });
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.course.status).toBe('ARCHIVED');

    const v2CourseRes = await adminAgent.post('/api/courses').send({
      trackId: trackAId,
      title: 'Web Development Curriculum v2',
      description: 'New curriculum version after archiving v1.',
    });
    expect(v2CourseRes.status).toBe(201);
    createdCourseIds.push(v2CourseRes.body.course.id as string);
  });
});
