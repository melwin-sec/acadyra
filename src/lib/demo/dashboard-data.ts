import type { AcademicContext } from "@/lib/academic/model";
import { calculateAttendanceSummary } from "@/lib/attendance/calculations";
import type {
  AttendanceSessionRecord,
  AttendanceStatus,
} from "@/lib/attendance/model";

export type DemoAttendanceStatus = AttendanceStatus;

export interface DemoSubject {
  id: string;
  name: string;
  identifier: string;
}

export type DemoAttendanceSession = AttendanceSessionRecord;

export interface DemoTimetableEntry {
  id: string;
  subjectId: string;
  day: string;
  time: string;
  endTime?: string;
  location?: string;
}

export interface DashboardDemoData {
  academicContext: AcademicContext;
  subjects: readonly DemoSubject[];
  attendanceSessions: readonly DemoAttendanceSession[];
  upcomingClasses: readonly DemoTimetableEntry[];
}

export interface SubjectAttendanceSummary extends DemoSubject {
  recordedSessions: number;
  presentSessions: number;
  absentSessions: number;
  attendancePercentage: number | null;
}

export interface DashboardAttendanceSummary {
  recordedSessions: number;
  presentSessions: number;
  absentSessions: number;
  attendancePercentage: number | null;
  subjects: SubjectAttendanceSummary[];
}

export const DEMO_ACADEMIC_CONTEXT_ID = "illustrative-academic-context";

function createIllustrativeAttendanceSessions(
  sessions: readonly Pick<
    AttendanceSessionRecord,
    "id" | "subjectId" | "status"
  >[],
): AttendanceSessionRecord[] {
  return sessions.map<AttendanceSessionRecord>((session, index) => ({
    ...session,
    sessionDate: new Date(Date.UTC(2026, 9, index + 1))
      .toISOString()
      .slice(0, 10),
    origin: "illustrative-demo",
    verificationStatus: "illustrative",
    academicContextId: DEMO_ACADEMIC_CONTEXT_ID,
  }));
}

export const dashboardDemoData = {
  academicContext: {
    programme: {
      value: "B.Tech (illustrative)",
      verificationStatus: "illustrative",
      sourceIds: [],
    },
    branch: {
      value: "Computer Science (illustrative)",
      verificationStatus: "illustrative",
      sourceIds: [],
    },
    scheme: {
      value: "Sample scheme",
      verificationStatus: "illustrative",
      sourceIds: [],
    },
    semester: {
      value: "Semester 3 (illustrative)",
      verificationStatus: "illustrative",
      sourceIds: [],
    },
  },
  subjects: [
    {
      id: "subject-computing",
      name: "Computing foundations",
      identifier: "DEMO-CS01",
    },
    {
      id: "subject-mathematics",
      name: "Applied mathematics",
      identifier: "DEMO-MA01",
    },
    {
      id: "subject-systems",
      name: "Digital systems",
      identifier: "DEMO-EC01",
    },
    {
      id: "subject-communication",
      name: "Technical communication",
      identifier: "DEMO-HU01",
    },
  ],
  attendanceSessions: createIllustrativeAttendanceSessions([
    { id: "session-01", subjectId: "subject-computing", status: "present" },
    { id: "session-02", subjectId: "subject-computing", status: "present" },
    { id: "session-03", subjectId: "subject-computing", status: "present" },
    { id: "session-04", subjectId: "subject-computing", status: "absent" },
    { id: "session-05", subjectId: "subject-computing", status: "present" },
    { id: "session-06", subjectId: "subject-mathematics", status: "present" },
    { id: "session-07", subjectId: "subject-mathematics", status: "present" },
    { id: "session-08", subjectId: "subject-mathematics", status: "absent" },
    { id: "session-09", subjectId: "subject-mathematics", status: "present" },
    { id: "session-10", subjectId: "subject-mathematics", status: "present" },
    { id: "session-11", subjectId: "subject-systems", status: "present" },
    { id: "session-12", subjectId: "subject-systems", status: "absent" },
    { id: "session-13", subjectId: "subject-systems", status: "present" },
    { id: "session-14", subjectId: "subject-systems", status: "absent" },
    { id: "session-15", subjectId: "subject-systems", status: "present" },
    {
      id: "session-16",
      subjectId: "subject-communication",
      status: "present",
    },
    {
      id: "session-17",
      subjectId: "subject-communication",
      status: "present",
    },
    {
      id: "session-18",
      subjectId: "subject-communication",
      status: "present",
    },
    {
      id: "session-19",
      subjectId: "subject-communication",
      status: "present",
    },
    {
      id: "session-20",
      subjectId: "subject-communication",
      status: "absent",
    },
  ]),
  upcomingClasses: [
    {
      id: "class-01",
      subjectId: "subject-computing",
      day: "Monday",
      time: "09:00",
      endTime: "10:00",
      location: "Room 204",
    },
    {
      id: "class-02",
      subjectId: "subject-mathematics",
      day: "Tuesday",
      time: "10:00",
      endTime: "11:00",
      location: "Room 112",
    },
    {
      id: "class-03",
      subjectId: "subject-systems",
      day: "Wednesday",
      time: "11:00",
      endTime: "12:00",
      location: "Lab 2",
    },
  ],
} satisfies DashboardDemoData;

export function getDashboardAttendanceSummary(
  data: DashboardDemoData = dashboardDemoData,
): DashboardAttendanceSummary {
  const summary = calculateAttendanceSummary(
    data.attendanceSessions,
    data.subjects.map((subject) => subject.id),
  );

  return {
    recordedSessions: summary.conductedSessions,
    presentSessions: summary.presentSessions,
    absentSessions: summary.absentSessions,
    attendancePercentage: summary.attendancePercentage,
    subjects: data.subjects.map((subject) => {
      const subjectSummary = summary.subjects[subject.id];
      return {
        ...subject,
        recordedSessions: subjectSummary.conductedSessions,
        presentSessions: subjectSummary.presentSessions,
        absentSessions: subjectSummary.absentSessions,
        attendancePercentage: subjectSummary.attendancePercentage,
      };
    }),
  };
}
