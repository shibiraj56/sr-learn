import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { GitBranch } from 'lucide-react';
import {
  createAssignmentSchema,
  type InternshipBatchDTO,
  type InternshipTrackDTO,
  type StudentDTO,
  type StudentListResponse,
  type StudentTrackAssignmentDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function AssignmentsPage() {
  const [assignments, setAssignments] = useState<StudentTrackAssignmentDTO[]>([]);
  const [students, setStudents] = useState<StudentDTO[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [currentOnly, setCurrentOnly] = useState(false);

  const [studentId, setStudentId] = useState('');
  const [trackId, setTrackId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [notes, setNotes] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [assignRes, studRes, trackRes, batchRes] = await Promise.all([
        api.get<{ assignments: StudentTrackAssignmentDTO[] }>('/assignments', {
          params: currentOnly ? { currentOnly: 'true' } : {},
        }),
        api.get<StudentListResponse>('/students'),
        api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
        api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
      ]);
      setAssignments(assignRes.data.assignments);
      setStudents(studRes.data.students);
      setTracks(trackRes.data.tracks);
      setBatches(batchRes.data.batches);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load assignments'));
    } finally {
      setIsLoading(false);
    }
  }, [currentOnly]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredBatches = trackId ? batches.filter((b) => b.trackId === trackId) : batches;

  const handleAssign = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = createAssignmentSchema.safeParse({ studentId, trackId, batchId, notes });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Validation failed');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/assignments', parsed.data);
      setSuccess('Track assignment updated. Previous assignment preserved in history.');
      setStudentId('');
      setTrackId('');
      setBatchId('');
      setNotes('');
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to assign track'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Internship Track Assignments
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Assign or reassign students to internship tracks and cohorts while preserving full
          assignment history.
        </p>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {success ? <Alert variant="success" message={success} /> : null}

      <form
        onSubmit={(e) => void handleAssign(e)}
        className="space-y-4 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-[#0284C7]" />
          <h2 className="text-base font-semibold text-[#0F172A]">Assign / Reassign Student</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Student *</label>
            <select
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            >
              <option value="">Select student...</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Internship Track *</label>
            <select
              required
              value={trackId}
              onChange={(e) => {
                setTrackId(e.target.value);
                setBatchId('');
              }}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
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
            <label className="block text-sm font-medium text-[#1E293B]">Batch (optional)</label>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            >
              <option value="">No batch</option>
              {filteredBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional assignment / reassignment note..."
            className="flex-1 rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-[#0284C7] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSubmitting ? 'Assigning...' : 'Save Assignment'}
          </button>
        </div>
      </form>

      {/* Assignment History Table */}
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs">
        <div className="flex items-center justify-between border-b border-[#CBD5E1] px-6 py-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Assignment History</h2>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#1E293B]">
            <input
              type="checkbox"
              checked={currentOnly}
              onChange={(e) => setCurrentOnly(e.target.checked)}
              className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7]"
            />
            <span>Current assignments only</span>
          </label>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading assignments...</div>
        ) : assignments.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748B]">No assignments found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-6 py-3 font-semibold">Student</th>
                  <th className="px-6 py-3 font-semibold">Track & Batch</th>
                  <th className="px-6 py-3 font-semibold">Assigned By</th>
                  <th className="px-6 py-3 font-semibold">Timeline</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-[#0F172A]">{a.student?.fullName ?? '—'}</p>
                      <p className="text-xs text-[#64748B]">{a.student?.email ?? ''}</p>
                    </td>
                    <td className="px-6 py-3.5">
                      <p className="font-medium text-[#0F172A]">{a.track.name}</p>
                      {a.batch ? (
                        <p className="text-xs text-[#64748B]">Batch: {a.batch.code}</p>
                      ) : null}
                      {a.notes ? <p className="text-xs text-[#94A3B8]">{a.notes}</p> : null}
                    </td>
                    <td className="px-6 py-3.5 text-[#64748B]">
                      {a.assignedByUser?.fullName ?? 'Admin'}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-[#64748B]">
                      <p>Assigned: {new Date(a.assignedAt).toLocaleDateString()}</p>
                      {a.endedAt ? <p>Ended: {new Date(a.endedAt).toLocaleDateString()}</p> : null}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge variant={a.isCurrent ? 'purple' : 'neutral'}>
                        {a.isCurrent ? 'Current' : 'Historical'}
                      </Badge>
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
