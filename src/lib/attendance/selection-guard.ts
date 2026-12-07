import "server-only";

import {
  CatalogueIncompleteError,
  getSemesterSubjectPlan,
} from "@/lib/academic/subject-selection";
import { isSelectionPending } from "@/lib/academic/selection-rules";
import { prisma } from "@/lib/prisma";
import type { AttendanceActor } from "./api-handlers";

/**
 * Server-side gate for marking attendance: true while the student's current
 * semester still has an unfilled required choice. A broken published catalogue
 * is reported on the subjects page instead of blocking saved attendance.
 */
export async function hasPendingAttendanceSelection(
  actor: AttendanceActor,
): Promise<boolean> {
  const profile = await prisma.studentProfile.findUnique({
    where: { id: actor.studentProfileId },
    select: { branchId: true, currentSemester: true },
  });
  if (!profile?.branchId || profile.currentSemester === null) return false;

  try {
    const plan = await getSemesterSubjectPlan(
      actor.studentProfileId,
      profile.branchId,
      profile.currentSemester,
    );
    return isSelectionPending(plan.groups, plan.selected);
  } catch (error) {
    if (error instanceof CatalogueIncompleteError) return false;
    throw error;
  }
}
