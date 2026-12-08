import type { Metadata } from "next";
import { connection } from "next/server";
import { requireStudentAccount } from "@/lib/auth/dal";
import { ACADYRA_INSTITUTION } from "@/lib/institution";
import { SettingsPage } from "@/components/app/settings/settings-page";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsRoute() {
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
