import { useEffect, useState } from 'react';
import { Calendar, CalendarRange, Clock, GraduationCap, UserCheck } from 'lucide-react';
import { formatInternshipDuration, type StudentDashboardData } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { InternshipStatusBadge } from '../../components/ui/StatusBadge';
import { api, getApiErrorMessage } from '../../lib/api';

function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Not specified';
  return new Date(iso).toLocaleDateString();
}

export function MyInternshipPage() {
  const [data, setData] = useState<StudentDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get<StudentDashboardData>('/dashboard/student');
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load internship details'));
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="py-12 text-center text-sm text-[#64748B]">Loading internship details...</div>
    );
  }

  if (error || !data) {
    return <Alert variant="error" message={error ?? 'Unable to load internship details'} />;
  }

  const { student, assignedTrack, assignedBatch } = data;
  const duration = formatInternshipDuration(
    student.studentProfile?.internshipStartDate,
    student.studentProfile?.internshipEndDate,
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">My Internship</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Details of your assigned SR CODE LABS internship track, batch, and schedule.
          </p>
        </div>
        <InternshipStatusBadge status={student.studentProfile?.internshipStatus ?? 'UPCOMING'} />
      </div>

      {assignedTrack ? (
        <div className="space-y-6 rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7]">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#0F172A]">{assignedTrack.track.name}</h2>
                <p className="text-xs text-[#64748B]">
                  Assigned on {formatDate(assignedTrack.assignedAt)}
                </p>
              </div>
            </div>
            {duration ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F0F9FF] px-3 py-1 text-xs font-semibold text-[#0284C7]">
                <Clock className="h-3.5 w-3.5" />
                <span>{duration}</span>
              </span>
            ) : null}
          </div>

          <p className="text-sm leading-relaxed text-[#1E293B]">
            {assignedTrack.track.description}
          </p>

          {assignedBatch ? (
            <div className="rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0284C7]">
                <CalendarRange className="h-3.5 w-3.5" />
                <span>Assigned Cohort Batch</span>
              </div>
              <p className="mt-1.5 text-sm font-bold text-[#0F172A]">
                {assignedBatch.code} — {assignedBatch.name}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">
                {formatDate(assignedBatch.startDate)} – {formatDate(assignedBatch.endDate)}
              </p>
            </div>
          ) : null}

          <div className="grid gap-4 border-t border-[#CBD5E1] pt-6 sm:grid-cols-3">
            <div className="rounded-xl bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <Calendar className="h-3.5 w-3.5" />
                <span>Start Date</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[#0F172A]">
                {formatDate(student.studentProfile?.internshipStartDate)}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <Calendar className="h-3.5 w-3.5" />
                <span>End Date</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[#0F172A]">
                {formatDate(student.studentProfile?.internshipEndDate)}
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <UserCheck className="h-3.5 w-3.5" />
                <span>Assigned By</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[#0F172A]">
                {assignedTrack.assignedByUser?.fullName ?? 'Administrator'}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-10 text-center">
          <GraduationCap className="mx-auto h-8 w-8 text-[#0284C7]" />
          <h2 className="mt-3 text-base font-bold text-[#0F172A]">No Track Assigned Yet</h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Your administrator has not assigned an internship track to your account yet.
          </p>
        </div>
      )}
    </div>
  );
}
