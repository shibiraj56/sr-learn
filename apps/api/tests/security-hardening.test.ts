import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

describe('SR Learn Milestone 10 — Security Hardening & Health Check', () => {
  const adminEmail = `m10-admin-${Date.now()}@srl.test`;
  const studentEmail = `m10-stu-${Date.now()}@srl.test`;
  const password = 'Password123!';

  let adminId = '';
  let studentId = '';
  let trackId = '';
  let courseId = '';
  let assignmentId = '';

  const studentAgent = request.agent(app);

  beforeAll(async () => {
    const hash = await hashPassword(password);
    const admin = await prisma.user.create({
      data: { fullName: 'M10 Admin', email: adminEmail, passwordHash: hash, role: 'ADMIN' },
    });
    const student = await prisma.user.create({
      data: {
        fullName: 'M10 Student',
        email: studentEmail,
        passwordHash: hash,
        role: 'STUDENT',
        studentProfile: { create: { internshipStatus: 'ACTIVE' } },
      },
    });
    adminId = admin.id;
    studentId = student.id;

    const track = await prisma.internshipTrack.create({
      data: { name: `M10 Track ${Date.now()}`, description: 'Security test track' },
    });
    trackId = track.id;

    await prisma.studentTrackAssignment.create({
      data: { studentId, trackId, assignedBy: adminId, isCurrent: true },
    });

    const course = await prisma.course.create({
      data: {
        trackId,
        title: `M10 Course ${Date.now()}`,
        description: 'Security test course',
        status: 'PUBLISHED',
      },
    });
    courseId = course.id;

    const task = await prisma.assignment.create({
      data: {
        courseId,
        title: 'M10 File Upload Test',
        description: 'Upload PDF deliverable',
        submissionType: 'FILE',
        status: 'PUBLISHED',
      },
    });
    assignmentId = task.id;

    await studentAgent.post('/api/auth/login').send({ email: studentEmail, password });
  });

  afterAll(async () => {
    if (assignmentId) await prisma.assignment.deleteMany({ where: { id: assignmentId } });
    if (courseId) await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.studentTrackAssignment.deleteMany({ where: { trackId } });
    if (trackId) await prisma.internshipTrack.deleteMany({ where: { id: trackId } });
    await prisma.user.deleteMany({
      where: { id: { in: [adminId, studentId].filter(Boolean) } },
    });
  });

  it('verifies /api/health database check and rejects spoofed PDF magic bytes', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');
    expect(healthRes.body.database).toBe('connected');

    // Attempt to upload plain text disguised as .pdf
    const spoofedRes = await studentAgent
      .post(`/api/learning/assignments/${assignmentId}/submissions`)
      .attach('files', Buffer.from('not a real pdf binary'), {
        filename: 'spoofed.pdf',
        contentType: 'application/pdf',
      });

    expect(spoofedRes.status).toBe(400);
    expect(spoofedRes.body.code).toBe('INVALID_FILE_CONTENT');
  });
});
