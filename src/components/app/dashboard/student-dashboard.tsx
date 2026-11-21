"use client";

import {
  dashboardDemoData,
  getDashboardAttendanceSummary,
} from "@/lib/demo/dashboard-data";
import {
  AcademicOverview,
  AttendanceAttention,
  AttendanceOverview,
  DashboardHeader,
  DashboardQuickActions,
  DemoDataNotice,
  SubjectAttendanceList,
  UpcomingClasses,
} from "@/components/app/dashboard/dashboard-sections";
import { useAppPreferences } from "@/components/app/app-preferences";

export function StudentDashboard() {
  const { preferences, attendanceSessions } = useAppPreferences();
  const attendanceSummary = getDashboardAttendanceSummary({
    ...dashboardDemoData,
    attendanceSessions,
  });
  const selectedContext = {
    ...dashboardDemoData.academicContext,
    scheme: {
      ...dashboardDemoData.academicContext.scheme,
      value: preferences.scheme,
    },
    programme: {
      ...dashboardDemoData.academicContext.programme,
      value: preferences.programme,
    },
    branch: {
      ...dashboardDemoData.academicContext.branch,
      value: preferences.branch,
    },
    semester: {
      ...dashboardDemoData.academicContext.semester,
      value: preferences.semester,
    },
  };
  const spacing =
    preferences.dashboardDensity === "compact"
      ? "space-y-5 sm:space-y-6"
      : "space-y-8 sm:space-y-10";

  return (
    <div className={spacing} data-density={preferences.dashboardDensity}>
      <DashboardHeader />
      <DemoDataNotice />
      {preferences.dashboardSections.attendance ? (
        <>
          <AttendanceOverview summary={attendanceSummary} />
          <AttendanceAttention />
        </>
      ) : null}
      {preferences.dashboardSections.subjects ? (
        <SubjectAttendanceList subjects={attendanceSummary.subjects} />
      ) : null}
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        {preferences.dashboardSections.timetable ? (
          <UpcomingClasses
            entries={dashboardDemoData.upcomingClasses}
            subjects={dashboardDemoData.subjects}
          />
        ) : null}
        {preferences.dashboardSections.academicContext ? (
          <AcademicOverview context={selectedContext} />
        ) : null}
      </div>
      <DashboardQuickActions />
    </div>
  );
}
