import Link from "next/link";
import { AcadyraLogo } from "@/components/brand/acadyra-logo";
import { SiteFooter } from "@/components/site/site-footer";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <AcadyraLogo />
          <Link href="/app" className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-button)] bg-brand-indigo px-4 text-sm font-medium text-on-brand transition-colors hover:bg-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]">
            Get started
          </Link>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-8 px-4 py-12 sm:px-8 sm:py-20 lg:grid-cols-2">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-[0.14em] text-brand-indigo uppercase">
            Academic intelligence · KTU attendance tracker
          </p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Keep attendance simple.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg">
            Mark each class, then see a clear record of your attendance by
            subject. ACADYRA only counts classes you have recorded.
          </p>
          <div className="mt-8">
            <Link href="/app" className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-button)] bg-brand-navy px-5 py-3 text-sm font-medium text-on-brand transition-colors hover:bg-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]">
              Open ACADYRA
            </Link>
          </div>
          <p className="mt-8 text-sm leading-6 text-muted">
            ACADYRA is an independent product and is not affiliated with or
            endorsed by KTU.
          </p>
        </div>
        <section aria-label="Workspace features" className="grid min-w-0 gap-3 rounded-[var(--radius-panel)] border border-border bg-surface p-4 sm:p-6">
          <p className="text-sm font-semibold text-muted">YOUR ACADEMIC WORKSPACE</p>
          {[
            ["Attendance", "Record class outcomes and review subject-wise attendance."],
            ["Timetable", "Organize weekly classes, period timings and schedule exceptions."],
            ["Subjects", "Manage your assigned subjects and attendance preferences."],
          ].map(([title, description]) => <div key={title} className="rounded-xl border border-border bg-surface-muted p-4"><h2 className="font-semibold text-foreground">{title}</h2><p className="mt-2 text-sm leading-6 text-muted">{description}</p></div>)}
          <Link href="/help" className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4">Explore the Help Center</Link>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
