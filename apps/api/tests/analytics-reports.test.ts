import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { sanitizeCsvCell } from '../src/modules/reports/reportExport.service.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

describe('SR Learn Milestone 9 — Centralized Analytics, Reports, CSV/PDF Exports & Security', () => {
  const adminEmail = `m9-admin-${Date.now()}@srl.test`;
  const studentEmail = `m9-stu-${Date.now()}@srl.test`;
  const password = 'Password123!';

  let adminId = '';
  let studentId = '';
  let trackId = '';
  let batchId = '';
  let courseId = '';
  let moduleId = '';
  let lessonId = '';

  const adminAgent = request.agent(app);
  const studentAgent = request.agent(app);

  beforeAll(async () => {
    const hash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: { fullName: 'M9 Admin', email: adminEmail, passwordHash: hash, role: 'ADMIN' },
    });
    const student = await prisma.user.create({
      data: {
        // Deliberately test CSV formula-injection prefix on fullName
        fullName: '=HYPERLINK("http://evil.test","M9 Student")',
        email: studentEmail,
        passwordHash: hash,
        role: 'STUDENT',
        studentProfile: { create: { internshipStatus: 'ACTIVE' } },
      },
    });
    adminId = admin.id;
    studentId = student.id;

    const track = await prisma.internshipTrack.create({
      data: {
        name: `M9 Track ${Date.now()}`,
        description: 'Analytics track',
        recommendedDurationWeeks: 6,
      },
    });
    trackId = track.id;

    const batch = await prisma.internshipBatch.create({
      data: {
        code: `M9B-${Date.now()}`,
        name: 'M9 Analytics Batch',
        trackId,
        startDate: new Date(Date.now() - 10 * 86400000),
        endDate: new Date(Date.now() + 20 * 86400000),
        status: 'ACTIVE',
      },
    });
    batchId = batch.id;

    await prisma.studentTrackAssignment.create({
      data: { studentId, trackId, batchId, assignedBy: adminId, isCurrent: true },
    });

    const course = await prisma.course.create({
      data: {
        trackId,
        title: `M9 Course ${Date.now()}`,
        description: 'Analytics course',
        status: 'PUBLISHED',
      },
    });
    courseId = course.id;

    const mod = await prisma.courseModule.create({
      data: {
        courseId,
        title: 'M9 Module',
        description: 'Module 1',
        order: 1,
        isPublished: true,
      },
    });
    moduleId = mod.id;

    const lesson = await prisma.lesson.create({
      data: {
        moduleId,
        title: 'M9 Video Lesson',
        description: 'Telemetry lesson',
        content: 'Content',
        lessonType: 'VIDEO',
        order: 1,
        isPublished: true,
      },
    });
    lessonId = lesson.id;

    await prisma.lessonProgress.create({
      data: {
        studentId,
        lessonId,
        status: 'COMPLETED',
        progressPercentage: 100,
        completedAt: new Date(),
      },
    });

    await adminAgent.post('/api/auth/login').send({ email: adminEmail, password });
    await studentAgent.post('/api/auth/login').send({ email: studentEmail, password });
  });

  afterAll(async () => {
    if (courseId) await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.studentTrackAssignment.deleteMany({ where: { trackId } });
    if (batchId) await prisma.internshipBatch.deleteMany({ where: { id: batchId } });
    if (trackId) await prisma.internshipTrack.deleteMany({ where: { id: trackId } });
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, studentId].filter(Boolean) } },
    });
  });

  it('enforces admin-only RBAC, computes accurate KPIs, supports pagination & IST date filters, and exports sanitized CSV & PDF reports', async () => {
    // 1. Security: unauthenticated & student access rejected
    const unauthDash = await request(app).get('/api/analytics/dashboard');
    expect(unauthDash.status).toBe(401);

    const stuDash = await studentAgent.get('/api/analytics/dashboard');
    expect(stuDash.status).toBe(403);

    const stuReport = await studentAgent.get('/api/reports/students');
    expect(stuReport.status).toBe(403);

    // 2. Central Dashboard KPIs & Overviews
    const dashRes = await adminAgent.get('/api/analytics/dashboard');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.kpis.totalStudents).toBeGreaterThanOrEqual(1);
    expect(dashRes.body.kpis.publishedCourses).toBeGreaterThanOrEqual(1);

    const internRes = await adminAgent.get('/api/analytics/dashboard/internships');
    expect(internRes.status).toBe(200);
    expect(internRes.body.overview.enrolmentByTrack.length).toBeGreaterThanOrEqual(1);

    const learnRes = await adminAgent.get('/api/analytics/dashboard/learning');
    expect(learnRes.status).toBe(200);
    expect(learnRes.body.overview.totalLessonsCompleted).toBeGreaterThanOrEqual(1);
    expect(learnRes.body.overview.videoTelemetryNote).toContain('not verified attendance');

    // 3. Student Performance List (Pagination) & Profile
    const stuListRes = await adminAgent.get(
      `/api/analytics/students?trackId=${trackId}&page=1&pageSize=1`,
    );
    expect(stuListRes.status).toBe(200);
    expect(stuListRes.body.students).toHaveLength(1);
    expect(stuListRes.body.pagination.pageSize).toBe(1);
    expect(stuListRes.body.students[0].learningCompletionPercentage).toBe(100);

    const stuProfileRes = await adminAgent.get(`/api/analytics/students/${studentId}`);
    expect(stuProfileRes.status).toBe(200);
    expect(stuProfileRes.body.profile.completedLessons).toBe(1);
    expect(stuProfileRes.body.profile.methodologyNotes.length).toBeGreaterThanOrEqual(3);

    // 4. Track, Batch & Course Analytics
    const trackRes = await adminAgent.get(`/api/analytics/tracks/${trackId}`);
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.track.totalEnrolled).toBe(1);
    expect(trackRes.body.track.averageCourseProgress).toBe(100);

    const batchRes = await adminAgent.get(`/api/analytics/batches/${batchId}`);
    expect(batchRes.status).toBe(200);
    expect(batchRes.body.batch.totalStudents).toBe(1);

    const courseRes = await adminAgent.get(`/api/analytics/courses/${courseId}`);
    expect(courseRes.status).toBe(200);
    expect(courseRes.body.lessons).toHaveLength(1);
    expect(courseRes.body.lessons[0].completedCount).toBe(1);

    // 5. Completion & Certificate Analytics
    const compRes = await adminAgent.get('/api/analytics/completions');
    expect(compRes.status).toBe(200);
    expect(typeof compRes.body.summary.certificatesIssued).toBe('number');

    // 6. Date filtering & Empty dataset safety (future custom range)
    const emptyRes = await adminAgent.get(
      '/api/analytics/dashboard?preset=CUSTOM&startDate=2099-01-01&endDate=2099-01-31',
    );
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.body.kpis.totalStudents).toBe(0);

    // 7. CSV Formula Injection Protection
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvCell('-cmd')).toBe("'-cmd");
    expect(sanitizeCsvCell('@mention')).toBe("'@mention");

    const csvRes = await adminAgent.get(`/api/reports/students?trackId=${trackId}&format=csv`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain("'=HYPERLINK");

    // 8. PDF Report Generation
    const pdfRes = await adminAgent.get(`/api/reports/students?trackId=${trackId}&format=pdf`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(pdfRes.body).subarray(0, 4).toString()).toBe('%PDF');

    // Verify all other report endpoints return 200
    for (const rt of [
      'batches',
      'tracks',
      'courses',
      'quizzes',
      'assignments',
      'projects',
      'completions',
      'certificates',
    ]) {
      const r = await adminAgent.get(`/api/reports/${rt}?format=json`);
      expect(r.status).toBe(200);
    }
  });
});
