-- CreateEnum
CREATE TYPE "CompletionSource" AS ENUM ('TELEMETRY', 'STUDENT_REPORTED');

-- AlterTable
ALTER TABLE "lesson_progress" ADD COLUMN     "completion_source" "CompletionSource";
