import { S3Client } from '@aws-sdk/client-s3';
import {
  AssignmentStatus,
  CertificateStatus,
  CompletionStatus,
  CourseStatus,
  Role,
  SubmissionType,
} from '@prisma/client';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import {
  R2CertificateStorageProvider,
  setCertificateStorageProviderForTests,
} from '../src/services/certificateStorage.service.js';
import {
  R2StorageProvider,
  setSubmissionStorageProviderForTests,
} from '../src/services/storage.service.js';
import { hashPassword } from '../src/utils/password.js';

const app = createApp();

interface MockStoredObject {
  body: Buffer;
  contentType: string;
}

function createMockS3Client(objects: Map<string, MockStoredObject>): S3Client {
  const client = new S3Client({
    region: 'auto',
    endpoint: 'https://mock-account.r2.cloudflarestorage.com',
    credentials: {
      accessKeyId: 'mock-access-key',
      secretAccessKey: 'mock-secret-key',
    },
  });

  client.send = (async (command: {
    constructor: { name: string };
    input: Record<string, unknown>;
  }) => {
    const name = command.constructor.name;
    const key = String(command.input.Key ?? '');

    if (name === 'PutObjectCommand') {
      const body = Buffer.isBuffer(command.input.Body)
        ? command.input.Body
        : Buffer.from(String(command.input.Body ?? ''));
      objects.set(key, {
        body,
        contentType: String(command.input.ContentType ?? 'application/octet-stream'),
      });
      return {};
    }

    if (name === 'HeadObjectCommand') {
      const obj = objects.get(key);
      if (!obj) {
        const err = new Error('NotFound') as Error & { name: string };
        err.name = 'NotFound';
        throw err;
      }
      return {
        ContentLength: obj.body.length,
        ContentType: obj.contentType,
      };
    }

    if (name === 'GetObjectCommand') {
      const obj = objects.get(key);
      if (!obj) {
        const err = new Error('NoSuchKey') as Error & { name: string };
        err.name = 'NoSuchKey';
        throw err;
      }
      const range = typeof command.input.Range === 'string' ? command.input.Range : null;
      let slice = obj.body;
      if (range && range.startsWith('bytes=')) {
        const [startStr, endStr] = range.replace('bytes=', '').split('-');
        const start = Number(startStr);
        const end = Number(endStr);
        slice = obj.body.subarray(start, end + 1);
      }
      return {
        Body: {
          transformToByteArray: async () => new Uint8Array(slice),
        },
        ContentLength: slice.length,
        ContentType: obj.contentType,
      };
    }

    if (name === 'DeleteObjectCommand') {
      objects.delete(key);
      return {};
    }

    throw new Error(`Unexpected S3 command: ${name}`);
  }) as unknown as S3Client['send'];

  return client;
}

const PREFIX = `r2test-${Date.now()}`;
const ADMIN_EMAIL = `${PREFIX}-admin@srcodelabs.local`;
const STUDENT1_EMAIL = `${PREFIX}-s1@srcodelabs.local`;
const STUDENT2_EMAIL = `${PREFIX}-s2@srcodelabs.local`;
const PASSWORD = 'TestPassword123!';

let adminId: string;
let student1Id: string;
let student2Id: string;
let track1Id: string;
let track2Id: string;
let course1Id: string;
let assignment1Id: string;
let completionId: string;

describe('SR Learn Phase 2 — Cloudflare R2 Storage Integration', () => {
  const mockObjects = new Map<string, MockStoredObject>();
  const mockS3 = createMockS3Client(mockObjects);

  beforeAll(async () => {
    const passwordHash = await hashPassword(PASSWORD);

    const [admin, s1, s2, t1, t2] = await Promise.all([
      prisma.user.create({
        data: { fullName: 'R2 Admin', email: ADMIN_EMAIL, passwordHash, role: Role.ADMIN },
      }),
      prisma.user.create({
        data: { fullName: 'R2 Student One', email: STUDENT1_EMAIL, passwordHash, role: Role.STUDENT },
      }),
      prisma.user.create({
        data: { fullName: 'R2 Student Two', email: STUDENT2_EMAIL, passwordHash, role: Role.STUDENT },
      }),
      prisma.internshipTrack.create({
        data: { name: `${PREFIX}-Track-1`, description: 'Track 1', isActive: true },
      }),
      prisma.internshipTrack.create({
        data: { name: `${PREFIX}-Track-2`, description: 'Track 2', isActive: true },
      }),
    ]);

    adminId = admin.id;
    student1Id = s1.id;
    student2Id = s2.id;
    track1Id = t1.id;
    track2Id = t2.id;

    const [ta1] = await Promise.all([
      prisma.studentTrackAssignment.create({
        data: { studentId: student1Id, trackId: track1Id, assignedBy: adminId, isCurrent: true },
      }),
      prisma.studentTrackAssignment.create({
        data: { studentId: student2Id, trackId: track2Id, assignedBy: adminId, isCurrent: true },
      }),
    ]);

    const course = await prisma.course.create({
      data: {
        trackId: track1Id,
        title: `${PREFIX}-Course`,
        description: 'Course description',
        status: CourseStatus.PUBLISHED,
      },
    });
    course1Id = course.id;

    const assignment = await prisma.assignment.create({
      data: {
        courseId: course1Id,
        title: `${PREFIX}-Assignment`,
        description: 'Upload a PDF report',
        instructions: 'Upload PDF',
        submissionType: SubmissionType.FILE,
        status: AssignmentStatus.PUBLISHED,
        allowResubmission: true,
        maxSubmissions: 5,
      },
    });
    assignment1Id = assignment.id;

    const completion = await prisma.internshipCompletion.create({
      data: {
        studentId: student1Id,
        trackId: track1Id,
        trackAssignmentId: ta1.id,
        status: CompletionStatus.APPROVED,
        evaluationSnapshot: {},
        reviewedById: adminId,
        reviewedAt: new Date(),
        completionDate: new Date(),
      },
    });
    completionId = completion.id;
  });

  afterEach(() => {
    setSubmissionStorageProviderForTests(undefined);
    setCertificateStorageProviderForTests(undefined);
    mockObjects.clear();
  });

  afterAll(async () => {
    setSubmissionStorageProviderForTests(undefined);
    setCertificateStorageProviderForTests(undefined);
    await prisma.internshipCompletion.deleteMany({ where: { id: completionId } });
    await prisma.assignment.deleteMany({ where: { id: assignment1Id } });
    await prisma.course.deleteMany({ where: { id: course1Id } });
    await prisma.studentTrackAssignment.deleteMany({
      where: { studentId: { in: [student1Id, student2Id] } },
    });
    await prisma.internshipTrack.deleteMany({ where: { id: { in: [track1Id, track2Id] } } });
    await prisma.auditLog.deleteMany({ where: { actorId: adminId } });
    await prisma.user.deleteMany({ where: { id: { in: [adminId, student1Id, student2Id] } } });
  });

  it('authorizes, validates, completes, and downloads direct-to-R2 assignment uploads with security checks', async () => {
    setSubmissionStorageProviderForTests(new R2StorageProvider(() => mockS3, () => 'sr-learn-test'));

    const adminAgent = request.agent(app);
    const s1Agent = request.agent(app);
    const s2Agent = request.agent(app);

    await adminAgent.post('/api/auth/login').send({ email: ADMIN_EMAIL, password: PASSWORD });
    await s1Agent.post('/api/auth/login').send({ email: STUDENT1_EMAIL, password: PASSWORD });
    await s2Agent.post('/api/auth/login').send({ email: STUDENT2_EMAIL, password: PASSWORD });

    // 1. Unauthorized student (different track) cannot authorize upload
    const wrongTrackAuth = await s2Agent
      .post(`/api/learning/assignments/${assignment1Id}/uploads/authorize`)
      .send({
        files: [{ fileName: 'report.pdf', fileType: 'application/pdf', fileSize: 1024 }],
      });
    expect(wrongTrackAuth.status).toBe(404);

    // 2. Enforces 5-file and 10 MB limits
    const tooManyFiles = await s1Agent
      .post(`/api/learning/assignments/${assignment1Id}/uploads/authorize`)
      .send({
        files: Array.from({ length: 6 }, (_, i) => ({
          fileName: `f${i}.pdf`,
          fileType: 'application/pdf',
          fileSize: 512,
        })),
      });
    expect(tooManyFiles.status).toBe(400);

    const tooLargeFile = await s1Agent
      .post(`/api/learning/assignments/${assignment1Id}/uploads/authorize`)
      .send({
        files: [
          {
            fileName: 'huge.pdf',
            fileType: 'application/pdf',
            fileSize: 10 * 1024 * 1024 + 1,
          },
        ],
      });
    expect(tooLargeFile.status).toBe(400);

    // 3. Valid authorization issues presigned URL and uploadToken without exposing bucket/objectKey
    const authRes = await s1Agent
      .post(`/api/learning/assignments/${assignment1Id}/uploads/authorize`)
      .send({
        files: [{ fileName: 'report.pdf', fileType: 'application/pdf', fileSize: 128 }],
      });
    expect(authRes.status).toBe(200);
    expect(authRes.body.uploadToken).toBeTruthy();
    expect(authRes.body.files).toHaveLength(1);
    expect(authRes.body.files[0].uploadUrl).toContain('https://');
    expect(authRes.body.files[0].objectKey).toBeUndefined();

    // Extract the server-generated key from the mock signed URL path for simulating browser PUT
    const signedUrl = new URL(authRes.body.files[0].uploadUrl as string);
    const r2Key = decodeURIComponent(signedUrl.pathname.replace(/^\/sr-learn-test\//, '').replace(/^\//, ''));

    // 4. Completing before uploading fails with UPLOAD_NOT_FOUND
    const missingObjRes = await s1Agent
      .post(`/api/learning/assignments/${assignment1Id}/uploads/complete`)
      .send({ uploadToken: authRes.body.uploadToken });
    expect(missingObjRes.status).toBe(400);
    expect(missingObjRes.body.code).toBe('UPLOAD_NOT_FOUND');

    // 5. Invalid file signature in R2 is rejected and cleaned up
    mockObjects.set(r2Key, {
      body: Buffer.from('NOT_A_REAL_PDF_FILE'),
      contentType: 'application/pdf',
    });
    const badSigRes = await s1Agent
      .post(`/api/learning/assignments/${assignment1Id}/uploads/complete`)
      .send({ uploadToken: authRes.body.uploadToken });
    expect(badSigRes.status).toBe(400);
    expect(badSigRes.body.code).toBe('INVALID_FILE_CONTENT');
    expect(mockObjects.has(r2Key)).toBe(false);

    // 6. Another student cannot use Student 1's uploadToken
    mockObjects.set(r2Key, {
      body: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'),
      contentType: 'application/pdf',
    });
    const stolenTokenRes = await s2Agent
      .post(`/api/learning/assignments/${assignment1Id}/uploads/complete`)
      .send({ uploadToken: authRes.body.uploadToken });
    expect(stolenTokenRes.status).toBe(403);

    // 7. Valid completion succeeds and stores SubmissionFile
    const completeRes = await s1Agent
      .post(`/api/learning/assignments/${assignment1Id}/uploads/complete`)
      .send({ uploadToken: authRes.body.uploadToken });
    expect(completeRes.status).toBe(201);
    expect(completeRes.body.submission.files).toHaveLength(1);
    const fileId = completeRes.body.submission.files[0].id as string;

    // 8. Download security: Student 2 & unauthenticated blocked; Student 1 & Admin get presigned URL
    const unauthFile = await request(app).get(`/api/learning/files/${fileId}`);
    expect(unauthFile.status).toBe(401);

    const s2File = await s2Agent.get(`/api/learning/files/${fileId}`);
    expect(s2File.status).toBe(404);

    const s1File = await s1Agent.get(`/api/learning/files/${fileId}`);
    expect(s1File.status).toBe(200);
    expect(s1File.body.downloadUrl).toContain('X-Amz-Signature=');
    expect(s1File.body.fileName).toBe('report.pdf');

    const adminFile = await adminAgent.get(`/api/tasks/files/${fileId}`);
    expect(adminFile.status).toBe(200);
    expect(adminFile.body.downloadUrl).toContain('X-Amz-Signature=');
  });

  it('stores certificates in R2, issues presigned download URLs, and blocks revoked certificate downloads', async () => {
    setCertificateStorageProviderForTests(
      new R2CertificateStorageProvider(() => mockS3, () => 'sr-learn-test'),
    );

    const adminAgent = request.agent(app);
    const s1Agent = request.agent(app);
    const s2Agent = request.agent(app);

    await adminAgent.post('/api/auth/login').send({ email: ADMIN_EMAIL, password: PASSWORD });
    await s1Agent.post('/api/auth/login').send({ email: STUDENT1_EMAIL, password: PASSWORD });
    await s2Agent.post('/api/auth/login').send({ email: STUDENT2_EMAIL, password: PASSWORD });

    // Issue certificate -> PDF buffer stored in mocked R2
    const issueRes = await adminAgent
      .post(`/api/completions/${completionId}/certificates/issue`)
      .send({});
    expect(issueRes.status).toBe(201);
    const certId = issueRes.body.certificate.id as string;

    const storedKeys = Array.from(mockObjects.keys());
    expect(storedKeys.some((k) => k.startsWith('certificates/') && k.endsWith('.pdf'))).toBe(true);
    const storedPdf = mockObjects.get(storedKeys[0]!);
    expect(storedPdf?.body.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Other student cannot download
    const s2CertDownload = await s2Agent.get(`/api/learning/certificates/${certId}/download`);
    expect(s2CertDownload.status).toBe(403);

    // Owner student and Admin get presigned download URL
    const s1CertDownload = await s1Agent.get(`/api/learning/certificates/${certId}/download`);
    expect(s1CertDownload.status).toBe(200);
    expect(s1CertDownload.body.downloadUrl).toContain('X-Amz-Signature=');

    const adminCertDownload = await adminAgent.get(`/api/certificates/${certId}/download`);
    expect(adminCertDownload.status).toBe(200);
    expect(adminCertDownload.body.downloadUrl).toContain('X-Amz-Signature=');

    // Revoke certificate -> downloads are blocked for both student and admin
    const revokeRes = await adminAgent
      .post(`/api/certificates/${certId}/revoke`)
      .send({ revocationReason: 'Issued in error during test' });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.certificate.status).toBe(CertificateStatus.REVOKED);

    const revokedStudentDownload = await s1Agent.get(
      `/api/learning/certificates/${certId}/download`,
    );
    expect(revokedStudentDownload.status).toBe(403);
    expect(revokedStudentDownload.body.code).toBe('CERTIFICATE_REVOKED');

    const revokedAdminDownload = await adminAgent.get(`/api/certificates/${certId}/download`);
    expect(revokedAdminDownload.status).toBe(403);
    expect(revokedAdminDownload.body.code).toBe('CERTIFICATE_REVOKED');
  });
});
