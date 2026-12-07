import "server-only";

import type { Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { prisma } from "../prisma";
import { createSupabaseServerClient } from "../supabase/server";

const accountInclude = {
  studentProfile: {
    include: {
      enrollments: {
        where: { status: "ACTIVE" },
        take: 1,
        include: {
          registrations: {
            where: { status: "REGISTERED" },
            take: 1,
            include: {
              subjectEnrollments: {
                where: { status: { in: ["REGISTERED", "AUDIT"] } },
                take: 1,
              },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.UserInclude;

export async function getAuthenticatedAccount() {
  const supabase = await createSupabaseServerClient();
  let result: Awaited<ReturnType<typeof supabase.auth.getClaims>>;

  try {
    result = await supabase.auth.getClaims();
  } catch (error) {
    console.warn("Supabase session verification failed for an account lookup.", {
      name: error instanceof Error ? error.name : typeof error,
      code:
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : undefined,
    });
    return null;
  }

  const { data, error } = result;

  if (error) {
    console.warn("Supabase session verification returned an account lookup error.", {
      name: error instanceof Error ? error.name : typeof error,
      code:
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : undefined,
    });
    return null;
  }
  const authId = data?.claims?.sub;

  if (typeof authId !== "string") {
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
  const hasSubjectEnrollment =
    account.studentProfile?.enrollments.some((enrollment) =>
      enrollment.registrations.some(
        (registration) => registration.subjectEnrollments.length > 0,
      ),
    ) ?? false;
  if (!hasSubjectEnrollment) redirect("/onboarding/student");
  return account;
}
