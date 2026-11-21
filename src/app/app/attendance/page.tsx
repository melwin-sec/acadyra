import type { Metadata } from "next";
import { AttendanceDashboard } from "@/components/app/attendance/attendance-dashboard";
import {
  DEMO_ACADEMIC_CONTEXT_ID,
  dashboardDemoData,
} from "@/lib/demo/dashboard-data";

export const metadata: Metadata = {
  title: "Attendance",
};

export default function AttendancePage() {
  return (
    <AttendanceDashboard
      subjects={dashboardDemoData.subjects}
      academicContextId={DEMO_ACADEMIC_CONTEXT_ID}
    />
  );
}
