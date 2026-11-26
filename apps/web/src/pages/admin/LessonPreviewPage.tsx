import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Edit3, Target } from 'lucide-react';
import type { LessonDTO } from '@sr-learn/shared';
import { ContentPreview } from '../../components/curriculum/ContentPreview';
import { PublishStatusBadge } from '../../components/curriculum/ContentStatusBadge';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { VideoPlayer } from '../../components/video/VideoPlayer';
import { api, getApiErrorMessage } from '../../lib/api';

export function LessonPreviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [lesson, setLesson] = useState<LessonDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      try {
        const res = await api.get<{ lesson: LessonDTO }>(`/lessons/${id}`);
        if (active) setLesson(res.data.lesson);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load lesson preview'));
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
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading preview...</div>;
  }

  if (!lesson) {
    return <Alert variant="error" message={error ?? 'Lesson not found'} />;
  }

  const objectives = lesson.learningObjectives
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] px-5 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#0284C7]">
            Admin Preview Mode
          </span>
          <PublishStatusBadge isPublished={lesson.isPublished} />
          <Badge variant="dark">{lesson.lessonType}</Badge>
        </div>
        <Link
          to={`/admin/lessons/${lesson.id}/edit`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0369A1]"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>Edit Lesson</span>
        </Link>
      </div>

      <article className="space-y-6 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-10">
        <div className="space-y-3 border-b border-[#CBD5E1] pb-6">
          <div className="flex items-center gap-2 text-xs font-medium text-[#64748B]">
            <Clock className="h-3.5 w-3.5 text-[#0284C7]" />
            <span>{lesson.estimatedDurationMinutes} minutes</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            {lesson.title}
          </h1>
          <p className="text-sm text-[#64748B]">{lesson.description}</p>
        </div>

        {lesson.lessonType === 'VIDEO' && lesson.videoProvider && lesson.videoId ? (
          <VideoPlayer provider={lesson.videoProvider} videoId={lesson.videoId} readOnlyPreview />
        ) : null}

        {objectives.length > 0 ? (
          <div className="rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
              <Target className="h-4 w-4" />
              <span>Learning Objectives</span>
            </div>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-[#1E293B]">
              {objectives.map((obj, idx) => (
                <li key={idx}>{obj}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {lesson.content ? <ContentPreview content={lesson.content} /> : null}
      </article>
    </div>
  );
}
