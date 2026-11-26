import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Layers, Plus, Users } from 'lucide-react';
import { createTrackSchema, type InternshipTrackDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { api, getApiErrorMessage } from '../../lib/api';

export function TracksPage() {
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [recommendedDurationWeeks, setRecommendedDurationWeeks] = useState('6');
  const [isActive, setIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pendingToggle, setPendingToggle] = useState<InternshipTrackDTO | null>(null);
  const [isToggling, setIsToggling] = useState(false);

  const fetchTracks = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await api.get<{ tracks: InternshipTrackDTO[] }>('/tracks');
      setTracks(res.data.tracks);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load internship tracks'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTracks();
  }, [fetchTracks]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = createTrackSchema.safeParse({
      name,
      description,
      recommendedDurationWeeks,
      isActive,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Validation failed');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post<{ track: InternshipTrackDTO }>('/tracks', parsed.data);
      setTracks((prev) => [res.data.track, ...prev]);
      setName('');
      setDescription('');
      setRecommendedDurationWeeks('6');
      setIsActive(true);
      setShowForm(false);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create track'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmToggleStatus = async () => {
    if (!pendingToggle) return;
    setIsToggling(true);
    setError(null);
    try {
      const res = await api.patch<{ track: InternshipTrackDTO }>(
        `/tracks/${pendingToggle.id}/status`,
        { isActive: !pendingToggle.isActive },
      );
      setTracks((prev) => prev.map((t) => (t.id === pendingToggle.id ? res.data.track : t)));
      setPendingToggle(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update track status'));
    } finally {
      setIsToggling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Internship Tracks</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Create, edit, and manage SR CODE LABS internship tracks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1]"
        >
          <Plus className="h-4 w-4" />
          <span>{showForm ? 'Close Form' : 'New Track'}</span>
        </button>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {showForm ? (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="space-y-4 rounded-2xl border border-[#BAE6FD] bg-white p-6 shadow-2xs"
        >
          <h2 className="text-base font-semibold text-[#0F172A]">Create Internship Track</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Track Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Full Stack Development"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">
                Recommended Duration (weeks)
              </label>
              <input
                type="number"
                min={1}
                max={52}
                value={recommendedDurationWeeks}
                onChange={(e) => setRecommendedDurationWeeks(e.target.value)}
                placeholder="e.g., 8"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Description *</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the curriculum focus and outcomes for this internship track..."
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#1E293B]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7] focus:ring-[#0284C7]"
            />
            <span>Track is active</span>
          </label>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-[#CBD5E1] px-4 py-2 text-sm font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-[#0284C7] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
            >
              {isSubmitting ? 'Creating...' : 'Create Track'}
            </button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <div className="py-12 text-center text-sm text-[#64748B]">Loading tracks...</div>
      ) : tracks.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center">
          <Layers className="mx-auto h-8 w-8 text-[#0284C7]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">No internship tracks yet</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Create your first track to start assigning students.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {tracks.map((track) => (
            <div
              key={track.id}
              className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs transition hover:border-[#BAE6FD]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <Link
                    to={`/admin/tracks/${track.id}`}
                    className="text-base font-bold text-[#0F172A] hover:text-[#0284C7]"
                  >
                    {track.name}
                  </Link>
                  <Badge variant={track.isActive ? 'purple' : 'neutral'}>
                    {track.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{track.description}</p>
              </div>

              <div className="mt-5 space-y-3 border-t border-[#E2E8F0] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#1E293B]">
                    <Users className="h-3.5 w-3.5 text-[#0284C7]" />
                    <span>{track._count?.assignments ?? 0} assigned students</span>
                  </span>
                  {track.recommendedDurationWeeks ? (
                    <span className="inline-flex items-center gap-1 font-medium text-[#64748B]">
                      <Clock className="h-3.5 w-3.5" />
                      <span>{track.recommendedDurationWeeks} weeks</span>
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setPendingToggle(track)}
                    className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A]"
                  >
                    {track.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <Link
                    to={`/admin/tracks/${track.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:text-[#0F172A]"
                  >
                    <span>Details & Students</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        title={
          pendingToggle?.isActive ? 'Deactivate Internship Track?' : 'Activate Internship Track?'
        }
        description={
          pendingToggle?.isActive
            ? `Students will no longer be newly assigned to ${pendingToggle.name}, while existing assignments remain intact.`
            : `${pendingToggle?.name ?? 'This track'} will become available for student assignments.`
        }
        confirmLabel={pendingToggle?.isActive ? 'Deactivate' : 'Activate'}
        isProcessing={isToggling}
        onConfirm={() => void confirmToggleStatus()}
        onCancel={() => setPendingToggle(null)}
      />
    </div>
  );
}
