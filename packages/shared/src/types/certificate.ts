export const COMPLETION_STATUSES = [
  'NOT_ELIGIBLE',
  'ELIGIBLE',
  'PENDING_APPROVAL',
  'APPROVED',
  'REJECTED',
] as const;
export type CompletionStatus = (typeof COMPLETION_STATUSES)[number];

export const COMPLETION_REQUIREMENT_TYPES = [
  'COURSE_COMPLETION',
  'QUIZ_SCORE',
  'ASSIGNMENT_APPROVAL',
  'PROJECT_COMPLETION',
  'INTERNSHIP_DURATION',
  'OVERALL_SCORE',
] as const;
export type CompletionRequirementType = (typeof COMPLETION_REQUIREMENT_TYPES)[number];

export const CERTIFICATE_STATUSES = ['ISSUED', 'REVOKED'] as const;
export type CertificateStatus = (typeof CERTIFICATE_STATUSES)[number];

export const CERTIFICATE_TYPES = ['INTERNSHIP_COMPLETION', 'TRACK_EXCELLENCE'] as const;
export type CertificateType = (typeof CERTIFICATE_TYPES)[number];

export const CRITERION_STATUSES = ['COMPLETED', 'PENDING', 'NOT_CONFIGURED'] as const;
export type CriterionStatus = (typeof CRITERION_STATUSES)[number];

export interface CompletionCriterionResultDTO {
  requirementType: CompletionRequirementType;
  label: string;
  isRequired: boolean;
  status: CriterionStatus;
  met: boolean;
  currentValue: string;
  targetValue: string;
  missingReason: string | null;
}

export interface CompletionEvaluationBreakdownDTO {
  criteria: CompletionCriterionResultDTO[];
  missingRequirements: string[];
  courseProgressPercentage: number;
  completedLessons: number;
  totalLessons: number;
  quizAveragePercentage: number;
  passedQuizzes: number;
  requiredQuizzesCount: number;
  approvedAssignments: number;
  requiredAssignmentsCount: number;
  completedProjects: number;
  requiredProjectsCount: number;
  overallScorePercentage: number;
  durationCompleted: boolean;
}

export interface CompletionRequirementDTO {
  id: string;
  batchId: string | null;
  batchName: string | null;
  trackId: string | null;
  trackName: string | null;
  requirementType: CompletionRequirementType;
  isRequired: boolean;
  minimumScore: number | null;
  configuration: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface InternshipCompletionDTO {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  trackAssignmentId: string | null;
  batchId: string | null;
  batchName: string | null;
  batchCode: string | null;
  trackId: string | null;
  trackName: string | null;
  internshipStartDate: string | null;
  internshipEndDate: string | null;
  status: CompletionStatus;
  eligibilityPercentage: number;
  totalScore: number;
  maximumScore: number;
  completionDate: string | null;
  requestedAt: string | null;
  reviewedAt: string | null;
  reviewedById: string | null;
  reviewedByName: string | null;
  rejectionReason: string | null;
  adminNotes: string | null;
  breakdown: CompletionEvaluationBreakdownDTO;
  certificates: CertificateDTO[];
  latestCertificate: CertificateDTO | null;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateTemplateDTO {
  id: string;
  name: string;
  isDefault: boolean;
  title: string;
  organizationName: string;
  companyLogoUrl: string | null;
  tagline: string;
  description: string;
  signatureName: string;
  signatureDesignation: string;
  secondSignatureName: string | null;
  secondSignatureDesignation: string | null;
  backgroundStyle: string;
  primaryColor: string;
  secondaryColor: string;
  footerText: string;
  showVerificationQr: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CertificateDTO {
  id: string;
  completionId: string;
  studentId: string;
  templateId: string | null;
  certificateNumber: string;
  verificationToken: string;
  certificateType: CertificateType;
  title: string;
  studentNameSnapshot: string;
  programNameSnapshot: string;
  trackNameSnapshot: string;
  durationSnapshot: string;
  issueDate: string;
  completionDate: string;
  issuedById: string;
  issuedByName: string | null;
  status: CertificateStatus;
  revokedAt: string | null;
  revocationReason: string | null;
  replacedByCertificateId: string | null;
  replacesCertificateId: string | null;
  correctionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCertificateVerificationDTO {
  valid: boolean;
  status: 'VALID' | 'REVOKED' | 'INVALID';
  certificateNumber: string | null;
  studentName: string | null;
  programName: string | null;
  trackName: string | null;
  duration: string | null;
  issueDate: string | null;
  completionDate: string | null;
  issuingOrganization: string | null;
  tagline: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
}
