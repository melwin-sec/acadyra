import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { requireStudentAccount } from "@/lib/auth/dal";
import { ACADYRA_INSTITUTION } from "@/lib/institution";
import { SettingsPage } from "@/components/app/settings/settings-page";
import { PageLoading } from "@/components/app/page-loading";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsRoute() {
  return <Suspense fallback={<PageLoading page="settings" />}><SettingsContent /></Suspense>;
}

async function SettingsContent() {
  await connection();
  const account = await requireStudentAccount();

  return (
    <SettingsPage
      profile={{
        email: account.email,
        fullName: account.name,
        group: account.studentProfile?.studentGroup ?? null,
        semester: account.studentProfile?.currentSemester ?? null,
        admissionYear: account.studentProfile?.admissionYear ?? null,
        attendanceTarget: account.studentProfile?.attendanceTarget ?? 75,
        collegeName: ACADYRA_INSTITUTION.college.name,
        departmentName: ACADYRA_INSTITUTION.department.name,
        departmentCode: ACADYRA_INSTITUTION.department.code,
      }}
    />
  );
}
