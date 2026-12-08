"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { signOut } from "@/app/actions/auth";
import { AcadyraLogo } from "@/components/brand/acadyra-logo";
import { appNavigation } from "@/components/app/app-navigation";

interface AppShellProps {
  accountEmail: string;
  accountName: string | null;
  children: ReactNode;
}

function NavigationLink({ href, label, pathname, compact = false }: {
  href: string;
  label: string;
  pathname: string;
  compact?: boolean;
}) {
  const active = pathname === href;

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 items-center rounded-[var(--radius-button)] text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none ${compact ? "justify-center px-1 text-xs sm:px-3 sm:text-sm" : "px-3"} ${active ? "bg-brand-indigo/10 text-brand-navy" : "text-muted hover:bg-surface-muted hover:text-brand-navy"}`}
    >
      {label}
    </Link>
  );
}

function AccountControls({ accountEmail, accountName }: {
  accountEmail: string;
  accountName: string | null;
}) {
  return (
    <div className="border-t border-border pt-4">
      <p className="truncate text-sm font-medium text-brand-navy">
        {accountName || accountEmail}
      </p>
      {accountName ? <p className="mt-1 truncate text-xs text-muted">{accountEmail}</p> : null}
      <form action={signOut} className="mt-3">
        <button
          type="submit"
          className="min-h-10 rounded-[var(--radius-button)] px-2 text-sm font-medium text-brand-indigo underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}

export function AppShell({ children, accountEmail, accountName }: AppShellProps) {
  const pathname = usePathname();
  const currentLabel = appNavigation.find((item) => item.href === pathname)?.label ?? "Attendance";

  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border bg-surface px-4 py-6 lg:flex">
        <Link href="/" aria-label="ACADYRA home" className="mb-10 ml-2 w-fit rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)]">
          <AcadyraLogo showTagline />
        </Link>
        <nav aria-label="Application navigation" className="flex-1">
          <ul className="space-y-1">
            {appNavigation.map(({ href, label }) => (
              <li key={href}><NavigationLink href={href} label={label} pathname={pathname} /></li>
            ))}
          </ul>
        </nav>
        <AccountControls accountEmail={accountEmail} accountName={accountName} />
      </aside>

      <div className="min-h-dvh lg:pl-60">
        <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur">
          <a href="#application-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-button)] focus:bg-surface focus:px-4 focus:py-3 focus:font-medium focus:text-brand-navy focus:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]">
            Skip to content
          </a>
          <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-10">
            <Link href="/" aria-label="ACADYRA home" className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)] lg:hidden">
              <AcadyraLogo variant="compact" />
            </Link>
            <p className="text-sm font-medium text-brand-navy">{currentLabel}</p>
            <form action={signOut} className="lg:hidden">
              <button type="submit" className="min-h-10 rounded-[var(--radius-button)] px-2 text-sm font-medium text-brand-indigo underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]">
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main id="application-main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:px-10 lg:pb-10">
          {children}
        </main>
      </div>

      <nav aria-label="Application navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface px-[max(0.5rem,env(safe-area-inset-left))] pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] lg:hidden">
        <ul className="mx-auto grid max-w-sm grid-cols-4 gap-1">
          {appNavigation.map(({ href, label }) => (
            <li key={href}><NavigationLink href={href} label={label} pathname={pathname} compact /></li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
