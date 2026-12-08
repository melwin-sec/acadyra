import { connection } from "next/server";
import { requireStudentAccount } from "@/lib/auth/dal";
import { localToday } from "@/lib/attendance/attendance-date";
import { TimetablePlanner } from "@/components/app/timetable/timetable-planner";

export default async function TimetablePage() {
  await connection();
  const account = await requireStudentAccount();
  return <TimetablePlanner today={localToday()} target={account.studentProfile?.attendanceTarget ?? 75} />;
}
