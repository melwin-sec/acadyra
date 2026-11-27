export type TimetableWeekday =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export interface TimetableEntryView {
  id: string;
  courseOfferingId: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  section: string | null;
  weekday: TimetableWeekday;
  startTime: string;
  endTime: string;
  location: string | null;
}

export interface TimetableExceptionView {
  id: string;
  exceptionDate: string;
  type: "cancelled" | "rescheduled" | "room_changed";
  reason: string | null;
}

export interface TimetableView {
  id: string;
  name: string;
  studentEnrollmentId: string;
  academicTermId: string;
  academicTermName: string;
  curriculumId: string | null;
  entries: TimetableEntryView[];
  exceptions: TimetableExceptionView[];
}
