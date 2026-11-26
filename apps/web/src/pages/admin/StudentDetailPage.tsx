import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, History } from 'lucide-react';
import {
  formatInternshipDuration,
  INTERNSHIP_STATUSES,
  updateStudentSchema,
  type InternshipBatchDTO,
  type InternshipStatus,
  type InternshipTrackDTO,
  type StudentDTO,
} from '@sr-learn/shared';
import { StudentAssignmentProgress } from '../../components/curriculum/StudentAssignmentProgress';
import { StudentLearningProgress } from '../../components/curriculum/StudentLearningProgress';
import { StudentProjectProgress } from '../../components/curriculum/StudentProjectProgress';
import { StudentQuizProgress } from '../../components/curriculum/StudentQuizProgress';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { InternshipStatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../lib/api';

const DURATION_PRESETS = [2, 4, 6, 8] as const;

function toDateInputValue(isoString: string | null | undefined): string {
  if (!isoString) return '';
  return isoString.slice(0, 10);
}

function addWeeksToIsoDate(startDateStr: string, weeks: number): string {
  const base = startDateStr ? new Date(startDateStr) : new Date();
  if (Number.isNaN(base.getTime())) return '';
  const end = new Date(base.getTime() + weeks * 7 * 24 * 60 * 60 * 1000);
  return end.toISOString().slice(0, 10);
}

export function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [student, setStudent] = useState<StudentDTO | null>(null);
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [confirmStatusOpen, setConfirmStatusOpen] = useState(false);
  const [isToggling, setIsToggling] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [department, setDepartment] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [internshipStartDate, setInternshipStartDate] = useState('');
  const [internshipEndDate, setInternshipEndDate] = useState('');
  const [internshipStatus, setInternshipStatus] = useState<InternshipStatus>('UPCOMING');
  const [trackId, setTrackId] = useState('');
  const [batchId, setBatchId] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      try {
        const [studentRes, tracksRes, batchesRes] = await Promise.all([
          api.get<{ student: StudentDTO }>(`/students/${id}`),
          api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
          api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
        ]);
        if (!active) return;
        const s = studentRes.data.student;
        setStudent(s);
        setTracks(tracksRes.data.tracks);
        setBatches(batchesRes.data.batches);

        setFullName(s.fullName);
        setEmail(s.email);
        setPhone(s.studentProfile?.phone ?? '');
        setCollegeName(s.studentProfile?.collegeName ?? '');
        setDepartment(s.studentProfile?.department ?? '');
        setGraduationYear(
          s.studentProfile?.graduationYear ? String(s.studentProfile.graduationYear) : '',
        );
        setInternshipStartDate(toDateInputValue(s.studentProfile?.internshipStartDate));
        setInternshipEndDate(toDateInputValue(s.studentProfile?.internshipEndDate));
        setInternshipStatus(s.studentProfile?.internshipStatus ?? 'UPCOMING');
        setTrackId(s.trackAssignment?.trackId ?? '');
        setBatchId(s.trackAssignment?.batchId ?? '');
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load student details'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  const filteredBatches = trackId ? batches.filter((b) => b.trackId === trackId) : batches;
  const calculatedDuration = formatInternshipDuration(internshipStartDate, internshipEndDate);

  const handleApplyDurationPreset = (weeks: number) => {
    const start = internshipStartDate || new Date().toISOString().slice(0, 10);
    if (!internshipStartDate) {
      setInternshipStartDate(start);
    }
    setInternshipEndDate(addWeeksToIsoDate(start, weeks));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    setSuccess(null);

    const parsed = updateStudentSchema.safeParse({
      fullName,
      email,
      password,
      phone,
      collegeName,
      department,
      graduationYear,
      internshipStartDate,
      internshipEndDate,
      internshipStatus,
      trackId,
      batchId,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Validation failed');
      return;
    }

    setIsSaving(true);
    try {
      const res = await api.patch<{ student: StudentDTO }>(`/students/${id}`, parsed.data);
      const updated = res.data.student;
      setStudent(updated);
      setInternshipStatus(updated.studentProfile?.internshipStatus ?? 'UPCOMING');
      setPassword('');
      setSuccess('Student details updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update student'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!student) return;
    setIsToggling(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.patch<{ student: StudentDTO }>(`/students/${student.id}/status`, {
        isActive: !student.isActive,
      });
      setStudent(res.data.student);
      setConfirmStatusOpen(false);
      setSuccess(
        `Student account ${res.data.student.isActive ? 'activated' : 'deactivated'} successfully.`,
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update status'));
    } finally {
      setIsToggling(false);
    }
  };

  if (isLoading) {
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading student...</div>;
  }

  if (!student) {
    return <Alert variant="error" message={error ?? 'Student not found'} />;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            to="/admin/students"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Students</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">{student.fullName}</h1>
            <Badge variant={student.isActive ? 'dark' : 'danger'}>
              {student.isActive ? 'Active' : 'Inactive'}
            </Badge>
            <InternshipStatusBadge
              status={student.studentProfile?.internshipStatus ?? 'UPCOMING'}
            />
          </div>
          <p className="mt-1 text-sm text-[#64748B]">
            {student.email} · Registered {new Date(student.createdAt).toLocaleDateString()}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmStatusOpen(true)}
          className="rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
        >
          {student.isActive ? 'Deactivate Account' : 'Activate Account'}
        </button>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}
      {success ? <Alert variant="success" message={success} /> : null}

      <form
        onSubmit={(e) => void handleSave(e)}
        className="space-y-6 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-8"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">
              Reset Password (optional)
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave blank to keep unchanged"
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">College Name</label>
            <input
              type="text"
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Department</label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Graduation Year</label>
            <input
              type="number"
              value={graduationYear}
              onChange={(e) => setGraduationYear(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Internship Status</label>
            <select
              value={internshipStatus}
              onChange={(e) => setInternshipStatus(e.target.value as InternshipStatus)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            >
              {INTERNSHIP_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">
              Internship Start Date
            </label>
            <input
              type="date"
              value={internshipStartDate}
              onChange={(e) => setInternshipStartDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Internship End Date</label>
            <input
              type="date"
              value={internshipEndDate}
              onChange={(e) => setInternshipEndDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F8FAFC] p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Duration Presets:
            </span>
            {DURATION_PRESETS.map((weeks) => (
              <button
                key={weeks}
                type="button"
                onClick={() => handleApplyDurationPreset(weeks)}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E293B] hover:border-[#0284C7] hover:text-[#0284C7]"
              >
                {weeks} weeks
              </button>
            ))}
          </div>
          {calculatedDuration ? (
            <span className="text-xs font-semibold text-[#0284C7]">
              Calculated: {calculatedDuration}
            </span>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Internship Track</label>
            <select
              value={trackId}
              onChange={(e) => {
                setTrackId(e.target.value);
                setBatchId('');
              }}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            >
              <option value="">Unassigned</option>
              {tracks.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Internship Batch</label>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
            >
              <option value="">No batch assigned</option>
              {filteredBatches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {batch.code} — {batch.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Learning Progress */}
      <StudentLearningProgress studentId={student.id} />

      {/* Quiz & Assessment Results */}
      <StudentQuizProgress studentId={student.id} />

      {/* Assignment Performance */}
      <StudentAssignmentProgress studentId={student.id} />

      {/* Track Assignment History */}
      <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#0284C7]" />
          <h2 className="text-base font-semibold text-[#0F172A]">Track Assignment History</h2>
        </div>

        {!student.trackAssignments || student.trackAssignments.length === 0 ? (
          <p className="mt-3 text-sm text-[#64748B]">No track assignments recorded yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-[#E2E8F0]">
            {student.trackAssignments.map((assignment) => (
              <div
                key={assignment.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#0F172A]">{assignment.track.name}</span>
                    <Badge variant={assignment.isCurrent ? 'purple' : 'neutral'}>
                      {assignment.isCurrent ? 'Current' : 'Previous'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Assigned by {assignment.assignedByUser?.fullName ?? 'Admin'} on{' '}
                    {new Date(assignment.assignedAt).toLocaleDateString()}
                    {assignment.endedAt
                      ? ` · Ended ${new Date(assignment.endedAt).toLocaleDateString()}`
                      : ''}
                    {assignment.batch ? ` · Batch: ${assignment.batch.code}` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <StudentProjectProgress studentId={student.id} />

      <ConfirmDialog
        open={confirmStatusOpen}
        title={student.isActive ? 'Deactivate Student Account?' : 'Activate Student Account?'}
        description={
          student.isActive
            ? `${student.fullName} will no longer be able to log in until reactivated.`
            : `${student.fullName} will regain access to SR Learn.`
        }
        confirmLabel={student.isActive ? 'Deactivate' : 'Activate'}
        isProcessing={isToggling}
        onConfirm={() => void handleToggleStatus()}
        onCancel={() => setConfirmStatusOpen(false)}
      />
    </div>
  );
}
