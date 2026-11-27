import type { AttendanceSummary } from "../attendance/api-contract";

export interface AcademicProgressView {
  studentEnrollmentId: string;
  academicTermId: string;
  academicTermName: string;
  curriculumId: string | null;
  attendance: AttendanceSummary;
}
