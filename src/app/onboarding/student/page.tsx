import { Suspense } from "react";
import { connection } from "next/server";
import { StudentOnboardingForm } from "@/components/auth/student-onboarding-form";
import { requireAuthenticatedAccount } from "@/lib/auth/dal";

async function StudentOnboardingContent() {
  await connection();
  const account = await requireAuthenticatedAccount();

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-5 py-12">
      <h1 className="text-3xl font-semibold text-brand-navy">
        Set up your student workspace
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        Add your academic details and confirm the subjects you are taking.
        Your profile is only complete after the enrollment is saved.
      </p>
      <StudentOnboardingForm initialName={account.name ?? ""} />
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
