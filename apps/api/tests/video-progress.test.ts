import { CourseStatus, Role } from '@prisma/client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

const PREFIX = `m4-${Date.now()}`;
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
let courseId: string;
let moduleId: string;

describe('SR Learn Milestone 4 — Video Lessons, Progress Tracking & Analytics', () => {
  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);

    const [admin, trackA, trackB] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'M4 Admin',
          email: ADMIN_EMAIL,
          passwordHash,
          role: Role.ADMIN,
          isActive: true,
        },
      }),
      prisma.internshipTrack.create({
        data: {
          name: `${PREFIX}-Track-A`,
          description: 'Track A for Milestone 4',
          isActive: true,
        },
      }),
      prisma.internshipTrack.create({
        data: {
          name: `${PREFIX}-Track-B`,
          description: 'Track B for Milestone 4',
          isActive: true,
        },
      }),
    ]);

    adminId = admin.id;
    trackAId = trackA.id;
    trackBId = trackB.id;

    const [s1, s2, sOther, course] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'Student One',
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
          fullName: 'Student Two',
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
          title: 'Milestone 4 Video Course',
          description: 'Course for testing video lessons and progress tracking.',
          status: CourseStatus.PUBLISHED,
          modules: {
            create: {
              title: 'Week 1: Video Module',
              description: 'Published module for video lessons',
              weekNumber: 1,
              order: 1,
              isPublished: true,
            },
          },
        },
        include: { modules: true },
      }),
    ]);

    student1Id = s1.id;
    student2Id = s2.id;
    studentOtherId = sOther.id;
    courseId = course.id;
    moduleId = course.modules[0]!.id;
  });

  afterAll(async () => {
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.studentTrackAssignment.deleteMany({
      where: { studentId: { in: [student1Id, student2Id, studentOtherId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, student1Id, student2Id, studentOtherId] } },
    });
    await prisma.internshipTrack.deleteMany({ where: { id: { in: [trackAId, trackBId] } } });
    await prisma.$disconnect();
  });

  it('validates YouTube video metadata, rejects invalid URLs/providers, and supports text lessons without video metadata', async () => {
    const adminAgent = request.agent(app);
    await adminAgent.post('/api/auth/login').send({ email: ADMIN_EMAIL, password: PASSWORD });

    // Reject invalid URLs, javascript URLs, and arbitrary HTML
    for (const badUrl of [
      'not-a-url',
      'javascript:alert(1)',
      '<iframe src="https://evil.com"></iframe>',
      'https://vimeo.com/123456789',
      'https://www.youtube.com/watch?v=short',
    ]) {
      const res = await adminAgent.post(`/api/modules/${moduleId}/lessons`).send({
        title: 'Invalid Video',
        description: 'Should fail validation',
        lessonType: 'VIDEO',
        videoProvider: 'YOUTUBE',
        videoUrl: badUrl,
      });
      expect(res.status).toBe(400);
    }

    // Reject unsupported provider
    const badProviderRes = await adminAgent.post(`/api/modules/${moduleId}/lessons`).send({
      title: 'Unsupported Provider',
      description: 'Should fail validation',
      lessonType: 'VIDEO',
      videoProvider: 'VIMEO',
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
    expect(badProviderRes.status).toBe(400);

    // Valid TEXT lesson without video metadata
    const textRes = await adminAgent.post(`/api/modules/${moduleId}/lessons`).send({
      title: 'Text Lesson',
      description: 'Plain markdown lesson',
      lessonType: 'TEXT',
      content: '# Hello World',
      isPublished: true,
    });
    expect(textRes.status).toBe(201);
    expect(textRes.body.lesson.lessonType).toBe('TEXT');
    expect(textRes.body.lesson.videoId).toBeNull();

    // Valid VIDEO lesson with youtu.be URL
    const videoRes = await adminAgent.post(`/api/modules/${moduleId}/lessons`).send({
      title: 'YouTube Video Lesson',
      description: 'Intro video lesson',
      lessonType: 'VIDEO',
      videoProvider: 'YOUTUBE',
      videoUrl: 'https://youtu.be/dQw4w9WgXcQ',
      videoDurationSeconds: 100,
      isPublished: true,
    });
    expect(videoRes.status).toBe(201);
    expect(videoRes.body.lesson.videoProvider).toBe('YOUTUBE');
    expect(videoRes.body.lesson.videoId).toBe('dQw4w9WgXcQ');
    expect(videoRes.body.lesson.videoUrl).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

    // Unpublished video lesson
    const draftVideoRes = await adminAgent.post(`/api/modules/${moduleId}/lessons`).send({
      title: 'Unpublished Video',
      description: 'Draft video lesson',
      lessonType: 'VIDEO',
      videoProvider: 'YOUTUBE',
      videoUrl: 'https://www.youtube.com/embed/M7lc1UVf-VE',
      videoDurationSeconds: 200,
      isPublished: false,
    });
    expect(draftVideoRes.status).toBe(201);
  });

  it('tracks independent student progress, prevents seek-to-end completion, enforces 90% threshold, and computes accurate admin analytics', async () => {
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

    const publishedVideoRes = await adminAgent.post(`/api/modules/${moduleId}/lessons`).send({
      title: 'Progress Tracked Video',
      description: '100-second video for progress & analytics tests',
      lessonType: 'VIDEO',
      videoProvider: 'YOUTUBE',
      videoUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
      videoDurationSeconds: 100,
      isPublished: true,
    });
    const videoLessonId = publishedVideoRes.body.lesson.id as string;

    const draftVideoRes = await adminAgent.post(`/api/modules/${moduleId}/lessons`).send({
      title: 'Hidden Draft Video',
      description: 'Unpublished video',
      lessonType: 'VIDEO',
      videoProvider: 'YOUTUBE',
      videoUrl: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
      isPublished: false,
    });
    const draftLessonId = draftVideoRes.body.lesson.id as string;

    // Cross-track & unpublished access blocked
    expect((await otherAgent.post(`/api/learning/lessons/${videoLessonId}/progress`)).status).toBe(
      404,
    );
    expect((await s1Agent.post(`/api/learning/lessons/${draftLessonId}/progress`)).status).toBe(
      404,
    );

    // Initialize progress for Student 1
    const initRes = await s1Agent.post(`/api/learning/lessons/${videoLessonId}/progress`);
    expect(initRes.status).toBe(200);
    expect(initRes.body.progress.status).toBe('IN_PROGRESS');
    expect(initRes.body.progress.studentId).toBe(student1Id);

    // Reject impossible/negative progress values
    expect(
      (
        await s1Agent.patch(`/api/learning/lessons/${videoLessonId}/progress`).send({
          lastPositionSeconds: -5,
          watchedDeltaSeconds: 10,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await s1Agent.patch(`/api/learning/lessons/${videoLessonId}/progress`).send({
          lastPositionSeconds: 10,
          watchedDeltaSeconds: 500,
        })
      ).status,
    ).toBe(400);

    // Seeking directly to the end without watching (watchedDeltaSeconds: 0) does NOT complete
    const seekEndRes = await s1Agent.patch(`/api/learning/lessons/${videoLessonId}/progress`).send({
      lastPositionSeconds: 98,
      watchedDeltaSeconds: 0,
    });
    expect(seekEndRes.status).toBe(200);
    expect(seekEndRes.body.progress.lastPositionSeconds).toBe(98);
    expect(seekEndRes.body.progress.watchedSeconds).toBe(0);
    expect(seekEndRes.body.progress.status).toBe('IN_PROGRESS');

    // Sync 45 seconds of real playback (45%)
    const sync1Res = await s1Agent.patch(`/api/learning/lessons/${videoLessonId}/progress`).send({
      lastPositionSeconds: 45,
      watchedDeltaSeconds: 45,
    });
    expect(sync1Res.status).toBe(200);
    expect(sync1Res.body.progress.watchedSeconds).toBe(45);
    expect(sync1Res.body.progress.progressPercentage).toBe(45);
    expect(sync1Res.body.progress.status).toBe('IN_PROGRESS');

    // Sync another 45 seconds -> 90% -> COMPLETED!
    const sync2Res = await s1Agent.patch(`/api/learning/lessons/${videoLessonId}/progress`).send({
      lastPositionSeconds: 90,
      watchedDeltaSeconds: 45,
    });
    expect(sync2Res.status).toBe(200);
    expect(sync2Res.body.progress.watchedSeconds).toBe(90);
    expect(sync2Res.body.progress.progressPercentage).toBe(90);
    expect(sync2Res.body.progress.status).toBe('COMPLETED');
    expect(sync2Res.body.progress.completedAt).not.toBeNull();

    // Student 2 has independent progress (20% IN_PROGRESS)
    await s2Agent.post(`/api/learning/lessons/${videoLessonId}/progress`);
    const s2SyncRes = await s2Agent.patch(`/api/learning/lessons/${videoLessonId}/progress`).send({
      lastPositionSeconds: 20,
      watchedDeltaSeconds: 20,
    });
    expect(s2SyncRes.status).toBe(200);
    expect(s2SyncRes.body.progress.studentId).toBe(student2Id);
    expect(s2SyncRes.body.progress.status).toBe('IN_PROGRESS');

    // Retrieve progress for Student 1
    const getProgRes = await s1Agent.get(`/api/learning/lessons/${videoLessonId}/progress`);
    expect(getProgRes.status).toBe(200);
    expect(getProgRes.body.progress.status).toBe('COMPLETED');

    // Student cannot access admin analytics
    expect((await s1Agent.get('/api/analytics/video/overview')).status).toBe(403);
    expect((await s1Agent.get(`/api/analytics/video/students/${student2Id}`)).status).toBe(403);

    // Admin analytics: overview, lesson detail, and student progress report
    const overviewRes = await adminAgent.get(`/api/analytics/video/overview?courseId=${courseId}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.overview.totalPublishedVideoLessons).toBeGreaterThanOrEqual(2);
    expect(overviewRes.body.overview.totalStudentViews).toBe(2);
    expect(overviewRes.body.overview.totalCompletedVideos).toBe(1);
    expect(overviewRes.body.overview.totalInProgressVideos).toBe(1);
    expect(overviewRes.body.overview.averageProgressPercentage).toBe(55);

    const lessonDetailRes = await adminAgent.get(`/api/analytics/video/lessons/${videoLessonId}`);
    expect(lessonDetailRes.status).toBe(200);
    expect(lessonDetailRes.body.lesson.studentsStarted).toBe(2);
    expect(lessonDetailRes.body.lesson.studentsCompleted).toBe(1);
    expect(lessonDetailRes.body.lesson.studentsInProgress).toBe(1);
    expect(lessonDetailRes.body.students.length).toBe(2);

    const studentReportRes = await adminAgent.get(`/api/analytics/video/students/${student1Id}`);
    expect(studentReportRes.status).toBe(200);
    expect(studentReportRes.body.course.id).toBe(courseId);
    expect(studentReportRes.body.summary.videoLessonsOpened).toBe(1);
    expect(studentReportRes.body.summary.totalWatchedSeconds).toBe(90);
  });
});
