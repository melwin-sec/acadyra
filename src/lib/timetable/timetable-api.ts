import "server-only";

import { connection } from "next/server";
import { getAuthenticatedAccount } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { createTimetableHandlers } from "./api-handlers";
import { createTimetableRepository } from "./api-repository";

const handlers = createTimetableHandlers(async () => {
  const account = await getAuthenticatedAccount();
  if (!account) return { kind: "unauthenticated" };
  if (!account.studentProfile) return { kind: "student-profile-required" };
  return {
    kind: "authenticated",
    actor: { studentProfileId: account.studentProfile.id },
  };
}, createTimetableRepository(prisma));

export const timetableApi = {
  list: async (request: Request) => {
    await connection();
    return handlers.list(request);
  },
};
