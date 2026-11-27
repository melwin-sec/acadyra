import { AcadyraLogo } from "@/components/brand/acadyra-logo";
import Link from "next/link";

const navigationLinks = [
  { href: "#why-acadyra", label: "Why ACADYRA" },
  { href: "#attendance", label: "Attendance" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#for-ktu", label: "For KTU" },
];

const navigationLinkClassName =
  "rounded-sm px-1 py-2 text-sm font-medium text-muted transition-colors hover:text-brand-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none";

export function LandingHeader() {
  return (
    <header className="border-b border-border bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-button)] focus:bg-surface focus:px-4 focus:py-3 focus:font-medium focus:text-brand-navy focus:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
      >
        Skip to content
      </a>
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-4 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-10">
        <a
          href="#top"
          aria-label="ACADYRA home"
          className="w-fit rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)]"
        >
          <AcadyraLogo />
        </a>
        <nav aria-label="Primary navigation">
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 lg:justify-end">
            {navigationLinks.map(({ href, label }) => (
              <li key={href}>
                <a href={href} className={navigationLinkClassName}>
                  {label}
                </a>
              </li>
            ))}
            <li>
              <Link href="/login" className={navigationLinkClassName}>
                Sign in
              </Link>
            </li>
            <li>
              <Link href="/signup" className={navigationLinkClassName}>
                Create account
              </Link>
            </li>
            <li>
              <a
                href="#attendance"
                className="inline-flex min-h-10 items-center justify-center rounded-[var(--radius-button)] border border-transparent bg-brand-navy px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
              >
                Explore the approach
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
