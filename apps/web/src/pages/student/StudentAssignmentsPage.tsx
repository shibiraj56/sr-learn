import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, FileCheck2 } from 'lucide-react';
import type { StudentAssignmentDTO } from '@sr-learn/shared';
import { Alert } from '../../components/ui/Alert';
import { Badge } from '../../components/ui/Badge';
import { api, getApiErrorMessage } from '../../lib/api';

export function StudentAssignmentsPage() {
  const [assignments, setAssignments] = useState<StudentAssignmentDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await api.get<{ assignments: StudentAssignmentDTO[] }>('/learning/assignments');
        if (active) setAssignments(res.data.assignments);
      } catch (err) {
        if (active) setError(getApiErrorMessage(err, 'Failed to load assignments'));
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
    return <div className="py-12 text-center text-sm text-[#64748B]">Loading assignments...</div>;
  }

  if (error) {
    return <Alert variant="error" message={error} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">My Assignments</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          View weekly internship tasks, submit your work, and review instructor feedback.
        </p>
      </div>

      {assignments.length === 0 ? (
        <div className="rounded-2xl border border-[#CBD5E1] bg-white p-12 text-center">
          <FileCheck2 className="mx-auto h-8 w-8 text-[#0284C7]" />
          <p className="mt-3 text-sm font-semibold text-[#0F172A]">No assignments published yet</p>
          <p className="mt-1 text-xs text-[#64748B]">
            Tasks assigned to your internship track will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {assignments.map((item) => {
            const latest = item.latestSubmission;
            const latestReview = latest?.latestReview;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#CBD5E1] bg-white p-6 shadow-2xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Badge variant="dark">{item.course.title}</Badge>
                      <h2 className="mt-2 text-lg font-bold text-[#0F172A]">{item.title}</h2>
                      {item.module ? (
                        <p className="text-xs text-[#64748B]">{item.module.title}</p>
                      ) : null}
                    </div>
                    {latest ? (
                      <Badge
                        variant={
                          latest.status === 'REVIEWED'
                            ? 'purple'
                            : latest.status === 'RETURNED' || latest.status === 'LATE'
                              ? 'danger'
                              : 'dark'
                        }
                      >
                        {latest.status}
                      </Badge>
                    ) : (
                      <Badge variant={item.isOverdue ? 'danger' : 'neutral'}>
                        {item.isOverdue ? 'Overdue' : 'Not Submitted'}
                      </Badge>
                    )}
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm text-[#64748B]">{item.description}</p>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                    <div>
                      <p className="text-[#64748B]">Type</p>
                      <p className="font-bold text-[#0F172A]">{item.submissionType}</p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Marks</p>
                      <p className="font-bold text-[#0F172A]">
                        {latestReview
                          ? `${latestReview.obtainedMarks} / ${item.totalMarks}`
                          : `${item.totalMarks}`}
                      </p>
                    </div>
                    <div>
                      <p className="text-[#64748B]">Due Date</p>
                      <p className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                        <Calendar className="h-3 w-3 text-[#0284C7]" />
                        <span>
                          {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : 'None'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#E2E8F0] pt-4">
                  <span className="text-xs text-[#64748B]">
                    Submissions: {item.submissionsUsed} / {item.maxSubmissions}
                  </span>

                  <Link
                    to={`/student/assignments/${item.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284C7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369A1]"
                  >
                    <span>{item.canSubmit ? 'Open & Submit' : 'View Details'}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
