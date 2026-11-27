export type AttendanceApiStatus = "present" | "absent" | "late" | "excused";

export interface AttendanceSubjectOption {
  subjectEnrollmentId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  section: string | null;
  academicTermId: string;
  academicTermName: string;
  termStartsOn: string;
  termEndsOn: string;
  semester: number | null;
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

export interface AttendanceDataResponse<T> {
  data: T;
}

export interface AttendanceErrorResponse {
  error: {
    code: string;
    message: string;
  };
}
