import "server-only";

import { Prisma } from "@prisma/client";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { prisma } from "../prisma";
import {
  AccountLinkConflictError,
  mapVerifiedAuthIdentity,
} from "./account-mapping";

export async function syncAcadyraAccount(authUser: SupabaseUser) {
  return mapVerifiedAuthIdentity(authUser, {
    async upsertByAuthId({ authId, email, name }) {
      try {
        return await prisma.user.upsert({
          where: { authId },
          create: { authId, email, name },
          // Profile edits are student-owned; Auth metadata may contain an older name.
          update: { email },
          select: {
            id: true,
            authId: true,
            email: true,
            name: true,
          },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002"
        ) {
          throw new AccountLinkConflictError();
        }

        throw error;
      }
    },
  });
}
