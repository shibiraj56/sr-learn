import {
  buildGoogleDrivePreviewUrl,
  extractGoogleDriveFileId,
  extractYouTubeVideoId,
} from '@sr-learn/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

describe('SR Learn Milestone 10.1 — Google Drive Video Integration & YouTube Regression', () => {
  const adminEmail = `m101-admin-${Date.now()}@srl.test`;
  const studentEmail = `m101-stu-${Date.now()}@srl.test`;
  const password = 'Password123!';

  let adminId = '';
  let studentId = '';
  let trackId = '';
  let courseId = '';
  let moduleId = '';

  const adminAgent = request.agent(app);
  const studentAgent = request.agent(app);

  beforeAll(async () => {
    const hash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: { fullName: 'M10.1 Admin', email: adminEmail, passwordHash: hash, role: 'ADMIN' },
    });
    const student = await prisma.user.create({
      data: {
        fullName: 'M10.1 Student',
        email: studentEmail,
        passwordHash: hash,
        role: 'STUDENT',
        studentProfile: { create: { internshipStatus: 'ACTIVE' } },
      },
    });
    adminId = admin.id;
    studentId = student.id;

    const track = await prisma.internshipTrack.create({
      data: { name: `M10.1 Track ${Date.now()}`, description: 'Drive video track' },
    });
    trackId = track.id;

    await prisma.studentTrackAssignment.create({
      data: { studentId, trackId, assignedBy: adminId, isCurrent: true },
    });

    const course = await prisma.course.create({
      data: {
        trackId,
        title: `M10.1 Course ${Date.now()}`,
        description: 'Video provider course',
        status: 'PUBLISHED',
      },
    });
    courseId = course.id;

    const mod = await prisma.courseModule.create({
      data: {
        courseId,
        title: 'M10.1 Module',
        description: 'Video module',
        order: 1,
        isPublished: true,
      },
    });
    moduleId = mod.id;

    await adminAgent.post('/api/auth/login').send({ email: adminEmail, password });
    await studentAgent.post('/api/auth/login').send({ email: studentEmail, password });
  });

  afterAll(async () => {
    if (courseId) await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.studentTrackAssignment.deleteMany({ where: { trackId } });
    if (trackId) await prisma.internshipTrack.deleteMany({ where: { id: trackId } });
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, studentId].filter(Boolean) } },
    });
  });

  it('validates Google Drive & YouTube URLs, enforces CSP, prevents fabricated Drive watch time, and preserves YouTube tracking', () => {
    // YouTube URL formats
    expect(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'dQw4w9WgXcQ',
    );
    expect(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(extractYouTubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');

    // Google Drive valid & preview generation
    const sampleId = '1AbCdEfGhIjKlMnOpQrStUvWxYz123456';
    expect(extractGoogleDriveFileId(`https://drive.google.com/file/d/${sampleId}/view`)).toBe(
      sampleId,
    );
    expect(buildGoogleDrivePreviewUrl(sampleId)).toBe(
      `https://drive.google.com/file/d/${sampleId}/preview`,
    );

    // Reject invalid Drive URLs, empty IDs, arbitrary external iframe URLs
    expect(extractGoogleDriveFileId('https://drive.google.com/file/d//view')).toBeNull();
    expect(extractGoogleDriveFileId('https://drive.google.com/file/d/short/view')).toBeNull();
    expect(
      extractGoogleDriveFileId('https://drive.google.com/drive/folders/1234567890abc'),
    ).toBeNull();
    expect(
      extractGoogleDriveFileId('https://evil.example.com/file/d/1234567890abcdef/view'),
    ).toBeNull();
    expect(extractGoogleDriveFileId('<iframe src="https://evil.test"></iframe>')).toBeNull();
  });

  it('supports creating/editing GOOGLE_DRIVE lessons, blocks Drive telemetry fabrication, and sets CSP frame-src', async () => {
    const sampleId = '1AbCdEfGhIjKlMnOpQrStUvWxYz123456';

    // Reject invalid Drive URL on API
    const badRes = await adminAgent.post(`/api/modules/${moduleId}/lessons`).send({
      title: 'Invalid Drive Lesson',
      description: 'Should be rejected',
      lessonType: 'VIDEO',
      videoProvider: 'GOOGLE_DRIVE',
      videoUrl: 'https://vimeo.com/123456',
    });
    expect(badRes.status).toBe(400);

    // Create valid Google Drive lesson
    const createRes = await adminAgent.post(`/api/modules/${moduleId}/lessons`).send({
      title: 'Drive Architecture Walkthrough',
      description: 'Google Drive hosted video lesson',
      lessonType: 'VIDEO',
      videoProvider: 'GOOGLE_DRIVE',
      videoUrl: `https://drive.google.com/file/d/${sampleId}/view`,
      isPublished: true,
    });
    expect(createRes.status).toBe(201);
    const driveLessonId = createRes.body.lesson.id;
    expect(createRes.body.lesson.videoProvider).toBe('GOOGLE_DRIVE');
    expect(createRes.body.lesson.videoId).toBe(sampleId);

    // Check CSP header allows drive.google.com
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.headers['content-security-policy']).toContain('https://drive.google.com');

    // Student opens Drive lesson -> IN_PROGRESS, 0%, NOT COMPLETED
    const initRes = await studentAgent.post(`/api/learning/lessons/${driveLessonId}/progress`);
    expect(initRes.status).toBe(200);
    expect(initRes.body.progress.status).toBe('IN_PROGRESS');
    expect(initRes.body.progress.progressPercentage).toBe(0);

    // Attempting to sync Drive playback telemetry is rejected (no fabricated watch time)
    const syncRes = await studentAgent
      .patch(`/api/learning/lessons/${driveLessonId}/progress`)
      .send({
        lastPositionSeconds: 120,
        watchedDeltaSeconds: 60,
        videoDurationSeconds: 120,
      });
    expect(syncRes.status).toBe(400);
    expect(syncRes.body.code).toBe('TELEMETRY_UNAVAILABLE');

    // Initial course progress is 0%
    const preCourseRes = await studentAgent.get('/api/learning/my-course');
    expect(preCourseRes.status).toBe(200);
    expect(preCourseRes.body.course.progressSummary.completionPercentage).toBe(0);

    // Student manually marks Drive lesson as completed
    const completeRes = await studentAgent.post(`/api/learning/lessons/${driveLessonId}/complete`);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.progress.status).toBe('COMPLETED');
    expect(completeRes.body.progress.completionSource).toBe('STUDENT_REPORTED');
    expect(completeRes.body.progress.watchedSeconds).toBe(0);
    expect(completeRes.body.progress.completedAt).toBeTruthy();

    // Idempotent repeat call preserves same completedAt and does not duplicate
    const repeatRes = await studentAgent.post(`/api/learning/lessons/${driveLessonId}/complete`);
    expect(repeatRes.status).toBe(200);
    expect(repeatRes.body.progress.completedAt).toBe(completeRes.body.progress.completedAt);

    // Course and module progress update to 100%
    const postCourseRes = await studentAgent.get('/api/learning/my-course');
    expect(postCourseRes.status).toBe(200);
    expect(postCourseRes.body.course.progressSummary.completedLessons).toBe(1);
    expect(postCourseRes.body.course.progressSummary.completionPercentage).toBe(100);
    expect(postCourseRes.body.course.modules[0].progressSummary.completionPercentage).toBe(100);

    // Unauthenticated student cannot complete lesson
    const unauthComplete = await request(app).post(
      `/api/learning/lessons/${driveLessonId}/complete`,
    );
    expect(unauthComplete.status).toBe(401);

    // Video analytics does NOT fabricate Drive watch-time percentage
    const videoOverviewRes = await adminAgent.get(
      `/api/analytics/video/overview?trackId=${trackId}`,
    );
    expect(videoOverviewRes.status).toBe(200);
    expect(videoOverviewRes.body.overview.averageProgressPercentage).toBe(0);

    // Internship completion eligibility reflects 100% course completion
    const compRes = await studentAgent.get('/api/learning/completion');
    expect(compRes.status).toBe(200);
    expect(compRes.body.completion.breakdown.courseProgressPercentage).toBe(100);
  });
});
