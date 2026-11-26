import type { StudentDTO } from './student.js';
import type { InternshipBatchDTO, StudentTrackAssignmentDTO } from './track.js';

export interface TrackDistributionItem {
  trackId: string;
  trackName: string;
  studentCount: number;
}

export interface AdminDashboardSummary {
  stats: {
    totalStudents: number;
    activeStudents: number;
    inactiveStudents: number;
    upcomingInternships: number;
    activeInternships: number;
    completedInternships: number;
    totalTracks: number;
    activeTracks: number;
    totalBatches: number;
  };
  recentStudents: StudentDTO[];
  trackDistribution: TrackDistributionItem[];
  recentAssignments: StudentTrackAssignmentDTO[];
}

export interface StudentDashboardData {
  student: StudentDTO;
  assignedTrack: StudentTrackAssignmentDTO | null;
  assignedBatch: InternshipBatchDTO | null;
}
