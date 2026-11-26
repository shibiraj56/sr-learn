import type { AuthUser } from './auth.js';
import type { InternshipStatus, StudentTrackAssignmentDTO } from './track.js';

export interface StudentProfileDTO {
  id: string;
  userId: string;
  phone: string | null;
  collegeName: string | null;
  department: string | null;
  graduationYear: number | null;
  internshipStartDate: string | null;
  internshipEndDate: string | null;
  internshipStatus: InternshipStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StudentDTO extends AuthUser {
  studentProfile: StudentProfileDTO | null;
  trackAssignment: StudentTrackAssignmentDTO | null;
  trackAssignments?: StudentTrackAssignmentDTO[];
}

export interface StudentListResponse {
  students: StudentDTO[];
  total: number;
}
