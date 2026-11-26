import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, Video } from 'lucide-react';
import {
  createLessonSchema,
  extractVideoIdForProvider,
  updateLessonSchema,
  VIDEO_PROVIDERS,
  type LessonDTO,
  type LessonType,
  type VideoProvider,
} from '@sr-learn/shared';
import { MarkdownEditor } from '../../components/curriculum/MarkdownEditor';
import { Alert } from '../../components/ui/Alert';
import { VideoPlayer } from '../../components/video/VideoPlayer';
import { api, getApiErrorMessage } from '../../lib/api';

export function LessonEditorPage() {
  const { moduleId, id } = useParams<{ moduleId?: string; id?: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [lessonType, setLessonType] = useState<LessonType>('TEXT');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [learningObjectives, setLearningObjectives] = useState('');
  const [estimatedDurationMinutes, setEstimatedDurationMinutes] = useState('20');
  const [content, setContent] = useState('');
  const [videoProvider, setVideoProvider] = useState<VideoProvider>('YOUTUBE');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoDurationSeconds, setVideoDurationSeconds] = useState('');

  const [isLoading, setIsLoading] = useState(isEditing);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      try {
        const res = await api.get<{ lesson: LessonDTO }>(`/lessons/${id}`);
        if (!active) return;
        const l = res.data.lesson;
        setLessonType(l.lessonType);
        setTitle(l.title);
        setDescription(l.description);
        setLearningObjectives(l.learningObjectives);
        setEstimatedDurationMinutes(String(l.estimatedDurationMinutes));
        setContent(l.content);
        setVideoProvider(l.videoProvider ?? 'YOUTUBE');
        setVideoUrl(l.videoUrl ?? '');
        setVideoDurationSeconds(l.videoDurationSeconds ? String(l.videoDurationSeconds) : '');
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load lesson'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const previewVideoId =
    lessonType === 'VIDEO' ? extractVideoIdForProvider(videoProvider, videoUrl) : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const payload = {
      title,
      description,
      lessonType,
      learningObjectives,
      estimatedDurationMinutes,
      content,
      videoProvider: lessonType === 'VIDEO' ? videoProvider : null,
      videoUrl: lessonType === 'VIDEO' ? videoUrl : null,
      videoDurationSeconds: lessonType === 'VIDEO' ? videoDurationSeconds : null,
    };

    if (isEditing && id) {
      const parsed = updateLessonSchema.safeParse(payload);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Validation failed');
        return;
      }
      setIsSaving(true);
      try {
        await api.patch(`/lessons/${id}`, parsed.data);
        navigate(-1);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to update lesson'));
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (moduleId) {
      const parsed = createLessonSchema.safeParse(payload);
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Validation failed');
        return;
      }
      setIsSaving(true);
      try {
        await api.post(`/modules/${moduleId}/lessons`, parsed.data);
        navigate(-1);
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to create lesson'));
      } finally {
        setIsSaving(false);
      }
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading lesson...</div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Curriculum</span>
          </button>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">
            {isEditing ? 'Edit Lesson' : 'Create Lesson'}
          </h1>
        </div>
        {isEditing && id ? (
          <Link
            to={`/admin/lessons/${id}/preview`}
            className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            Preview Lesson
          </Link>
        ) : null}
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-6 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-8"
      >
        {/* Lesson Type Selector */}
        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Lesson Type</label>
          <div className="mt-2 grid grid-cols-2 gap-3 sm:max-w-md">
            <button
              type="button"
              onClick={() => setLessonType('TEXT')}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                lessonType === 'TEXT'
                  ? 'border-[#0284C7] bg-[#F0F9FF] text-[#0F172A]'
                  : 'border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
              }`}
            >
              <FileText className="h-4 w-4" />
              <span>Text (Markdown)</span>
            </button>
            <button
              type="button"
              onClick={() => setLessonType('VIDEO')}
              className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                lessonType === 'VIDEO'
                  ? 'border-[#0284C7] bg-[#F0F9FF] text-[#0F172A]'
                  : 'border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
              }`}
            >
              <Video className="h-4 w-4" />
              <span>Video (YouTube)</span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-[#1E293B]">Lesson Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Semantic HTML5 Elements"
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">
              Estimated Duration (min)
            </label>
            <input
              type="number"
              min={1}
              value={estimatedDurationMinutes}
              onChange={(e) => setEstimatedDurationMinutes(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Short Description *</label>
          <textarea
            rows={2}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Concise summary of this lesson..."
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Learning Objectives</label>
          <textarea
            rows={2}
            value={learningObjectives}
            onChange={(e) => setLearningObjectives(e.target.value)}
            placeholder="One objective per line"
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
          />
        </div>

        {lessonType === 'VIDEO' ? (
          <div className="space-y-4 rounded-2xl border border-[#BAE6FD] bg-[#F0F9FF] p-5">
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Video Provider *</label>
              <div className="mt-1.5 flex gap-3">
                {VIDEO_PROVIDERS.map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    onClick={() => setVideoProvider(prov)}
                    className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                      videoProvider === prov
                        ? 'border-[#0284C7] bg-[#0284C7] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {prov === 'YOUTUBE' ? 'YouTube' : 'Google Drive'}
                  </button>
                ))}
              </div>
            </div>

            {videoProvider === 'GOOGLE_DRIVE' ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p>
                  Ensure your Google Drive video is accessible to the intended students. If the file
                  is restricted, students may need permission through their Google accounts.
                </p>
                <p className="mt-1 text-amber-800">
                  Tip: In Google Drive Share settings (gear icon), uncheck &ldquo;Viewers and
                  commenters can see the option to download, print, and copy&rdquo; to reduce
                  accidental downloads.
                </p>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-[#1E293B]">
                  {videoProvider === 'GOOGLE_DRIVE' ? 'Google Drive Video URL *' : 'YouTube URL *'}
                </label>
                <input
                  type="url"
                  required
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder={
                    videoProvider === 'GOOGLE_DRIVE'
                      ? 'https://drive.google.com/file/d/FILE_ID/view'
                      : 'https://www.youtube.com/watch?v=...'
                  }
                  className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                />
                {videoUrl && !previewVideoId ? (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {videoProvider === 'GOOGLE_DRIVE'
                      ? 'Enter a valid Google Drive file URL (https://drive.google.com/file/d/FILE_ID/view).'
                      : 'Enter a valid YouTube watch, youtu.be, or embed URL.'}
                  </p>
                ) : previewVideoId ? (
                  <p className="mt-1 text-xs font-medium text-[#0284C7]">
                    {videoProvider === 'GOOGLE_DRIVE'
                      ? `Detected Google Drive File ID: ${previewVideoId}`
                      : `Detected YouTube Video ID: ${previewVideoId}`}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="block text-sm font-medium text-[#1E293B]">
                  Video Duration (sec, optional)
                </label>
                <input
                  type="number"
                  min={1}
                  max={86400}
                  value={videoDurationSeconds}
                  onChange={(e) => setVideoDurationSeconds(e.target.value)}
                  placeholder="Auto-detected on play"
                  className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
                />
              </div>
            </div>

            {previewVideoId ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                  Video Preview
                </p>
                <VideoPlayer provider={videoProvider} videoId={previewVideoId} readOnlyPreview />
              </div>
            ) : null}
          </div>
        ) : null}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#1E293B]">
            {lessonType === 'VIDEO'
              ? 'Supplementary Notes (Markdown, optional)'
              : 'Lesson Content (Markdown) *'}
          </label>
          <MarkdownEditor value={content} onChange={setContent} />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSaving ? 'Saving...' : isEditing ? 'Save Lesson' : 'Create Lesson'}
          </button>
        </div>
      </form>
    </div>
  );
}
