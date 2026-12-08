import type { Metadata } from "next";
import { connection } from "next/server";
import { AttendanceDashboard } from "@/components/app/attendance/attendance-dashboard";
import {
  CatalogueIncompleteError,
  getSemesterSubjectPlan,
} from "@/lib/academic/subject-selection";
import { isSelectionPending } from "@/lib/academic/selection-rules";
import { requireStudentAccount } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Attendance",
};

export default async function AttendancePage() {
  await connection();
  const account = await requireStudentAccount();
  const profile = account.studentProfile;

  // Incomplete current selections no longer lock the page: they surface as a
  // notice while past semesters and saved attendance stay reachable. A broken
  // catalogue must not block attendance either, so it is reported on the
  // subjects page instead of failing here.
  let pendingSelection = false;
  if (profile?.branchId && profile.currentSemester !== null) {
    try {
      const plan = await getSemesterSubjectPlan(
        profile.id,
        profile.branchId,
        profile.currentSemester,
      );
      pendingSelection = isSelectionPending(plan.groups, plan.selected);
    } catch (error) {
      if (!(error instanceof CatalogueIncompleteError)) throw error;
    }
  }

  return <AttendanceDashboard pendingSelection={pendingSelection} attendanceTarget={profile?.attendanceTarget ?? 75} />;
}
