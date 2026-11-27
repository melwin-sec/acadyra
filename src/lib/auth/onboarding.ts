import "server-only";

import { prisma } from "../prisma";
import { createStudentProfileForAuthIdentity } from "./student-profile";

export async function createOwnStudentProfile(verifiedAuthId: string) {
  return createStudentProfileForAuthIdentity(verifiedAuthId, {
    async findAccountByAuthId(authId) {
      return prisma.user.findUnique({
        where: { authId },
        select: { id: true },
      });
    },
    async upsertProfileByUserId(userId) {
      return prisma.studentProfile.upsert({
        where: { userId },
        create: { userId },
        update: {},
        select: { id: true, userId: true },
      });
    },
  });
}
