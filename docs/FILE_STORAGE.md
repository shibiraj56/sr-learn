# SR Learn — Persistent File Storage

**Storage Locations:**

- Assignment submission files: `apps/api/storage/submissions/` (`storage.service.ts`)
- Generated certificate PDFs: `apps/api/storage/certificates/` (`certificateStorage.service.ts`)

---

## 1. Architecture & Security

- Both storage services implement clean provider interfaces (`StorageProvider`, `CertificateStorageProvider`) using `LocalDiskStorageProvider` / `LocalDiskCertificateStorageProvider`.
- Files are stored **outside the public web root** using UUID-based `storageKey`s.
- Path traversal is blocked using `path.basename` + prefix containment (`resolved.startsWith(ROOT + path.sep)`).
- Downloads are served exclusively through authenticated Express endpoints with RBAC ownership checks and `X-Content-Type-Options: nosniff`.

## 2. Validation Rules

- Assignment uploads: max 10 MB per file, max 5 files per submission, extension + MIME allowlist + magic-byte content signature validation.
- Certificate PDFs: generated server-side via `pdfkit` + `qrcode` and written atomically to disk.

## 3. Persistence Across Deployments

- **VPS / Docker Deployment:** Mount a persistent host volume to `/app/apps/api/storage` so uploaded submissions and certificate PDFs survive container rebuilds and restarts.
- **Future Object Storage Migration:** Implement `StorageProvider` / `CertificateStorageProvider` backed by S3-compatible storage (e.g., AWS S3, Cloudflare R2, MinIO) without changing any controller or business logic.

## 4. Storage Backup & Restore

```bash
# Daily incremental sync / archive of storage directory
tar -czf srlearn_storage_$(date +%F).tar.gz -C /var/lib/sr-learn storage
```

Restore by extracting the archive into the mounted `/app/apps/api/storage` directory before starting the API service.

## 5. Google Drive Video Sharing & Embed Controls

- When embedding Google Drive training videos (`GoogleDrivePlayer.tsx`), SR Learn places a top-right click-interception overlay (`bg-zinc-950`) over Drive's Pop-out control to keep students inside the LMS. This is a UI/interaction-level workaround and **not** DRM or guaranteed protection against source extraction or screen recording.
- **Recommended Google Drive Setting:** In Google Drive's **Share → Settings (gear icon)** dialog for each training video, disable **"Viewers and commenters can see the option to download, print, and copy"**.
