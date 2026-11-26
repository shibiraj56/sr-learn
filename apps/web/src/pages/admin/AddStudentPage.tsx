import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import {
  createStudentSchema,
  formatInternshipDuration,
  INTERNSHIP_STATUSES,
  type InternshipBatchDTO,
  type InternshipStatus,
  type InternshipTrackDTO,
} from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { api, getApiErrorMessage } from '../../lib/api';

const DURATION_PRESETS = [2, 4, 6, 8] as const;

function addWeeksToIsoDate(startDateStr: string, weeks: number): string {
  const base = startDateStr ? new Date(startDateStr) : new Date();
  if (Number.isNaN(base.getTime())) return '';
  const end = new Date(base.getTime() + weeks * 7 * 24 * 60 * 60 * 1000);
  return end.toISOString().slice(0, 10);
}

export function AddStudentPage() {
  const navigate = useNavigate();
  const [tracks, setTracks] = useState<InternshipTrackDTO[]>([]);
  const [batches, setBatches] = useState<InternshipBatchDTO[]>([]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [phone, setPhone] = useState('');
  const [collegeName, setCollegeName] = useState('');
  const [department, setDepartment] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [internshipStartDate, setInternshipStartDate] = useState('');
  const [internshipEndDate, setInternshipEndDate] = useState('');
  const [internshipStatus, setInternshipStatus] = useState<InternshipStatus>('UPCOMING');
  const [trackId, setTrackId] = useState('');
  const [batchId, setBatchId] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    void Promise.all([
      api.get<{ tracks: InternshipTrackDTO[] }>('/tracks'),
      api.get<{ batches: InternshipBatchDTO[] }>('/batches'),
    ])
      .then(([tracksRes, batchesRes]) => {
        setTracks(tracksRes.data.tracks);
        setBatches(batchesRes.data.batches);
      })
      .catch(() => {});
  }, []);

  const filteredBatches = trackId ? batches.filter((b) => b.trackId === trackId) : batches;
  const calculatedDuration = formatInternshipDuration(internshipStartDate, internshipEndDate);

  const handleApplyDurationPreset = (weeks: number) => {
    const start = internshipStartDate || new Date().toISOString().slice(0, 10);
    if (!internshipStartDate) {
      setInternshipStartDate(start);
    }
    setInternshipEndDate(addWeeksToIsoDate(start, weeks));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const payload = {
      fullName,
      email,
      password,
      isActive,
      phone,
      collegeName,
      department,
      graduationYear,
      internshipStartDate,
      internshipEndDate,
      internshipStatus,
      trackId,
      batchId,
    };

    const parsed = createStudentSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Please check the form fields');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/students', parsed.data);
      navigate('/admin/students', { replace: true });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create student'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          to="/admin/students"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#64748B] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Students</span>
        </Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A]">Add New Student</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Create a student account, fill out their academic profile, and assign an internship track.
        </p>
      </div>

      {error ? <Alert variant="error" message={error} /> : null}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-6 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-8"
      >
        <div className="space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Account Information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Priya Nair"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Initial Password *</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[#1E293B]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#CBD5E1] text-[#0284C7] focus:ring-[#0284C7]"
                />
                <span>Account active immediately</span>
              </label>
            </div>
          </div>
        </div>

        <hr className="border-[#CBD5E1]" />

        <div className="space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Student Profile & Schedule</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Phone Number</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">College Name</label>
              <input
                type="text"
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                placeholder="College / University"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g., Computer Science"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Graduation Year</label>
              <input
                type="number"
                min={1990}
                max={2100}
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                placeholder="2026"
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              />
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
              <label className="block text-sm font-medium text-[#1E293B]">
                Internship End Date
              </label>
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

          <div>
            <label className="block text-sm font-medium text-[#1E293B]">Internship Status</label>
            <select
              value={internshipStatus}
              onChange={(e) => setInternshipStatus(e.target.value as InternshipStatus)}
              className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20 sm:w-1/2"
            >
              {INTERNSHIP_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>

        <hr className="border-[#CBD5E1]" />

        <div className="space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Internship Track & Batch Assignment
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-[#1E293B]">Assign Track</label>
              <select
                value={trackId}
                onChange={(e) => {
                  setTrackId(e.target.value);
                  setBatchId('');
                }}
                className="mt-1.5 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0284C7] focus:ring-2 focus:ring-[#0284C7]/20"
              >
                <option value="">No track assigned yet</option>
                {tracks
                  .filter((t) => t.isActive)
                  .map((track) => (
                    <option key={track.id} value={track.id}>
                      {track.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B]">
                Assign Batch (optional)
              </label>
              <select
                value={batchId}
                onChange={(e) => {
                  const selectedBatchId = e.target.value;
                  setBatchId(selectedBatchId);
                  const matched = batches.find((b) => b.id === selectedBatchId);
                  if (matched && !trackId) {
                    setTrackId(matched.trackId);
                  }
                }}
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
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            to="/admin/students"
            className="rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#1E293B] hover:bg-[#F8FAFC]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-[#0284C7] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0369A1] disabled:opacity-60"
          >
            {isSubmitting ? 'Creating...' : 'Create Student'}
          </button>
        </div>
      </form>
    </div>
  );
}
