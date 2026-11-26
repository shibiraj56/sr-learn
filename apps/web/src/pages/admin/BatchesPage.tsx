import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarRange, Plus, Users } from 'lucide-react';
import {
  createBatchSchema,
  INTERNSHIP_STATUSES,
  type InternshipBatchDTO,
  type InternshipStatus,
  type InternshipTrackDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { InternshipStatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../lib/api';

export function BatchesPage() {
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [trackId, setTrackId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [status, setStatus] = useState<InternshipStatus>('UPCOMING');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [batchRes, trackRes] = await Promise.all([
        api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
        api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
      ]);
      setBatches(batchRes.data.batches);
      setTracks(trackRes.data.tracks);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load batches'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = createBatchSchema.safeParse({
      code,
      name,
      trackId,
      startDate,
      endDate,
      status,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Validation failed');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await api.post<{ batch: InternshipBatchDTO }>('/batches', parsed.data);
      setBatches((prev) => [res.data.batch, ...prev]);
      setCode('');
      setName('');
      setTrackId('');
      setStartDate('');
      setEndDate('');
      setShowForm(false);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create batch'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Internship Batches</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Organize students into scheduled internship cohorts linked to tracks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1]"
        >
          <Plus className="h-4 w-4" />
          <span>{showForm ? 'Close Form' : 'New Batch'}</span>
        </button>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {showForm ? (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="space-y-4 rounded-2xl border border-[#BAE6FD] bg-white p-6 shadow-2xs"
        >
          <h2 className="text-base font-semibold text-[#0F172A]">Create Internship Batch</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Batch Code *</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g., FS-2026-NOV"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Batch Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Full Stack November 2026"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Internship Track *</label>
              <select
                required
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              >
                <option value="">Select track...</option>
                {tracks
                  .filter((t) => t.isActive)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Batch Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as InternshipStatus)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              >
                {INTERNSHIP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Start Date *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">End Date *</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>
          </div>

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
              {isSubmitting ? 'Creating...' : 'Create Batch'}
            </button>
          </div>
        </form>
      ) : null}

      {isLoading ? (
        <div className="py-12 text-center text-sm text-[#64748B]">Loading batches...</div>
      ) : batches.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center">
          <CalendarRange className="mx-auto h-8 w-8 text-[#0284C7]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">No batches created yet</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Create a cohort batch to group students in an internship track.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {batches.map((batch) => (
            <div
              key={batch.id}
              className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#0284C7]">
                    {batch.code}
                  </span>
                  <h3 className="mt-1 text-base font-bold text-[#0F172A]">{batch.name}</h3>
                  <p className="text-xs text-[#64748B]">{batch.track?.name ?? ''}</p>
                </div>
                <InternshipStatusBadge status={batch.status} />
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Users className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>{batch._count?.assignments ?? 0} students</span>
                </span>
                <span>
                  {new Date(batch.startDate).toLocaleDateString()} –{' '}
                  {new Date(batch.endDate).toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
