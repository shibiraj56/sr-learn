import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock, FileText, Video } from 'lucide-react';
import type { StudentLearningModuleResponse } from '@sr-learn/shared';
import { LessonProgressBadge } from '../../components/curriculum/LessonProgressBadge';
import { VideoProgressBar } from '../../components/curriculum/VideoProgressBar';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function ModuleDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<StudentLearningModuleResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      try {
        const res = await api.get<StudentLearningModuleResponse>(`/learning/modules/${id}`);
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load module'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading module...</div>;
  }

  if (error || !data) {
    return <Alert variant="error" message={error ?? 'Module not found'} />;
  }

  const { course, module: mod } = data;
  const lessons = mod.lessons ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          to="/student/course"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {course.title}</span>
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {mod.weekNumber ? <Badge variant="dark">Week {mod.weekNumber}</Badge> : null}
          <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
            <Clock className="h-3.5 w-3.5" />
            <span>{mod.estimatedDurationMinutes} min</span>
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">{mod.title}</h1>
        <p className="mt-1 text-sm text-[#64748B]">{mod.description}</p>

        {mod.progressSummary ? (
          <div className="mt-4 max-w-sm rounded-xl border border-[#CBD5E1] bg-white p-3.5">
            <VideoProgressBar
              percentage={mod.progressSummary.completionPercentage}
              label={`${mod.progressSummary.completedLessons} of ${mod.progressSummary.totalLessons} lessons completed`}
            />
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs">
        <div className="border-b border-[#CBD5E1] px-6 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Lessons ({lessons.length})</h2>
        </div>
        {lessons.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            No published lessons in this module yet.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {lessons.map((lesson, idx) => (
              <Link
                key={lesson.id}
                to={`/student/lessons/${lesson.id}`}
                className="flex items-center justify-between gap-4 px-6 py-4 transition hover:bg-[#F0F9FF]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {lesson.lessonType === 'VIDEO' ? (
                    <Video className="h-4 w-4 shrink-0 text-[#0284C7]" />
                  ) : (
                    <FileText className="h-4 w-4 shrink-0 text-[#64748B]" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#0284C7]">Lesson {idx + 1}</span>
                      <span className="font-semibold text-[#0F172A]">{lesson.title}</span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#64748B]">{lesson.description}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3 text-xs text-[#64748B]">
                  <LessonProgressBadge status={lesson.progress?.status ?? 'NOT_STARTED'} />
                  <span>{lesson.estimatedDurationMinutes} min</span>
                  <ArrowRight className="h-4 w-4 text-[#0284C7]" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
