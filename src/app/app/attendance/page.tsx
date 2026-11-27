import type { Metadata } from "next";
import { AttendanceDashboard } from "@/components/app/attendance/attendance-dashboard";

export const metadata: Metadata = {
  title: "Attendance",
};

export default function AttendancePage() {
  return <AttendanceDashboard />;
}
