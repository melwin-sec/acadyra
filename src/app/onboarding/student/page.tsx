import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createStudentProfile } from "@/app/actions/auth";
import { requireAuthenticatedAccount } from "@/lib/auth/dal";

async function StudentOnboardingContent() {
  const account = await requireAuthenticatedAccount();
  if (account.studentProfile) redirect("/app");

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-5 py-12">
      <h1 className="text-3xl font-semibold text-brand-navy">
        Set up your student workspace
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        This creates an ACADYRA student profile for your account. It does not
        verify KTU status or create an academic enrollment.
      </p>
      <form action={createStudentProfile} className="mt-6">
        <button
          type="submit"
          className="min-h-11 rounded-[var(--radius-button)] bg-brand-navy px-5 py-3 text-sm font-medium text-white"
        >
          Create student profile
        </button>
      </form>
    </main>
  );
}

export default function StudentOnboardingPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-xl px-5 py-12 text-sm text-muted">
          Loading onboarding…
        </main>
      }
    >
      <StudentOnboardingContent />
    </Suspense>
  );
}
