export const INTERNSHIP_STATUSES = ['UPCOMING', 'ACTIVE', 'COMPLETED', 'CANCELLED'] as const;

export type InternshipStatus = (typeof INTERNSHIP_STATUSES)[number];

export interface InternshipTrackDTO {
  id: string;
  name: string;
  description: string;
  recommendedDurationWeeks: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    assignments: number;
    batches?: number;
  };
}

export interface InternshipBatchDTO {
  id: string;
  code: string;
  name: string;
  trackId: string;
  startDate: string;
  endDate: string;
  status: InternshipStatus;
  createdAt: string;
  updatedAt: string;
  track?: InternshipTrackDTO;
  _count?: {
    assignments: number;
  };
}

export interface StudentTrackAssignmentDTO {
  id: string;
  studentId: string;
  trackId: string;
  batchId: string | null;
  assignedBy: string;
  assignedAt: string;
  endedAt: string | null;
  isCurrent: boolean;
  notes: string | null;
  track: InternshipTrackDTO;
  batch?: InternshipBatchDTO | null;
  assignedByUser?: {
    id: string;
    fullName: string;
    email: string;
  };
  student?: {
    id: string;
    fullName: string;
    email: string;
  };
}
