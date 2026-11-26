import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserPlus } from 'lucide-react';
import {
  formatInternshipDuration,
  INTERNSHIP_STATUSES,
  type InternshipStatus,
  type InternshipTrackDTO,
  type StudentDTO,
  type StudentListResponse,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { InternshipStatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentsPage() {
  const [students, setStudents] = useState<StudentDTO[]>([]);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [trackFilter, setTrackFilter] = useState('');
  const [internshipStatusFilter, setInternshipStatusFilter] = useState<'' | InternshipStatus>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pendingToggle, setPendingToggle] = useState<StudentDTO | null>(null);
  const [isToggling, setIsToggling] = useState(false);

  const fetchStudents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'all') params.status = statusFilter;
      if (trackFilter) params.trackId = trackFilter;
      if (internshipStatusFilter) params.internshipStatus = internshipStatusFilter;

      const res = await api.get<StudentListResponse>('/students', { params });
      setStudents(res.data.students);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load students'));
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, trackFilter, internshipStatusFilter]);

  useEffect(() => {
    void api
      .get<{ tracks: InternshipTrackDTO[] }>('/tracks')
      .then((res) => setTracks(res.data.tracks))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchStudents();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  const confirmToggleStatus = async () => {
    if (!pendingToggle) return;
    setIsToggling(true);
    setError(null);
    try {
      const res = await api.patch<{ student: StudentDTO }>(`/students/${pendingToggle.id}/status`, {
        isActive: !pendingToggle.isActive,
      });
      setStudents((prev) => prev.map((s) => (s.id === pendingToggle.id ? res.data.student : s)));
      setPendingToggle(null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update student status'));
    } finally {
      setIsToggling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Student Management</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Manage student accounts, internship timelines, statuses, and track assignments.
          </p>
        </div>

        <Link
          to="/admin/students/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0369A1]"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add Student</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#CBD5E1] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, college..."
            className="w-full rounded-xl border border-[#CBD5E1] py-2 pl-10 pr-3 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
        >
          <option value="all">All Account Statuses</option>
          <option value="active">Active Accounts</option>
          <option value="inactive">Inactive Accounts</option>
        </select>

        <select
          value={trackFilter}
          onChange={(e) => setTrackFilter(e.target.value)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
        >
          <option value="">All Internship Tracks</option>
          {tracks.map((track) => (
            <option key={track.id} value={track.id}>
              {track.name}
            </option>
          ))}
        </select>

        <select
          value={internshipStatusFilter}
          onChange={(e) => setInternshipStatusFilter(e.target.value as '' | InternshipStatus)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
        >
          <option value="">All Internship Statuses</option>
          {INTERNSHIP_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-[#CBD5E1] bg-white shadow-2xs">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-[#64748B]">Loading students...</div>
        ) : students.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-[#1E293B]">No matching students found.</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Try adjusting your filters or create a new student account.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CBD5E1] bg-[#F8FAFC] text-xs uppercase tracking-wider text-[#64748B]">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">Student</th>
                  <th className="px-6 py-3.5 font-semibold">Education</th>
                  <th className="px-6 py-3.5 font-semibold">Track / Batch</th>
                  <th className="px-6 py-3.5 font-semibold">Internship Schedule</th>
                  <th className="px-6 py-3.5 font-semibold">Account</th>
                  <th className="px-6 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {students.map((student) => {
                  const duration = formatInternshipDuration(
                    student.studentProfile?.internshipStartDate,
                    student.studentProfile?.internshipEndDate,
                  );
                  return (
                    <tr key={student.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-[#0F172A]">{student.fullName}</p>
                        <p className="text-xs text-[#64748B]">{student.email}</p>
                        <p className="text-[11px] text-[#94A3B8]">
                          Registered {new Date(student.createdAt).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-[#1E293B]">
                        <p>{student.studentProfile?.collegeName ?? '—'}</p>
                        <p className="text-xs text-[#64748B]">
                          {[
                            student.studentProfile?.department,
                            student.studentProfile?.graduationYear,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        {student.trackAssignment ? (
                          <div className="space-y-1">
                            <Badge variant="purple">{student.trackAssignment.track.name}</Badge>
                            {student.trackAssignment.batch ? (
                              <p className="text-xs text-[#64748B]">
                                Batch: {student.trackAssignment.batch.code}
                              </p>
                            ) : null}
                          </div>
                        ) : (
                          <Badge variant="neutral">Unassigned</Badge>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="space-y-1">
                          <InternshipStatusBadge
                            status={student.studentProfile?.internshipStatus ?? 'UPCOMING'}
                          />
                          {student.studentProfile?.internshipStartDate &&
                          student.studentProfile?.internshipEndDate ? (
                            <p className="text-xs text-[#64748B]">
                              {new Date(
                                student.studentProfile.internshipStartDate,
                              ).toLocaleDateString()}{' '}
                              –{' '}
                              {new Date(
                                student.studentProfile.internshipEndDate,
                              ).toLocaleDateString()}
                              {duration ? ` (${duration})` : ''}
                            </p>
                          ) : (
                            <p className="text-xs text-[#94A3B8]">Dates not set</p>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={student.isActive ? 'dark' : 'danger'}>
                          {student.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setPendingToggle(student)}
                            className="text-xs font-semibold text-[#1E293B] hover:text-[#0F172A]"
                          >
                            {student.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <Link
                            to={`/admin/students/${student.id}`}
                            className="text-xs font-semibold text-[#0284C7] hover:text-[#0F172A]"
                          >
                            View / Edit
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingToggle)}
        title={
          pendingToggle?.isActive ? 'Deactivate Student Account?' : 'Activate Student Account?'
        }
        description={
          pendingToggle?.isActive
            ? `${pendingToggle.fullName} will no longer be able to log in until reactivated.`
            : `${pendingToggle?.fullName ?? 'This student'} will regain access to SR Learn.`
        }
        confirmLabel={pendingToggle?.isActive ? 'Deactivate' : 'Activate'}
        isProcessing={isToggling}
        onConfirm={() => void confirmToggleStatus()}
        onCancel={() => setPendingToggle(null)}
      />
    </div>
  );
}
