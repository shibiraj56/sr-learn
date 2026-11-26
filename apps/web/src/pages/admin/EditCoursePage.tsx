import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { updateCourseSchema, type CourseDTO, type InternshipTrackDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { api, getApiErrorMessage } from '../../lib/api';

export function EditCoursePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [trackId, setTrackId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      try {
        const [courseRes, tracksRes] = await Promise.all([
          api.get<{ course: CourseDTO }>(`/courses/${id}`),
          api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
        ]);
        if (!active) return;
        const c = courseRes.data.course;
        setTracks(tracksRes.data.tracks);
        setTrackId(c.trackId);
        setTitle(c.title);
        setDescription(c.description);
        setThumbnailUrl(c.thumbnailUrl ?? '');
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load course'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);

    const parsed = updateCourseSchema.safeParse({
      trackId,
      title,
      description,
      thumbnailUrl,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Validation failed');
      return;
    }

    setIsSaving(true);
    try {
      await api.patch(`/courses/${id}`, parsed.data);
      navigate(`/admin/courses/${id}`, { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update course'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading course...</div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link
          to={`/admin/courses/${id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Course</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">Edit Course</h1>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-5 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-8"
      >
        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Internship Track</label>
          <select
            required
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
          >
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Course Title</label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Description</label>
          <textarea
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-[#1E293B]">
            Cover Image URL (optional)
          </label>
          <input
            type="url"
            value={thumbnailUrl}
            onChange={(e) => setThumbnailUrl(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Link
            to={`/admin/courses/${id}`}
            className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
