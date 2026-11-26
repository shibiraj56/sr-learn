import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  updateTrackSchema,
  type InternshipBatchDTO,
  type InternshipTrackDTO,
  type StudentDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { InternshipStatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../lib/api';

interface TrackDetailResponse {
  track: InternshipTrackDTO;
  assignedStudents: StudentDTO[];
  batches: InternshipBatchDTO[];
}

export function TrackDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<TrackDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [recommendedDurationWeeks, setRecommendedDurationWeeks] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      try {
        const res = await api.get<TrackDetailResponse>(`/tracks/${id}`);
        if (!active) return;
        setData(res.data);
        setName(res.data.track.name);
        setDescription(res.data.track.description);
        setRecommendedDurationWeeks(
          res.data.track.recommendedDurationWeeks
            ? String(res.data.track.recommendedDurationWeeks)
            : '',
        );
        setIsActive(res.data.track.isActive);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load track details'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    setSuccess(null);

    const parsed = updateTrackSchema.safeParse({
      name,
      description,
      recommendedDurationWeeks,
      isActive,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Validation failed');
      return;
    }

    setIsSaving(true);
    try {
      const res = await api.patch<{ track: InternshipTrackDTO }>(`/tracks/${id}`, parsed.data);
      setData((prev) => (prev ? { ...prev, track: res.data.track } : prev));
      setSuccess('Track updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update track'));
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading track...</div>;
  }

  if (!data) {
    return <Alert variant="error" message={error ?? 'Track not found'} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/admin/tracks"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Tracks</span>
        </Link>
        <div className="mt-2 flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{data.track.name}</h1>
          <Badge variant={data.track.isActive ? 'purple' : 'neutral'}>
            {data.track.isActive ? 'Active' : 'Inactive'}
          </Badge>
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {success ? <Alert variant="success" message={success} /> : null}

      {/* Edit Track Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs"
      >
        <h2 className="text-base font-semibold text-[#0F172A]">Edit Track Information</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Track Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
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
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-[#1E293B]">Description</label>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-[#0284C7] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSaving ? 'Saving...' : 'Save Track'}
          </button>
        </div>
      </form>

      {/* Assigned Students */}
      <div className="rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs">
        <div className="border-b border-[#CBD5E1] px-6 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Assigned Students ({data.assignedStudents.length})
          </h2>
        </div>
        {data.assignedStudents.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">
            No students are currently assigned to this track.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Student</th>
                  <th className="px-6 py-3 font-semibold">Batch</th>
                  <th className="px-6 py-3 font-semibold">Internship Status</th>
                  <th className="px-6 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.assignedStudents.map((student) => (
                  <tr key={student.id}>
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#0F172A]">{student.fullName}</p>
                      <p className="text-xs text-[#64748B]">{student.email}</p>
                    </td>
                    <td className="px-6 py-3.5 text-[#64748B]">
                      {student.trackAssignment?.batch?.code ?? '—'}
                    </td>
                    <td className="px-6 py-3.5">
                      <InternshipStatusBadge
                        status={student.studentProfile?.internshipStatus ?? 'UPCOMING'}
                      />
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Link
                        to={`/admin/students/${student.id}`}
                        className="text-xs font-semibold text-[#0284C7] hover:text-[#0F172A]"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
