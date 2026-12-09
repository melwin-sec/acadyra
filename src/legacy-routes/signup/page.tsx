import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create an account",
};

export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-5 py-12">
      <h1 className="text-3xl font-semibold text-brand-navy">
        Create an account
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Confirm your email to finish creating your ACADYRA account.
      </p>
      <div className="mt-6 rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
        <SignupForm />
      </div>
      <p className="mt-5 text-sm text-muted">
        Already have an account?{" "}
        <Link className="font-medium text-brand-indigo underline" href="/login">
          Sign in
        </Link>
      </p>
    </main>
  );
}
