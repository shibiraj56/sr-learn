import { useEffect, useState } from 'react';
import type { StudentDashboardData } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

function formatDate(iso: string | null | undefined): string {
  if (!iso) return 'Not provided';
  return new Date(iso).toLocaleDateString();
}

export function StudentProfilePage() {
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
        if (active) setError(getApiErrorMessage(err, 'Failed to load profile'));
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
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading profile...</div>;
  }

  if (error || !data) {
    return <Alert variant="error" message={error ?? 'Unable to load profile'} />;
  }

  const { student } = data;
  const profile = student.studentProfile;

  const fields = [
    { label: 'Full Name', value: student.fullName },
    { label: 'Email Address', value: student.email },
    { label: 'Phone Number', value: profile?.phone ?? 'Not provided' },
    { label: 'College / University', value: profile?.collegeName ?? 'Not provided' },
    { label: 'Department', value: profile?.department ?? 'Not provided' },
    {
      label: 'Graduation Year',
      value: profile?.graduationYear ? String(profile.graduationYear) : 'Not provided',
    },
    { label: 'Internship Start Date', value: formatDate(profile?.internshipStartDate) },
    { label: 'Internship End Date', value: formatDate(profile?.internshipEndDate) },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">My Profile</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Your student profile managed by SR CODE LABS administrators.
          </p>
        </div>
        <Badge variant={student.isActive ? 'dark' : 'danger'}>
          {student.isActive ? 'Active' : 'Inactive'}
        </Badge>
      </div>

      <div className="rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs">
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.label} className="rounded-xl bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                {field.label}
              </p>
              <p className="mt-1.5 text-sm font-semibold text-[#0F172A]">{field.value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
