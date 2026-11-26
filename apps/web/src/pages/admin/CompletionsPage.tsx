import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, FileBadge2, RefreshCw, Search } from 'lucide-react';
import {
  COMPLETION_STATUSES,
  type InternshipBatchDTO,
  type InternshipCompletionDTO,
  type InternshipTrackDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

function completionBadgeVariant(status: string) {
  if (status === 'APPROVED') return 'success';
  if (status === 'ELIGIBLE') return 'purple';
  if (status === 'REJECTED') return 'danger';
  return 'warning';
}

export function CompletionsPage() {
  const [completions, setCompletions] = useState<InternshipCompletionDTO[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [trackId, setTrackId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [status, setStatus] = useState('');
  const [certificateStatus, setCertificateStatus] = useState('');
  const [completionDate, setCompletionDate] = useState('');

  const loadMeta = async () => {
    try {
      const [tRes, bRes] = await Promise.all([
        api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
        api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
      ]);
      setTracks(tRes.data.tracks);
      setBatches(bRes.data.batches);
    } catch {
      // non-fatal
    }
  };

  const loadCompletions = async () => {
    setIsLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (trackId) params.trackId = trackId;
      if (batchId) params.batchId = batchId;
      if (status) params.status = status;
      if (certificateStatus) params.certificateStatus = certificateStatus;
      if (completionDate) params.completionDate = completionDate;

      const res = await api.get<{ completions: InternshipCompletionDTO[] }>('/completions', {
        params,
      });
      setCompletions(res.data.completions);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadMeta();
  }, []);

  useEffect(() => {
    void loadCompletions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, batchId, status, certificateStatus, completionDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Internship Completions</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Evaluate student eligibility across courses, quizzes, assignments, and projects, then
            approve completion and issue certificates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/certificates/templates"
            className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            <FileBadge2 className="h-4 w-4" />
            Templates
          </Link>
          <Link
            to="/admin/certificates"
            className="inline-flex items-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0369A1]"
          >
            <Award className="h-4 w-4" />
            Issued Certificates
          </Link>
        </div>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      <div className="rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadCompletions();
          }}
          className="grid gap-3 md:grid-cols-6"
        >
          <div className="relative md:col-span-2">
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student name or email..."
              className="w-full rounded-xl border border-[#CBD5E1] py-2 pr-3 pl-9 text-sm outline-none focus:border-[#0284C7]"
            />
          </div>

          <select
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
          >
            <option value="">All Tracks</option>
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={batchId}
            onChange={(e) => setBatchId(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
          >
            <option value="">All Eligibility</option>
            {COMPLETION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={certificateStatus}
            onChange={(e) => setCertificateStatus(e.target.value)}
            className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7]"
          >
            <option value="">All Certificates</option>
            <option value="ISSUED">Issued</option>
            <option value="REVOKED">Revoked</option>
            <option value="NONE">Not Issued</option>
          </select>
        </form>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-[#64748B]">Completion Date:</label>
            <input
              type="date"
              value={completionDate}
              onChange={(e) => setCompletionDate(e.target.value)}
              className="rounded-lg border border-[#CBD5E1] px-2.5 py-1 text-xs outline-none focus:border-[#0284C7]"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadCompletions()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0284C7] hover:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh List
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center text-sm text-[#64748B]">
          Evaluating completion records...
        </div>
      ) : completions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-12 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-[#94A3B8]" />
          <h3 className="mt-3 text-base font-semibold text-[#0F172A]">
            No completion records match your filters
          </h3>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Track & Batch</th>
                  <th className="px-4 py-3">Courses</th>
                  <th className="px-4 py-3">Quizzes / Tasks / Projects</th>
                  <th className="px-4 py-3">Eligibility</th>
                  <th className="px-4 py-3">Certificate</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {completions.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[#0F172A]">{c.studentName}</div>
                      <div className="text-xs text-[#64748B]">{c.studentEmail}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#1E293B]">
                      <div className="font-medium">{c.trackName ?? '—'}</div>
                      <div className="text-[#64748B]">{c.batchCode ?? 'No batch'}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#1E293B]">
                      {c.breakdown.courseProgressPercentage}% ({c.breakdown.completedLessons}/
                      {c.breakdown.totalLessons})
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      Q: {c.breakdown.passedQuizzes}/{c.breakdown.requiredQuizzesCount} · A:{' '}
                      {c.breakdown.approvedAssignments}/{c.breakdown.requiredAssignmentsCount} · P:{' '}
                      {c.breakdown.completedProjects}/{c.breakdown.requiredProjectsCount}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={completionBadgeVariant(c.status)}>
                        {c.status} ({c.eligibilityPercentage}%)
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      {c.latestCertificate ? (
                        <Badge
                          variant={c.latestCertificate.status === 'ISSUED' ? 'success' : 'danger'}
                        >
                          {c.latestCertificate.status}
                        </Badge>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">Not Issued</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        to={`/admin/completions/${c.id}`}
                        className="rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0369A1]"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
