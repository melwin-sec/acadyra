import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { safeLocalRedirect } from "@/lib/auth/redirect";

export const metadata: Metadata = {
  title: "Sign in",
};

type LoginPageProps = {
  searchParams: Promise<{ error?: string; next?: string | string[] }>;
};

async function LoginContent({ searchParams }: LoginPageProps) {
  const { error, next } = await searchParams;
  const redirectPath = safeLocalRedirect(next);
  const notice =
    error === "account-link"
      ? "This identity could not be linked automatically. Contact support."
      : error === "callback"
        ? "The confirmation link is invalid, expired, or was opened in another browser. Try signing in, or start signup again in this browser."
        : error === "unavailable"
          ? "Confirmation is temporarily unavailable. Please sign in or try again later."
        : null;

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-5 py-12">
      <h1 className="text-3xl font-semibold text-brand-navy">Sign in</h1>
      <p className="mt-2 text-sm leading-6 text-muted">
        Sign in to your ACADYRA account.
      </p>
      {notice ? (
        <p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          {notice}
        </p>
      ) : null}
      <div className="mt-6 rounded-[var(--radius-card)] border border-border bg-surface p-5 sm:p-6">
        <LoginForm next={redirectPath} />
      </div>
      <p className="mt-5 text-sm text-muted">
        New to ACADYRA?{" "}
        <Link className="font-medium text-brand-indigo underline" href="/signup">
          Create an account
        </Link>
      </p>
    </main>
  );
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-5 py-12">
          <p className="text-sm text-muted">Loading sign-in…</p>
        </main>
      }
    >
      <LoginContent searchParams={props.searchParams} />
    </Suspense>
  );
}
