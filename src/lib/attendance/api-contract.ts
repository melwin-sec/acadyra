export type AttendanceApiStatus = "present" | "absent" | "cancelled" | "late" | "excused";

export interface AttendanceSubjectOption {
  subjectEnrollmentId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  section: string | null;
  academicTermId: string;
  academicTermName: string;
  termStartsOn: string | null;
  termEndsOn: string | null;
  semester: number | null;
  /** False when the student dropped the subject but its history is kept. */
  active: boolean;
  baseline?: { attended: number; conducted: number; cutoffDate: string } | null;
}

export interface AttendanceRecordView {
  id: string;
  subjectEnrollmentId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  academicTermId: string;
  academicTermName: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  status: AttendanceApiStatus;
  verificationStatus: "unverified" | "verified" | "disputed" | "rejected";
  createdAt: string;
}

export interface AttendanceCounts {
  totalRecordedClasses: number;
  attendedClasses: number;
  absentClasses: number;
  otherStatuses: number;
  attendancePercentage: number | null;
}

export interface AttendanceSubjectSummary extends AttendanceSubjectOption {
  counts: AttendanceCounts;
}

export interface AttendanceSummary {
  overall: AttendanceCounts;
  subjects: AttendanceSubjectSummary[];
}

export interface AttendanceListResponse<T> {
  data: T[];
  meta: {
    count: number;
    nextCursor?: string | null;
  };
}

/**
 * Subjects come back with every semester the student has attendance data for,
 * so the viewer can offer a semester filter without a second request.
 */
export interface AttendanceSubjectCatalogResponse {
  data: AttendanceSubjectOption[];
  meta: {
    count: number;
    semesters: number[];
  };
}

export interface AttendanceDataResponse<T> {
  data: T;
}

export interface AttendanceErrorResponse {
  error: {
    code: string;
    message: string;
  };
}
