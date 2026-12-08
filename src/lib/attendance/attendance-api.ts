import "server-only";

import { connection } from "next/server";
import { getAuthenticatedAccount } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { createAttendanceHandlers } from "./api-handlers";
import { createPersonalAttendanceRepository } from "./personal-api-repository";
import { hasPendingAttendanceSelection } from "./selection-guard";

const handlers = createAttendanceHandlers(async () => {
  const account = await getAuthenticatedAccount();
  if (!account) return { kind: "unauthenticated" };
  if (!account.studentProfile) return { kind: "student-profile-required" };

  return {
    kind: "authenticated",
    actor: {
      userId: account.id,
      studentProfileId: account.studentProfile.id,
      currentSemester: account.studentProfile.currentSemester,
    },
  };
}, createPersonalAttendanceRepository(prisma, {
  isSelectionPending: hasPendingAttendanceSelection,
}));

async function requestTime<T>(
  handler: () => Promise<T>,
): Promise<T> {
  await connection();
  return handler();
}

export const attendanceApi = {
  bulk: (request: Request) => requestTime(() => handlers.bulk(request)),
  subjects: (request: Request) =>
    requestTime(() => handlers.subjects(request)),
  records: {
    GET: (request: Request) => requestTime(() => handlers.records.GET(request)),
    POST: (request: Request) => requestTime(() => handlers.records.POST(request)),
  },
  summary: (request: Request) =>
    requestTime(() => handlers.summary(request)),
  record: {
    PATCH: (request: Request) => requestTime(() => handlers.record.PATCH(request)),
  },
};
