"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedAccount } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";

export async function saveAttendanceTarget(
  _previous: { error?: string; success?: boolean },
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const raw = formData.get("target");
  if (typeof raw !== "string" || !/^\d{2,3}$/u.test(raw)) {
    return { error: "Enter a whole-number target between 75 and 100." };
  }
  const target = Number(raw);
  if (target < 75 || target > 100) {
    return { error: "Enter a whole-number target between 75 and 100." };
  }
  const account = await requireAuthenticatedAccount();
  if (!account.studentProfile) return { error: "Complete your student profile first." };
  try {
    await prisma.studentProfile.update({
      where: { userId: account.id },
      data: { attendanceTarget: target },
    });
    revalidatePath("/app/settings");
    revalidatePath("/app/attendance");
    revalidatePath("/app/timetable");
    return { success: true };
  } catch {
    return { error: "Could not save your attendance target. Please try again." };
  }
}
