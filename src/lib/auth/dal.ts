import "server-only";

import type { RoleName } from "@prisma/client";
import { redirect } from "next/navigation";
import { prisma } from "../prisma";
import { createSupabaseServerClient } from "../supabase/server";
import { hasAnyRole } from "./authorization";

const accountInclude = {
  studentProfile: true,
  roles: { include: { role: true } },
} as const;

export async function getAuthenticatedAccount() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const authId = data?.claims?.sub;

  if (error || typeof authId !== "string") {
    return null;
  }

  return prisma.user.findUnique({
    where: { authId },
    include: accountInclude,
  });
}

export async function requireAuthenticatedAccount() {
  const account = await getAuthenticatedAccount();
  if (!account) redirect("/login");
  return account;
}

export async function requireStudentAccount() {
  const account = await requireAuthenticatedAccount();
  if (!account.studentProfile) redirect("/onboarding/student");
  return account;
}

export async function requireRole(...allowedRoles: RoleName[]) {
  const account = await requireAuthenticatedAccount();
  const assignedRoles = account.roles.map(({ role }) => role.name);

  if (!hasAnyRole(assignedRoles, allowedRoles)) {
    redirect("/app");
  }

  return account;
}
