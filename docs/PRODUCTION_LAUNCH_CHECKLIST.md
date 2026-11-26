# SR Learn — Production Launch Checklist & Onboarding Guide

## 1. Pre-Launch Technical Checklist

- [x] Milestones 1–9 implemented and verified by automated tests.
- [x] Non-destructive Prisma migrations verified (`prisma migrate deploy` ready).
- [x] PostgreSQL backup and restoration verified on isolated test DB (`srlearn_restore_test`).
- [x] File upload magic-byte + MIME validation, rate limiting, and `trust proxy` enabled.
- [x] CI/CD workflow configured in `.github/workflows/ci.yml` with manual approval gates.
- [ ] Provision production PostgreSQL 16 + Linux VPS + Vercel project (pending user approval).
- [ ] Configure DNS records (`learn.<domain>`, `api.<domain>`) and SSL certificates.
- [ ] Set production `JWT_SECRET`, `DATABASE_URL`, `CORS_ORIGINS`, and `VITE_API_BASE_URL`.
- [ ] Seed initial admin account and change default password immediately.

## 2. Admin Onboarding Guide

1. Log in at `/login` with administrator credentials.
2. Verify/configure **Internship Tracks** (`/admin/tracks`) and **Batches** (`/admin/batches`).
3. Create **Courses, Modules & Lessons** (`/admin/courses`), **Quizzes** (`/admin/quizzes`), **Assignments** (`/admin/tasks`), and **Projects** (`/admin/projects`), then publish them.
4. Enroll students via **Add Student** (`/admin/students/new`) — student onboarding is strictly admin-controlled (no self-registration).
5. Configure **Certificate Templates** (`/admin/certificates/templates`).
6. Monitor progress via **Central Analytics** (`/admin/analytics`) and **Reports** (`/admin/reports`), approve eligible completions (`/admin/completions`), and issue verifiable certificates.

## 3. Student Onboarding Guide

1. Receive credentials from SR CODE LABS administrator and log in at `/login`.
2. Review assigned track/batch under **My Internship** (`/student/internship`).
3. Complete lessons in **My Course** (`/student/course`), **Quizzes** (`/student/quizzes`), **Assignments** (`/student/assignments`), and **Projects** (`/student/projects`).
4. Track graduation criteria on **Completion** (`/student/completion`) and download/share certificates on **Certificates** (`/student/certificates`).

## 4. Governance Policies (Draft for SR CODE LABS Review)

- **Privacy & Terms Summary:** SR Learn collects only training-related student data (name, email, college/department, learning progress, submissions, and evaluation records). Public certificate verification exposes only recipient name, program, track, dates, certificate number, and validity status.
- **Data Retention & Incident Response:** Retain active internship & certificate records indefinitely for verification integrity; keep daily DB backups for 14 days, weekly for 8 weeks, monthly for 12 months. In case of incident, isolate affected service, rotate `JWT_SECRET`, inspect `audit_logs`, and restore from the latest verified backup if needed.
