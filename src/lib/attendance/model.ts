import type { AcademicVerificationStatus } from "@/lib/academic/model";

export type AttendanceStatus = "present" | "absent";

export type AttendanceRecordOrigin =
  | "illustrative-demo"
  | "local-entry"
  | "backend"
  | "backend-import";

export type AttendanceVerificationStatus = AcademicVerificationStatus;

export interface AttendanceSessionRecord {
  id: string;
  subjectId: string;
  sessionDate: string;
  status: AttendanceStatus;
  origin: AttendanceRecordOrigin;
  verificationStatus: AttendanceVerificationStatus;
  academicContextId: string | null;
}

export interface AttendanceCounts {
  conductedSessions: number;
  presentSessions: number;
  absentSessions: number;
  attendancePercentage: number | null;
}

export interface SubjectAttendanceCounts extends AttendanceCounts {
  subjectId: string;
}

export interface AttendanceSummary extends AttendanceCounts {
  subjects: Record<string, SubjectAttendanceCounts>;
  invalidRecordCount: number;
  missingSubjectReferenceCount: number;
}

export interface AttendanceTargetProjection {
  currentAttendancePercentage: number | null;
  targetAchieved: boolean | null;
  canReachTarget: boolean | null;
  requiredAdditionalPresentSessions: number | null;
  projectedAttendancePercentage: number | null;
}

