import type { AnalyticsQueryInput, ReportType } from '@sr-learn/shared';
import { formatIstDate, resolveIstDateRange } from '../../utils/dateRange.js';
import { getAssignmentAnalyticsList } from '../analytics/assignmentAnalytics.service.js';
import {
  getBatchAnalyticsList,
  getCompletionCertificateAnalytics,
  getCourseAnalyticsList,
  getStudentPerformanceList,
  getTrackAnalyticsList,
} from '../analytics/centralAnalytics.service.js';
import { listProjectLevelAnalytics } from '../analytics/projectAnalytics.service.js';
import { getQuizAnalyticsList } from '../analytics/quizAnalytics.service.js';
import { listCertificates } from '../certificates/certificates.service.js';
import { listCompletions } from '../completions/completions.service.js';
import type { ReportTableData } from './reportExport.service.js';

export async function buildReportData(
  reportType: ReportType,
  rawFilters: AnalyticsQueryInput,
): Promise<ReportTableData> {
  const filters: AnalyticsQueryInput = { ...rawFilters, page: 1, pageSize: 100 };
  const range = resolveIstDateRange(filters.preset, filters.startDate, filters.endDate);
  const filterParts = [`Period: ${range.label}`];
  if (filters.trackId) filterParts.push(`Track: ${filters.trackId}`);
  if (filters.batchId) filterParts.push(`Batch: ${filters.batchId}`);
  if (filters.status) filterParts.push(`Status: ${filters.status}`);
  const filterSummary = filterParts.join(' | ');

  if (reportType === 'students') {
    const { students, pagination } = await getStudentPerformanceList(filters);
    return {
      title: 'Student Performance Report',
      filterSummary,
      summaryStats: [{ label: 'Total Matching Students', value: pagination.totalItems }],
      columns: [
        { header: 'Name', key: 'fullName' },
        { header: 'Email', key: 'email' },
        { header: 'Track', key: 'trackName' },
        { header: 'Batch', key: 'batchCode' },
        { header: 'Course %', key: 'learningCompletionPercentage' },
        { header: 'Quiz Avg %', key: 'averageQuizPercentage' },
        { header: 'Assign Avg %', key: 'assignmentAverageScore' },
        { header: 'Project Avg %', key: 'projectAverageScore' },
        { header: 'Completion', key: 'completionStatus' },
      ],
      rows: students.map((s) => ({
        ...s,
        trackName: s.trackName ?? '—',
        batchCode: s.batchCode ?? '—',
      })),
    };
  }

  if (reportType === 'batches') {
    const batches = await getBatchAnalyticsList(filters);
    return {
      title: 'Internship Batch Report',
      filterSummary,
      summaryStats: [{ label: 'Total Batches', value: batches.length }],
      columns: [
        { header: 'Code', key: 'code' },
        { header: 'Name', key: 'name' },
        { header: 'Track', key: 'trackName' },
        { header: 'Status', key: 'status' },
        { header: 'Students', key: 'totalStudents' },
        { header: 'Course %', key: 'averageCourseProgress' },
        { header: 'Quiz Avg %', key: 'averageQuizPerformance' },
        { header: 'Completed', key: 'completedInternships' },
        { header: 'Certificates', key: 'certificatesIssued' },
      ],
      rows: batches.map((b) => ({ ...b })),
    };
  }

  if (reportType === 'tracks') {
    const tracks = await getTrackAnalyticsList(filters);
    return {
      title: 'Track Performance Report',
      filterSummary,
      summaryStats: [{ label: 'Total Tracks', value: tracks.length }],
      columns: [
        { header: 'Track', key: 'trackName' },
        { header: 'Enrolled', key: 'totalEnrolled' },
        { header: 'Active', key: 'activeStudents' },
        { header: 'Completed', key: 'completedStudents' },
        { header: 'Completion %', key: 'completionPercentage' },
        { header: 'Course %', key: 'averageCourseProgress' },
        { header: 'Quiz Avg %', key: 'averageQuizPerformance' },
        { header: 'Certificates', key: 'certificatesIssued' },
      ],
      rows: tracks.map((t) => ({ ...t })),
    };
  }

  if (reportType === 'courses') {
    const courses = await getCourseAnalyticsList(filters);
    return {
      title: 'Course Completion Report',
      filterSummary,
      summaryStats: [{ label: 'Courses', value: courses.length }],
      columns: [
        { header: 'Course', key: 'title' },
        { header: 'Track', key: 'trackName' },
        { header: 'Status', key: 'status' },
        { header: 'Enrolled', key: 'enrolledStudents' },
        { header: 'Lessons', key: 'publishedLessonsCount' },
        { header: 'Progress %', key: 'averageLearningProgress' },
        { header: 'Video Eng %', key: 'averageVideoEngagement' },
        { header: 'Quiz Avg %', key: 'averageQuizScore' },
      ],
      rows: courses.map((c) => ({ ...c })),
    };
  }

  if (reportType === 'quizzes') {
    const quizzes = await getQuizAnalyticsList({
      trackId: filters.trackId,
      courseId: filters.courseId,
      batchId: filters.batchId,
    });
    return {
      title: 'Quiz Performance Report',
      filterSummary,
      summaryStats: [{ label: 'Quizzes', value: quizzes.length }],
      columns: [
        { header: 'Quiz', key: 'quizTitle' },
        { header: 'Course', key: 'courseTitle' },
        { header: 'Submitted', key: 'studentsSubmitted' },
        { header: 'Avg Score %', key: 'averagePercentage' },
        { header: 'Passed', key: 'studentsPassed' },
      ],
      rows: quizzes.map((q) => ({
        quizTitle: q.quizTitle,
        courseTitle: q.courseTitle,
        studentsSubmitted: q.studentsSubmitted,
        averagePercentage: q.averagePercentage,
        studentsPassed: q.studentsPassed,
      })),
    };
  }

  if (reportType === 'assignments') {
    const assignments = await getAssignmentAnalyticsList({
      trackId: filters.trackId,
      courseId: filters.courseId,
      batchId: filters.batchId,
    });
    return {
      title: 'Assignment Evaluation Report',
      filterSummary,
      summaryStats: [{ label: 'Assignments', value: assignments.length }],
      columns: [
        { header: 'Assignment', key: 'title' },
        { header: 'Course', key: 'courseTitle' },
        { header: 'Submissions', key: 'submissionCount' },
        { header: 'Pending', key: 'pendingCount' },
        { header: 'Reviewed', key: 'reviewedCount' },
        { header: 'Late', key: 'lateCount' },
        { header: 'Avg Score', key: 'averageScore' },
      ],
      rows: assignments.map((a) => ({
        title: a.title,
        courseTitle: a.courseTitle,
        submissionCount: a.submissionCount,
        pendingCount: a.pendingCount,
        reviewedCount: a.reviewedCount,
        lateCount: a.lateCount,
        averageScore: a.averageScore,
      })),
    };
  }

  if (reportType === 'projects') {
    const projects = await listProjectLevelAnalytics();
    return {
      title: 'Project Evaluation Report',
      filterSummary,
      summaryStats: [{ label: 'Projects', value: projects.length }],
      columns: [
        { header: 'Project', key: 'title' },
        { header: 'Track', key: 'trackName' },
        { header: 'Difficulty', key: 'difficultyLevel' },
        { header: 'Assigned', key: 'assignedStudents' },
        { header: 'Completed', key: 'completedProjects' },
        { header: 'Milestone %', key: 'milestoneCompletionRate' },
        { header: 'Avg Score', key: 'averageProjectScore' },
      ],
      rows: projects.map((p) => ({
        ...p,
        trackName: p.trackName ?? '—',
      })),
    };
  }

  if (reportType === 'completions') {
    const [completions, summary] = await Promise.all([
      listCompletions({
        search: filters.search,
        batchId: filters.batchId,
        trackId: filters.trackId,
        status: filters.status,
      }),
      getCompletionCertificateAnalytics(filters),
    ]);
    return {
      title: 'Internship Completion Report',
      filterSummary,
      summaryStats: [
        { label: 'Eligible', value: summary.eligibleStudents },
        { label: 'Approved', value: summary.approvedCompletions },
        { label: 'Rejected', value: summary.rejectedCompletions },
      ],
      columns: [
        { header: 'Student', key: 'studentName' },
        { header: 'Track', key: 'trackName' },
        { header: 'Batch', key: 'batchCode' },
        { header: 'Eligibility %', key: 'eligibilityPercentage' },
        { header: 'Score', key: 'totalScore' },
        { header: 'Status', key: 'status' },
      ],
      rows: completions.map((c) => ({
        studentName: c.studentName,
        trackName: c.trackName ?? '—',
        batchCode: c.batchCode ?? '—',
        eligibilityPercentage: c.eligibilityPercentage,
        totalScore: `${c.totalScore}/${c.maximumScore}`,
        status: c.status,
      })),
    };
  }

  // certificates
  const certs = await listCertificates({
    search: filters.search,
    batchId: filters.batchId,
    status: filters.status,
  });
  return {
    title: 'Certificate Issuance Report',
    filterSummary,
    summaryStats: [{ label: 'Certificates', value: certs.length }],
    columns: [
      { header: 'Certificate No.', key: 'certificateNumber' },
      { header: 'Student', key: 'studentNameSnapshot' },
      { header: 'Program', key: 'programNameSnapshot' },
      { header: 'Track', key: 'trackNameSnapshot' },
      { header: 'Issue Date (IST)', key: 'issueDateIst' },
      { header: 'Status', key: 'status' },
    ],
    rows: certs.map((c) => ({
      certificateNumber: c.certificateNumber,
      studentNameSnapshot: c.studentNameSnapshot,
      programNameSnapshot: c.programNameSnapshot,
      trackNameSnapshot: c.trackNameSnapshot,
      issueDateIst: formatIstDate(c.issueDate),
      status: c.status,
    })),
  };
}
