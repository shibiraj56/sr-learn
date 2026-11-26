import { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

const TEST_PREFIX = `test-${Date.now()}`;
const ADMIN_EMAIL = `${TEST_PREFIX}-admin@srcodelabs.local`;
const ADMIN_PASSWORD = 'AdminPassword123!';
const STUDENT_EMAIL = `${TEST_PREFIX}-student@srcodelabs.local`;
const STUDENT_PASSWORD = 'StudentPassword123!';
const CREATED_STUDENT_EMAIL = `${TEST_PREFIX}-created@srcodelabs.local`;
const TRACK_NAME = `${TEST_PREFIX}-Full-Stack Track`;
const SECOND_TRACK_NAME = `${TEST_PREFIX}-AI Engineering Track`;

let adminId: string;
let studentId: string;
let trackId: string;
let secondTrackId: string | null = null;
let createdStudentId: string | null = null;

describe('SR Learn Milestone 1 API — Auth, RBAC, Students, Tracks & Security', () => {
  beforeAll(async () => {
    const [adminHash, studentHash] = await Promise.all([
      hashPassword(ADMIN_PASSWORD),
      hashPassword(STUDENT_PASSWORD),
    ]);

    const admin = await prisma.user.create({
      data: {
        fullName: 'Test Admin',
        email: ADMIN_EMAIL,
        passwordHash: adminHash,
        role: Role.ADMIN,
        isActive: true,
      },
    });
    adminId = admin.id;

    const track = await prisma.internshipTrack.create({
      data: {
        name: TRACK_NAME,
        description: 'Full-stack TypeScript, React, Node.js, and PostgreSQL internship track.',
        isActive: true,
      },
    });
    trackId = track.id;

    const student = await prisma.user.create({
      data: {
        fullName: 'Test Student',
        email: STUDENT_EMAIL,
        passwordHash: studentHash,
        role: Role.STUDENT,
        isActive: true,
        studentProfile: {
          create: {
            collegeName: 'SR Engineering College',
            department: 'Computer Science',
            graduationYear: 2026,
          },
        },
        trackAssignments: {
          create: {
            trackId,
            assignedBy: adminId,
            isCurrent: true,
          },
        },
      },
    });
    studentId = student.id;
  });

  afterAll(async () => {
    const studentIds = [studentId, createdStudentId].filter((id): id is string => Boolean(id));
    const trackIds = [trackId, secondTrackId].filter((id): id is string => Boolean(id));
    const userIds = [adminId, ...studentIds].filter((id): id is string => Boolean(id));

    await prisma.studentTrackAssignment.deleteMany({
      where: {
        OR: [
          ...(studentIds.length > 0 ? [{ studentId: { in: studentIds } }] : []),
          ...(trackIds.length > 0 ? [{ trackId: { in: trackIds } }] : []),
        ],
      },
    });
    if (trackIds.length > 0) {
      await prisma.internshipBatch.deleteMany({
        where: { trackId: { in: trackIds } },
      });
    }
    if (userIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: userIds } },
      });
    }
    if (trackIds.length > 0) {
      await prisma.internshipTrack.deleteMany({
        where: { id: { in: trackIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests to protected routes', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/students')).status).toBe(401);
    expect((await request(app).get('/api/tracks')).status).toBe(401);
    expect((await request(app).get('/api/dashboard/admin')).status).toBe(401);
    expect((await request(app).get('/api/dashboard/student')).status).toBe(401);
  });

  it('rejects missing credentials, invalid email format, unknown email, and incorrect password', async () => {
    const missingRes = await request(app).post('/api/auth/login').send({});
    expect(missingRes.status).toBe(400);
    expect(missingRes.body.code).toBe('VALIDATION_ERROR');

    const badEmailRes = await request(app).post('/api/auth/login').send({
      email: 'not-an-email',
      password: 'SomePassword123!',
    });
    expect(badEmailRes.status).toBe(400);

    const unknownEmailRes = await request(app).post('/api/auth/login').send({
      email: 'unknown@srcodelabs.local',
      password: ADMIN_PASSWORD,
    });
    expect(unknownEmailRes.status).toBe(401);
    expect(unknownEmailRes.body.code).toBe('INVALID_CREDENTIALS');

    const wrongPassRes = await request(app).post('/api/auth/login').send({
      email: ADMIN_EMAIL,
      password: 'WrongPassword!',
    });
    expect(wrongPassRes.status).toBe(401);
    expect(wrongPassRes.body.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPassRes.headers['set-cookie']).toBeUndefined();
  });

  it('rejects expired and tampered JWT cookies', async () => {
    const expiredToken = jwt.sign(
      { sub: adminId, role: 'ADMIN', email: ADMIN_EMAIL },
      env.JWT_SECRET,
      { expiresIn: -10 },
    );
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`${env.COOKIE_NAME}=${expiredToken}`]);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.code).toBe('TOKEN_INVALID');

    const tamperedRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`${env.COOKIE_NAME}=invalid.jwt.token`]);
    expect(tamperedRes.status).toBe(401);
    expect(tamperedRes.body.code).toBe('TOKEN_INVALID');
  });

  it('allows admin login with secure HTTP-only cookie, enforces admin-only access, and blocks admin from student-only dashboard', async () => {
    const agent = request.agent(app);

    const loginRes = await agent.post('/api/auth/login').send({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe(ADMIN_EMAIL);
    expect(loginRes.body.user.role).toBe('ADMIN');
    expect(loginRes.body.user.passwordHash).toBeUndefined();

    const cookies = loginRes.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('SameSite=Lax');

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.id).toBe(adminId);

    const adminDashRes = await agent.get('/api/dashboard/admin');
    expect(adminDashRes.status).toBe(200);
    expect(adminDashRes.body.stats.totalStudents).toBeGreaterThanOrEqual(1);

    // Admin cannot access student-only dashboard endpoint
    const studentDashRes = await agent.get('/api/dashboard/student');
    expect(studentDashRes.status).toBe(403);
  });

  it('allows student login and restricts student from admin-only routes', async () => {
    const studentAgent = request.agent(app);

    const loginRes = await studentAgent.post('/api/auth/login').send({
      email: STUDENT_EMAIL,
      password: STUDENT_PASSWORD,
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('STUDENT');
    expect(loginRes.body.user.passwordHash).toBeUndefined();

    const dashRes = await studentAgent.get('/api/dashboard/student');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.student.id).toBe(studentId);
    expect(dashRes.body.student.passwordHash).toBeUndefined();
    expect(dashRes.body.assignedTrack.track.id).toBe(trackId);

    // Student cannot access admin routes or create/modify students or tracks
    expect((await studentAgent.get('/api/students')).status).toBe(403);
    expect(
      (
        await studentAgent.post('/api/students').send({
          fullName: 'Unauthorized Attempt',
          email: 'unauth@srcodelabs.local',
          password: 'Password123!',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await studentAgent.patch(`/api/students/${studentId}`).send({
          fullName: 'Self Edit Blocked',
        })
      ).status,
    ).toBe(403);
    expect((await studentAgent.get('/api/tracks')).status).toBe(403);
    expect(
      (
        await studentAgent.post('/api/tracks').send({
          name: 'Unauthorized Track',
          description: 'Students cannot create tracks',
        })
      ).status,
    ).toBe(403);
    expect((await studentAgent.get('/api/dashboard/admin')).status).toBe(403);
  });

  it('allows admin to create tracks, create/update/deactivate students, reject duplicate emails, and verify DB relationships', async () => {
    const adminAgent = request.agent(app);
    await adminAgent.post('/api/auth/login').send({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });

    // Create second track
    const createTrackRes = await adminAgent.post('/api/tracks').send({
      name: SECOND_TRACK_NAME,
      description: 'Applied LLM systems and backend engineering track.',
      isActive: true,
    });
    expect(createTrackRes.status).toBe(201);
    secondTrackId = createTrackRes.body.track.id;

    // Duplicate track name rejected
    const dupTrackRes = await adminAgent.post('/api/tracks').send({
      name: SECOND_TRACK_NAME,
      description: 'Duplicate track name should fail.',
    });
    expect(dupTrackRes.status).toBe(409);

    // Create student
    const createRes = await adminAgent.post('/api/students').send({
      fullName: 'Created Student',
      email: CREATED_STUDENT_EMAIL,
      password: 'CreatedPass123!',
      phone: '+91 9876543210',
      collegeName: 'Anna University',
      department: 'IT',
      graduationYear: 2026,
      trackId,
    });

    expect(createRes.status).toBe(201);
    expect(createRes.body.student.email).toBe(CREATED_STUDENT_EMAIL);
    expect(createRes.body.student.passwordHash).toBeUndefined();
    expect(createRes.body.student.studentProfile.collegeName).toBe('Anna University');
    expect(createRes.body.student.trackAssignment.track.id).toBe(trackId);
    expect(createRes.body.student.trackAssignment.assignedBy).toBe(adminId);

    createdStudentId = createRes.body.student.id;

    // Duplicate student email rejected
    const dupEmailRes = await adminAgent.post('/api/students').send({
      fullName: 'Duplicate Student',
      email: CREATED_STUDENT_EMAIL,
      password: 'Password123!',
    });
    expect(dupEmailRes.status).toBe(409);

    // Update student details and reassign track
    const updateRes = await adminAgent.patch(`/api/students/${createdStudentId}`).send({
      fullName: 'Updated Student Name',
      department: 'AI & Data Science',
      trackId: secondTrackId,
    });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.student.fullName).toBe('Updated Student Name');
    expect(updateRes.body.student.passwordHash).toBeUndefined();
    expect(updateRes.body.student.studentProfile.department).toBe('AI & Data Science');
    expect(updateRes.body.student.trackAssignment.track.id).toBe(secondTrackId);

    // Deactivate student and verify login is blocked
    const deactivateRes = await adminAgent
      .patch(`/api/students/${createdStudentId}/status`)
      .send({ isActive: false });
    expect(deactivateRes.status).toBe(200);
    expect(deactivateRes.body.student.isActive).toBe(false);

    const deactivatedLoginRes = await request(app).post('/api/auth/login').send({
      email: CREATED_STUDENT_EMAIL,
      password: 'CreatedPass123!',
    });
    expect(deactivatedLoginRes.status).toBe(403);
    expect(deactivatedLoginRes.body.code).toBe('ACCOUNT_INACTIVE');

    // Reactivate student
    const reactivateRes = await adminAgent
      .patch(`/api/students/${createdStudentId}/status`)
      .send({ isActive: true });
    expect(reactivateRes.status).toBe(200);
    expect(reactivateRes.body.student.isActive).toBe(true);

    // Verify DB relationships directly via Prisma
    const dbStudent = await prisma.user.findUnique({
      where: { id: createdStudentId! },
      include: {
        studentProfile: true,
        trackAssignments: { where: { isCurrent: true }, include: { track: true } },
      },
    });

    expect(dbStudent).not.toBeNull();
    expect(dbStudent?.studentProfile?.department).toBe('AI & Data Science');
    expect(dbStudent?.trackAssignments[0]?.track.name).toBe(SECOND_TRACK_NAME);
  });

  it('clears the auth cookie on logout and blocks subsequent protected calls', async () => {
    const agent = request.agent(app);

    await agent.post('/api/auth/login').send({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });

    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await agent.post('/api/auth/logout')).status).toBe(200);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('supports Milestone 2 track updates/status, assignment history, batches, date validation, and dashboard stats', async () => {
    const adminAgent = request.agent(app);
    await adminAgent.post('/api/auth/login').send({
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
    });

    // Reject invalid internship date range (endDate < startDate)
    const badDatesRes = await adminAgent.post('/api/students').send({
      fullName: 'Bad Dates Student',
      email: `${TEST_PREFIX}-baddates@srcodelabs.local`,
      password: 'Password123!',
      internshipStartDate: '2026-12-10',
      internshipEndDate: '2026-12-01',
    });
    expect(badDatesRes.status).toBe(400);

    // Update track & toggle track status
    const updateTrackRes = await adminAgent.patch(`/api/tracks/${trackId}`).send({
      recommendedDurationWeeks: 8,
      description: 'Updated Full-Stack Track description',
    });
    expect(updateTrackRes.status).toBe(200);
    expect(updateTrackRes.body.track.recommendedDurationWeeks).toBe(8);

    const deactivateTrackRes = await adminAgent
      .patch(`/api/tracks/${trackId}/status`)
      .send({ isActive: false });
    expect(deactivateTrackRes.status).toBe(200);
    expect(deactivateTrackRes.body.track.isActive).toBe(false);

    const reactivateTrackRes = await adminAgent
      .patch(`/api/tracks/${trackId}/status`)
      .send({ isActive: true });
    expect(reactivateTrackRes.status).toBe(200);
    expect(reactivateTrackRes.body.track.isActive).toBe(true);

    // Create batch and reject duplicate batch code
    const batchCode = `B-${Date.now()}`;
    const createBatchRes = await adminAgent.post('/api/batches').send({
      code: batchCode,
      name: 'Cohort Alpha',
      trackId,
      startDate: '2026-11-01',
      endDate: '2026-12-15',
    });
    expect(createBatchRes.status).toBe(201);
    const batchId = createBatchRes.body.batch.id as string;

    const dupBatchRes = await adminAgent.post('/api/batches').send({
      code: batchCode,
      name: 'Duplicate Code',
      trackId,
      startDate: '2026-11-01',
      endDate: '2026-12-15',
    });
    expect(dupBatchRes.status).toBe(409);

    // Reassign student via /api/assignments and verify history is preserved
    const assignRes = await adminAgent.post('/api/assignments').send({
      studentId,
      trackId,
      batchId,
      notes: 'Moved into Cohort Alpha',
    });
    expect(assignRes.status).toBe(201);
    expect(assignRes.body.assignment.isCurrent).toBe(true);
    expect(assignRes.body.assignment.batchId).toBe(batchId);

    const historyRes = await adminAgent.get(`/api/assignments?studentId=${studentId}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.assignments.length).toBeGreaterThanOrEqual(2);
    expect(
      historyRes.body.assignments.filter((a: { isCurrent: boolean }) => a.isCurrent).length,
    ).toBe(1);
    expect(historyRes.body.assignments.some((a: { isCurrent: boolean }) => !a.isCurrent)).toBe(
      true,
    );

    // Track details lists assigned students
    const trackDetailRes = await adminAgent.get(`/api/tracks/${trackId}`);
    expect(trackDetailRes.status).toBe(200);
    expect(
      trackDetailRes.body.assignedStudents.some((s: { id: string }) => s.id === studentId),
    ).toBe(true);

    // Admin dashboard includes Milestone 2 stats, distribution, and recent assignments
    const adminDashRes = await adminAgent.get('/api/dashboard/admin');
    expect(adminDashRes.status).toBe(200);
    expect(typeof adminDashRes.body.stats.upcomingInternships).toBe('number');
    expect(typeof adminDashRes.body.stats.activeInternships).toBe('number');
    expect(typeof adminDashRes.body.stats.completedInternships).toBe('number');
    expect(Array.isArray(adminDashRes.body.trackDistribution)).toBe(true);
    expect(Array.isArray(adminDashRes.body.recentAssignments)).toBe(true);

    // Student cannot access /api/assignments or /api/batches and sees assignedBatch on own dashboard
    const studentAgent = request.agent(app);
    await studentAgent.post('/api/auth/login').send({
      email: STUDENT_EMAIL,
      password: STUDENT_PASSWORD,
    });
    expect((await studentAgent.get('/api/assignments')).status).toBe(403);
    expect((await studentAgent.post('/api/assignments').send({ studentId, trackId })).status).toBe(
      403,
    );
    expect((await studentAgent.get('/api/batches')).status).toBe(403);

    const studentDashRes = await studentAgent.get('/api/dashboard/student');
    expect(studentDashRes.status).toBe(200);
    expect(studentDashRes.body.assignedBatch.id).toBe(batchId);
  });
});
