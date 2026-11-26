-- CreateEnum
CREATE TYPE "ProjectDifficulty" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "ProjectType" AS ENUM ('INDIVIDUAL', 'GROUP');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProjectAssignmentStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'UNDER_REVIEW', 'COMPLETED', 'NEEDS_REVISION');

-- CreateEnum
CREATE TYPE "MilestoneStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "MilestoneSubmissionStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'NEEDS_REVISION');

-- CreateEnum
CREATE TYPE "ProjectReviewStatus" AS ENUM ('APPROVED', 'NEEDS_REVISION');

-- CreateTable
CREATE TABLE "projects" (
    "id" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "slug" VARCHAR(200) NOT NULL,
    "short_description" VARCHAR(400) NOT NULL,
    "description" TEXT NOT NULL,
    "objectives" TEXT NOT NULL DEFAULT '',
    "requirements" TEXT NOT NULL DEFAULT '',
    "technical_requirements" TEXT NOT NULL DEFAULT '',
    "technology_stack" TEXT NOT NULL DEFAULT '',
    "difficulty_level" "ProjectDifficulty" NOT NULL DEFAULT 'BEGINNER',
    "project_type" "ProjectType" NOT NULL DEFAULT 'INDIVIDUAL',
    "track_id" UUID,
    "course_id" UUID,
    "total_marks" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "passing_marks" DOUBLE PRECISION NOT NULL DEFAULT 40,
    "estimated_duration_days" INTEGER NOT NULL DEFAULT 14,
    "status" "ProjectStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_assignments" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "student_id" UUID,
    "batch_id" UUID,
    "assigned_by" UUID NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(3),
    "due_date" TIMESTAMP(3),
    "status" "ProjectAssignmentStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "reassigned_from_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_members" (
    "id" UUID NOT NULL,
    "project_assignment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "role" VARCHAR(60) NOT NULL DEFAULT 'MEMBER',
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_milestones" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "description" TEXT NOT NULL,
    "instructions" TEXT NOT NULL DEFAULT '',
    "order" INTEGER NOT NULL,
    "total_marks" DOUBLE PRECISION NOT NULL DEFAULT 25,
    "due_date" TIMESTAMP(3),
    "is_required" BOOLEAN NOT NULL DEFAULT true,
    "status" "MilestoneStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "milestone_submissions" (
    "id" UUID NOT NULL,
    "milestone_id" UUID NOT NULL,
    "project_assignment_id" UUID NOT NULL,
    "submitted_by_id" UUID NOT NULL,
    "submission_number" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "github_url" VARCHAR(1000),
    "deployment_url" VARCHAR(1000),
    "document_url" VARCHAR(1000),
    "status" "MilestoneSubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "milestone_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "project_reviews" (
    "id" UUID NOT NULL,
    "milestone_submission_id" UUID NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "obtained_marks" DOUBLE PRECISION NOT NULL,
    "feedback" TEXT NOT NULL,
    "review_status" "ProjectReviewStatus" NOT NULL,
    "reviewed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "projects_slug_key" ON "projects"("slug");

-- CreateIndex
CREATE INDEX "projects_track_id_status_idx" ON "projects"("track_id", "status");

-- CreateIndex
CREATE INDEX "projects_course_id_status_idx" ON "projects"("course_id", "status");

-- CreateIndex
CREATE INDEX "projects_status_idx" ON "projects"("status");

-- CreateIndex
CREATE INDEX "projects_difficulty_level_idx" ON "projects"("difficulty_level");

-- CreateIndex
CREATE INDEX "project_assignments_project_id_is_active_idx" ON "project_assignments"("project_id", "is_active");

-- CreateIndex
CREATE INDEX "project_assignments_student_id_is_active_idx" ON "project_assignments"("student_id", "is_active");

-- CreateIndex
CREATE INDEX "project_assignments_batch_id_idx" ON "project_assignments"("batch_id");

-- CreateIndex
CREATE INDEX "project_assignments_status_idx" ON "project_assignments"("status");

-- CreateIndex
CREATE INDEX "project_members_student_id_idx" ON "project_members"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "project_members_project_assignment_id_student_id_key" ON "project_members"("project_assignment_id", "student_id");

-- CreateIndex
CREATE INDEX "project_milestones_project_id_order_idx" ON "project_milestones"("project_id", "order");

-- CreateIndex
CREATE INDEX "project_milestones_project_id_status_idx" ON "project_milestones"("project_id", "status");

-- CreateIndex
CREATE INDEX "milestone_submissions_project_assignment_id_milestone_id_idx" ON "milestone_submissions"("project_assignment_id", "milestone_id");

-- CreateIndex
CREATE INDEX "milestone_submissions_milestone_id_status_idx" ON "milestone_submissions"("milestone_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "milestone_submissions_milestone_id_project_assignment_id_su_key" ON "milestone_submissions"("milestone_id", "project_assignment_id", "submission_number");

-- CreateIndex
CREATE INDEX "project_reviews_milestone_submission_id_idx" ON "project_reviews"("milestone_submission_id");

-- CreateIndex
CREATE INDEX "project_reviews_reviewer_id_idx" ON "project_reviews"("reviewer_id");

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "internship_tracks"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "projects" ADD CONSTRAINT "projects_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_assignments" ADD CONSTRAINT "project_assignments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_assignments" ADD CONSTRAINT "project_assignments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_assignments" ADD CONSTRAINT "project_assignments_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "internship_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_assignments" ADD CONSTRAINT "project_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_project_assignment_id_fkey" FOREIGN KEY ("project_assignment_id") REFERENCES "project_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_members" ADD CONSTRAINT "project_members_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_milestones" ADD CONSTRAINT "project_milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestone_submissions" ADD CONSTRAINT "milestone_submissions_milestone_id_fkey" FOREIGN KEY ("milestone_id") REFERENCES "project_milestones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestone_submissions" ADD CONSTRAINT "milestone_submissions_project_assignment_id_fkey" FOREIGN KEY ("project_assignment_id") REFERENCES "project_assignments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestone_submissions" ADD CONSTRAINT "milestone_submissions_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_reviews" ADD CONSTRAINT "project_reviews_milestone_submission_id_fkey" FOREIGN KEY ("milestone_submission_id") REFERENCES "milestone_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_reviews" ADD CONSTRAINT "project_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
