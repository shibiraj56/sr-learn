-- CreateEnum
CREATE TYPE "CompletionStatus" AS ENUM ('NOT_ELIGIBLE', 'ELIGIBLE', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "CompletionRequirementType" AS ENUM ('COURSE_COMPLETION', 'QUIZ_SCORE', 'ASSIGNMENT_APPROVAL', 'PROJECT_COMPLETION', 'INTERNSHIP_DURATION', 'OVERALL_SCORE');

-- CreateEnum
CREATE TYPE "CertificateStatus" AS ENUM ('ISSUED', 'REVOKED');

-- CreateEnum
CREATE TYPE "CertificateType" AS ENUM ('INTERNSHIP_COMPLETION', 'TRACK_EXCELLENCE');

-- CreateTable
CREATE TABLE "completion_requirements" (
    "id" UUID NOT NULL,
    "batch_id" UUID,
    "track_id" UUID,
    "requirement_type" "CompletionRequirementType" NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT true,
    "minimum_score" DOUBLE PRECISION,
    "configuration" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "completion_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "internship_completions" (
    "id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "track_assignment_id" UUID,
    "batch_id" UUID,
    "track_id" UUID,
    "status" "CompletionStatus" NOT NULL DEFAULT 'NOT_ELIGIBLE',
    "eligibility_percentage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "total_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "maximum_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "completion_date" TIMESTAMP(3),
    "requested_at" TIMESTAMP(3),
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by_id" UUID,
    "rejection_reason" TEXT,
    "admin_notes" TEXT,
    "evaluation_snapshot" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "internship_completions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificate_templates" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "title" VARCHAR(180) NOT NULL DEFAULT 'Certificate of Internship Completion',
    "organization_name" VARCHAR(150) NOT NULL DEFAULT 'SR CODE LABS',
    "company_logo_url" VARCHAR(500),
    "tagline" VARCHAR(180) NOT NULL DEFAULT 'BUILD. INNOVATE. SCALE.',
    "description" TEXT NOT NULL,
    "signature_name" VARCHAR(120) NOT NULL DEFAULT 'Program Director',
    "signature_designation" VARCHAR(120) NOT NULL DEFAULT 'SR CODE LABS',
    "second_signature_name" VARCHAR(120),
    "second_signature_designation" VARCHAR(120),
    "background_style" VARCHAR(60) NOT NULL DEFAULT 'CLASSIC_PURPLE',
    "primary_color" VARCHAR(20) NOT NULL DEFAULT '#7C3AED',
    "secondary_color" VARCHAR(20) NOT NULL DEFAULT '#09090B',
    "footer_text" VARCHAR(240) NOT NULL DEFAULT 'Verified via SR Learn — SR CODE LABS',
    "show_verification_qr" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "certificate_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificates" (
    "id" UUID NOT NULL,
    "completion_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "template_id" UUID,
    "certificate_number" VARCHAR(80) NOT NULL,
    "verification_token" VARCHAR(120) NOT NULL,
    "certificate_type" "CertificateType" NOT NULL DEFAULT 'INTERNSHIP_COMPLETION',
    "title" VARCHAR(180) NOT NULL,
    "student_name_snapshot" VARCHAR(150) NOT NULL,
    "program_name_snapshot" VARCHAR(180) NOT NULL,
    "track_name_snapshot" VARCHAR(150) NOT NULL,
    "duration_snapshot" VARCHAR(120) NOT NULL DEFAULT '',
    "issue_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completion_date" TIMESTAMP(3) NOT NULL,
    "issued_by_id" UUID NOT NULL,
    "status" "CertificateStatus" NOT NULL DEFAULT 'ISSUED',
    "pdf_storage_key" VARCHAR(255) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "revocation_reason" TEXT,
    "replaced_by_certificate_id" UUID,
    "replaces_certificate_id" UUID,
    "correction_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "entity_type" VARCHAR(80) NOT NULL,
    "entity_id" VARCHAR(80) NOT NULL,
    "details" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "completion_requirements_batch_id_idx" ON "completion_requirements"("batch_id");

-- CreateIndex
CREATE INDEX "completion_requirements_track_id_idx" ON "completion_requirements"("track_id");

-- CreateIndex
CREATE INDEX "completion_requirements_requirement_type_idx" ON "completion_requirements"("requirement_type");

-- CreateIndex
CREATE INDEX "internship_completions_status_idx" ON "internship_completions"("status");

-- CreateIndex
CREATE INDEX "internship_completions_batch_id_idx" ON "internship_completions"("batch_id");

-- CreateIndex
CREATE INDEX "internship_completions_track_id_idx" ON "internship_completions"("track_id");

-- CreateIndex
CREATE UNIQUE INDEX "internship_completions_student_id_track_assignment_id_key" ON "internship_completions"("student_id", "track_assignment_id");

-- CreateIndex
CREATE INDEX "certificate_templates_is_default_idx" ON "certificate_templates"("is_default");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_certificate_number_key" ON "certificates"("certificate_number");

-- CreateIndex
CREATE UNIQUE INDEX "certificates_verification_token_key" ON "certificates"("verification_token");

-- CreateIndex
CREATE INDEX "certificates_completion_id_idx" ON "certificates"("completion_id");

-- CreateIndex
CREATE INDEX "certificates_student_id_status_idx" ON "certificates"("student_id", "status");

-- CreateIndex
CREATE INDEX "certificates_status_issue_date_idx" ON "certificates"("status", "issue_date");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- AddForeignKey
ALTER TABLE "completion_requirements" ADD CONSTRAINT "completion_requirements_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "internship_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "completion_requirements" ADD CONSTRAINT "completion_requirements_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "internship_tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_completions" ADD CONSTRAINT "internship_completions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_completions" ADD CONSTRAINT "internship_completions_track_assignment_id_fkey" FOREIGN KEY ("track_assignment_id") REFERENCES "student_track_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_completions" ADD CONSTRAINT "internship_completions_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "internship_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_completions" ADD CONSTRAINT "internship_completions_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "internship_tracks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_completions" ADD CONSTRAINT "internship_completions_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_completion_id_fkey" FOREIGN KEY ("completion_id") REFERENCES "internship_completions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "certificate_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_issued_by_id_fkey" FOREIGN KEY ("issued_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
