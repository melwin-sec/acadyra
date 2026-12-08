import Link from "next/link";
import { AcadyraLogo } from "@/components/brand/acadyra-logo";

export default function Home() {
  return (
    <main className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <AcadyraLogo />
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-10 items-center justify-center rounded-[var(--radius-button)] px-3 text-sm font-medium text-brand-navy underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex min-h-10 items-center justify-center rounded-[var(--radius-button)] bg-brand-navy px-4 text-sm font-medium text-on-brand transition-colors hover:bg-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto flex min-h-[calc(100dvh-4.5rem)] max-w-5xl items-center px-5 py-16 sm:px-8 sm:py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-[0.14em] text-brand-indigo uppercase">
            KTU attendance tracker
          </p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-brand-navy sm:text-5xl">
            Keep attendance simple.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg">
            Mark each class, then see a clear record of your attendance by
            subject. ACADYRA only counts classes you have recorded.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-button)] bg-brand-navy px-5 py-3 text-sm font-medium text-on-brand transition-colors hover:bg-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              Create an account
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-button)] border border-border bg-surface px-5 py-3 text-sm font-medium text-brand-navy transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
            >
              Log in
            </Link>
          </div>
          <p className="mt-8 text-sm leading-6 text-muted">
            ACADYRA is an independent product and is not affiliated with or
            endorsed by KTU.
          </p>
        </div>
      </section>
    </main>
  );
}
