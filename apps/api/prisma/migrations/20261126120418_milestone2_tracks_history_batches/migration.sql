-- CreateEnum
CREATE TYPE "InternshipStatus" AS ENUM ('UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- DropIndex
DROP INDEX "student_track_assignments_student_id_key";

-- AlterTable
ALTER TABLE "internship_tracks" ADD COLUMN     "recommended_duration_weeks" INTEGER;

-- AlterTable
ALTER TABLE "student_profiles" ADD COLUMN     "internship_status" "InternshipStatus" NOT NULL DEFAULT 'UPCOMING';

-- AlterTable
ALTER TABLE "student_track_assignments" ADD COLUMN     "batch_id" UUID,
ADD COLUMN     "ended_at" TIMESTAMP(3),
ADD COLUMN     "is_current" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "notes" TEXT;

-- CreateTable
CREATE TABLE "internship_batches" (
    "id" UUID NOT NULL,
    "code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "track_id" UUID NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "status" "InternshipStatus" NOT NULL DEFAULT 'UPCOMING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "internship_batches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "internship_batches_code_key" ON "internship_batches"("code");

-- CreateIndex
CREATE INDEX "internship_batches_track_id_idx" ON "internship_batches"("track_id");

-- CreateIndex
CREATE INDEX "internship_batches_status_idx" ON "internship_batches"("status");

-- CreateIndex
CREATE INDEX "student_profiles_internship_status_idx" ON "student_profiles"("internship_status");

-- CreateIndex
CREATE INDEX "student_track_assignments_student_id_is_current_idx" ON "student_track_assignments"("student_id", "is_current");

-- CreateIndex
CREATE INDEX "student_track_assignments_batch_id_idx" ON "student_track_assignments"("batch_id");

-- AddForeignKey
ALTER TABLE "internship_batches" ADD CONSTRAINT "internship_batches_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "internship_tracks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_track_assignments" ADD CONSTRAINT "student_track_assignments_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "internship_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
