# SR Learn — Phase 2: Cloudflare R2 Storage Integration Report

## 1. Files Created and Modified

### Created
- `apps/api/src/services/r2Client.ts` — Shared Cloudflare R2 S3-compatible client factory (`getR2Client`, `getR2Endpoint`, `getR2BucketName`) and `streamToBuffer` helper.
- `apps/api/tests/r2-storage.test.ts` — Integration tests for direct-to-R2 assignment uploads, presigned URL generation, server-side object/signature validation, download authorization, certificate R2 storage, and revoked certificate download blocking (using mocked R2 `S3Client`).
- `docs/VERCEL_PHASE_2_REPORT.md` — This Phase 2 completion report.

### Modified
- `apps/api/package.json` — Added `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`.
- `apps/api/src/config/env.ts` — Added `STORAGE_PROVIDER` (`local` | `r2`, defaulting to `local`) and Cloudflare R2 environment variables with `superRefine` validation when `STORAGE_PROVIDER=r2`.
- `apps/api/.env.example` — Documented `STORAGE_PROVIDER`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`, and `R2_REGION` with safe placeholder values.
- `apps/api/src/services/storage.service.ts` — Extended `StorageProvider` with `R2StorageProvider` (presigned PUT/GET URLs, `HeadObject`, range reads, `PutObject`, `DeleteObject`) alongside `LocalDiskStorageProvider`, plus exported `validateSubmissionFileSpec`, `validateFileContent`, `sanitizeFileName`, and `buildSafeContentDisposition`.
- `apps/api/src/services/certificateStorage.service.ts` — Extended `CertificateStorageProvider` with `R2CertificateStorageProvider` (storing/reading/deleting PDFs under `certificates/<key>` and generating short-lived presigned download URLs) alongside `LocalDiskCertificateStorageProvider`.
- `apps/api/src/modules/learning/assignmentLearning.service.ts` — Added `authorizeStudentAssignmentUploads`, `completeStudentAssignmentUploads`, and R2 presigned download support in `getSubmissionFileForStudent`.
- `apps/api/src/modules/learning/learning.controller.ts` — Added `authorizeAssignmentUploadsHandler`, `completeAssignmentUploadsHandler`, and R2 presigned download JSON responses in `downloadStudentFileHandler` and `downloadStudentCertificateHandler`.
- `apps/api/src/modules/learning/learning.routes.ts` — Registered `POST /api/learning/assignments/:id/uploads/authorize` and `POST /api/learning/assignments/:id/uploads/complete`.
- `apps/api/src/modules/tasks/tasks.service.ts` & `apps/api/src/modules/tasks/tasks.controller.ts` — Added R2 presigned download URL support to `getSubmissionFileForAdmin` / `downloadTaskFileHandler`.
- `apps/api/src/modules/certificates/certificates.service.ts` & `apps/api/src/modules/certificates/certificates.controller.ts` — Blocked downloads of `REVOKED` certificates (`403 CERTIFICATE_REVOKED`) and added R2 presigned download URL support in `getCertificatePdfDownload` / `downloadAdminCertificateHandler`.

---

## 2. Storage Architecture

- **Provider Abstraction**: `StorageProvider` (`storage.service.ts`) and `CertificateStorageProvider` (`certificateStorage.service.ts`) decouple controllers and domain services from the underlying storage backend.
- **Environment Selection**: `STORAGE_PROVIDER=local` (default) uses `LocalDiskStorageProvider` / `LocalDiskCertificateStorageProvider` so local development and existing tests work without R2 credentials. `STORAGE_PROVIDER=r2` selects `R2StorageProvider` / `R2CertificateStorageProvider` backed by `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`.
- **Database Schema**: No Prisma schema changes or migrations were required; existing `SubmissionFile.storageKey` and `Certificate.pdfStorageKey` columns store the server-controlled object keys.

---

## 3. Upload and Download Lifecycle

### Assignment Direct-to-R2 Upload Lifecycle
1. **Authorize (`POST /api/learning/assignments/:id/uploads/authorize`)**:
   - Authenticates student and validates track/course/module/lesson assignment access, deadline, and resubmission/max-submission limits.
   - Validates file count (max 5), file size (1–10 MB), allowed extension, and MIME type.
   - Generates random server-controlled keys (`submissions/<studentId>/<assignmentId>/<uuid><ext>`), issues short-lived presigned PUT URLs (300s), and returns a signed `uploadToken` (HMAC-JWT, 10m expiry) without exposing bucket names, credentials, or internal object keys.
2. **Direct Browser Upload**: Browser uploads directly to R2 using the presigned PUT URL so Vercel API requests never carry large file payloads.
3. **Complete & Verify (`POST /api/learning/assignments/:id/uploads/complete`)**:
   - Verifies the `uploadToken` signature, expiry, `studentId`, and `assignmentId`.
   - Verifies each object in R2 via `HeadObjectCommand` (existence, size > 0 and ≤ 10 MB, MIME type) and validates file signatures (`%PDF-`, PNG, JPEG, ZIP via byte-range `GetObjectCommand`, or full content for JSON/text/CSV/Markdown).
   - Deletes invalid objects immediately and rejects the request if any check fails.
   - Creates `AssignmentSubmission` and `SubmissionFile` records in a `Serializable` Prisma transaction only after all files pass verification; cleans up objects if the transaction fails.

### Authorized Downloads
- **Submission Files**: `GET /api/learning/files/:fileId` (student owner only) and `GET /api/tasks/files/:fileId` (admin only) stream files in `local` mode and return `{ downloadUrl, fileName, expiresInSeconds }` (120s presigned GET URL with `ResponseContentDisposition: attachment; filename="..."`) in `r2` mode.
- **Certificates**: `GET /api/learning/certificates/:id/download` and `GET /api/certificates/:id/download` enforce role/ownership and block `REVOKED` certificates (`403 CERTIFICATE_REVOKED`), returning a short-lived presigned GET URL in `r2` mode.

---

## 4. Security Validation

- Client-supplied object keys are never accepted; keys are generated server-side and bound inside the signed `uploadToken`.
- Existing 10 MB per-file and 5-file per-submission limits, allowed extensions, MIME-to-extension matching, and magic-byte/content checks are enforced both at authorization and on the actual R2 object before acceptance.
- Invalid or failed uploads are cleaned up via `DeleteObjectCommand`.
- `ResponseContentDisposition` filenames are sanitized (`sanitizeFileName` / `buildSafeContentDisposition`) and `X-Content-Type-Options: nosniff` is set on download responses.
- Private R2 bucket URLs, bucket names, and credentials are never exposed.

---

## 5. Certificate Storage Changes

- `generateCertificatePdfBuffer` generates PDFs in memory (`Buffer`), requiring no persistent local disk.
- `certificateStorageService.savePdf` uploads the buffer directly to R2 (`certificates/<uuid>.pdf` with `ContentType: application/pdf`) when `STORAGE_PROVIDER=r2`.
- Issuance, revocation, reissue, and QR verification URLs are preserved.
- Revoked certificates are explicitly blocked from download (`403 CERTIFICATE_REVOKED`).

---

## 6. Environment Variables

Documented in `apps/api/.env.example`:
- `STORAGE_PROVIDER` (`"local"` or `"r2"`)
- `R2_ACCOUNT_ID`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `R2_BUCKET_NAME`
- `R2_ENDPOINT`
- `R2_REGION` (`"auto"`)

---

## 7. Test Results

- `pnpm build`: **Passed** (`@sr-learn/shared`, `@sr-learn/api`, `@sr-learn/web`).
- `pnpm typecheck`: **Passed** (`packages/shared`, `apps/api`, `apps/web`).
- `pnpm lint`: **Passed** (`eslint .`, 0 errors).
- `pnpm test`: **Passed** — **13 test files passed, 27 tests passed** (including all new mocked R2 upload/download/certificate/revocation tests in `apps/api/tests/r2-storage.test.ts` and all existing local storage tests).

---

## 8. Remaining Deployment Blockers & Manual Cloudflare Configuration

1. **Manual Cloudflare R2 Setup**:
   - Create a private Cloudflare R2 bucket (e.g., `sr-learn-storage`).
   - Generate an R2 API token with Object Read & Write permissions scoped to that bucket.
   - Configure a CORS policy on the R2 bucket allowing `PUT` and `GET` from the deployed frontend origin(s) (`CORS_ORIGINS`), exposing `ETag` and allowing `Content-Type` header.
   - Optionally configure a lifecycle rule on `submissions/` or unreferenced prefixes if desired for orphan cleanup.
2. **Vercel Environment Variables**: Set `STORAGE_PROVIDER=r2` and all `R2_*` variables, `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, and `CORS_ORIGINS` in Vercel.
3. **Frontend Direct-to-R2 Wiring**: Update the student assignment upload UI when ready to call `/uploads/authorize` -> `PUT` to R2 -> `/uploads/complete` (kept untouched in Phase 2 per constraint not to change frontend design).
4. **Distributed Rate Limiting & Cross-Origin Cookie Policy**: Still pending for production hardening before final go-live.
