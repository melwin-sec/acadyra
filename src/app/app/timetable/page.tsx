import { connection } from "next/server";
import { Suspense } from "react";
import { requireStudentAccount } from "@/lib/auth/dal";
import { localToday } from "@/lib/attendance/attendance-date";
import { TimetablePlanner } from "@/components/app/timetable/timetable-planner";
import { PageLoading } from "@/components/app/page-loading";

export default function TimetablePage() {
  return <Suspense fallback={<PageLoading page="timetable" />}><TimetableContent /></Suspense>;
}

async function TimetableContent() {
  await connection();
  const account = await requireStudentAccount();
  return <TimetablePlanner today={localToday()} target={account.studentProfile?.attendanceTarget ?? 75} />;
}
