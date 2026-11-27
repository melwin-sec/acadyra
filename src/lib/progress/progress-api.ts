import "server-only";

import { connection } from "next/server";
import { getAuthenticatedAccount } from "@/lib/auth/dal";
import { prisma } from "@/lib/prisma";
import { createProgressHandlers } from "./api-handlers";
import { createProgressRepository } from "./api-repository";

const handlers = createProgressHandlers(async () => {
  const account = await getAuthenticatedAccount();
  if (!account) return { kind: "unauthenticated" };
  if (!account.studentProfile) return { kind: "student-profile-required" };
  return {
    kind: "authenticated",
    actor: { studentProfileId: account.studentProfile.id },
  };
}, createProgressRepository(prisma));

export const progressApi = {
  list: async (request: Request) => {
    await connection();
    return handlers.list(request);
  },
};
