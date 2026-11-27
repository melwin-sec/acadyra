"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { AcadyraLogo } from "@/components/brand/acadyra-logo";
import { signOut } from "@/app/actions/auth";
import {
  appNavigation,
  primaryNavigation,
  secondaryNavigation,
} from "@/components/app/app-navigation";

interface AppShellProps {
  accountEmail: string;
  accountName: string | null;
  children: ReactNode;
}

function isCurrentRoute(pathname: string, href: string) {
  return pathname === href;
}

function NavigationLink({
  href,
  label,
  pathname,
  compact = false,
  onNavigate,
}: {
  href: string;
  label: string;
  pathname: string;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const isActive = isCurrentRoute(pathname, href);

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      onClick={onNavigate}
      className={`flex min-h-11 items-center rounded-[var(--radius-button)] text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none ${
        compact ? "justify-center px-2 text-center" : "px-3"
      } ${
        isActive
          ? "bg-brand-indigo/10 font-semibold text-brand-navy"
          : "text-muted hover:bg-surface-muted hover:text-brand-navy"
      }`}
    >
      {label}
    </Link>
  );
}

function StudentProfilePlaceholder({
  accountEmail,
  accountName,
}: {
  accountEmail: string;
  accountName: string | null;
}) {
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-surface-muted p-3">
      <p className="text-sm font-medium text-brand-navy">Student profile</p>
      <p className="mt-1 truncate text-xs leading-5 text-muted">
        {accountName || accountEmail}
      </p>
      <form action={signOut} className="mt-2">
        <button
          type="submit"
          className="min-h-9 rounded px-2 text-xs font-medium text-brand-indigo underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}

function DesktopSidebar({
  pathname,
  accountEmail,
  accountName,
}: {
  pathname: string;
  accountEmail: string;
  accountName: string | null;
}) {
  return (
    <aside
      aria-label="Application sidebar"
      className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-surface px-4 py-6 lg:flex"
    >
      <Link
        href="/"
        aria-label="ACADYRA public home"
        className="mb-9 ml-2 w-fit rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)]"
      >
        <AcadyraLogo showTagline />
      </Link>
      <nav aria-label="Application navigation" className="flex-1">
        <p className="px-3 pb-3 text-xs font-semibold tracking-[0.12em] text-muted uppercase">
          Workspace
        </p>
        <ul className="space-y-1">
          {appNavigation.map(({ href, label }) => (
            <li key={href}>
              <NavigationLink
                href={href}
                label={label}
                pathname={pathname}
              />
            </li>
          ))}
        </ul>
      </nav>
      <StudentProfilePlaceholder
        accountEmail={accountEmail}
        accountName={accountName}
      />
    </aside>
  );
}

function AppHeader({
  pathname,
  drawerOpen,
  onOpenNavigation,
}: {
  pathname: string;
  drawerOpen: boolean;
  onOpenNavigation: () => void;
}) {
  const currentLabel =
    appNavigation.find(({ href }) => isCurrentRoute(pathname, href))?.label ??
    "Student workspace";

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur lg:pl-64">
      <a
        href="#application-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-button)] focus:bg-surface focus:px-4 focus:py-3 focus:font-medium focus:text-brand-navy focus:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
      >
        Skip to content
      </a>
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <Link
          href="/"
          aria-label="ACADYRA public home"
          className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)] lg:hidden"
        >
          <AcadyraLogo variant="compact" />
        </Link>
        <p className="min-w-0 flex-1 truncate text-right text-xs font-medium text-muted sm:hidden">
          {currentLabel}
        </p>
        <p className="hidden text-sm font-medium text-brand-navy lg:block">
          {currentLabel}
        </p>
        <p className="hidden text-sm text-muted sm:block lg:ml-auto">
          Student application
        </p>
        <button
          type="button"
          aria-label="Open more destinations"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          aria-controls="mobile-navigation-drawer"
          onClick={onOpenNavigation}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-button)] border border-border bg-surface text-brand-navy transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none lg:hidden"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="size-5"
          >
            <path
              strokeLinecap="round"
              d="M4 6.5h16M4 12h16M4 17.5h16"
            />
          </svg>
        </button>
      </div>
    </header>
  );
}

function MobileBottomNavigation({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Primary application navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface px-[max(0.5rem,env(safe-area-inset-left))] pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] lg:hidden"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-around gap-1">
        {primaryNavigation.map(({ href, label }) => {
          const isActive = isCurrentRoute(pathname, href);

          return (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-[var(--radius-button)] px-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] ${
                  isActive
                    ? "bg-brand-indigo/10 text-brand-navy"
                    : "text-muted hover:bg-surface-muted hover:text-brand-navy"
                }`}
              >
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="size-1 rounded-full bg-brand-indigo"
                  />
                ) : null}
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MobileNavigationDrawer({
  pathname,
  open,
  onClose,
  accountEmail,
  accountName,
}: {
  pathname: string;
  open: boolean;
  onClose: () => void;
  accountEmail: string;
  accountName: string | null;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id="mobile-navigation-drawer"
      aria-label="More application destinations"
      onCancel={onClose}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      onClick={closeOnBackdrop}
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(20rem,85vw)] max-w-none border-0 bg-transparent p-0 text-foreground shadow-2xl backdrop:bg-black/40"
    >
      <div className="flex h-full flex-col border-r border-border bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <AcadyraLogo showTagline />
            <p className="mt-5 text-xs font-semibold tracking-[0.12em] text-muted uppercase">
              More destinations
            </p>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={onClose}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--radius-button)] border border-border text-brand-navy transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
          >
            <span aria-hidden="true" className="text-2xl leading-none">
              &times;
            </span>
          </button>
        </div>
        <nav aria-label="More application destinations" className="mt-4 flex-1">
          <ul className="space-y-1">
            {secondaryNavigation.map(({ href, label }) => (
              <li key={href}>
                <NavigationLink
                  href={href}
                  label={label}
                  pathname={pathname}
                  onNavigate={onClose}
                />
              </li>
            ))}
          </ul>
        </nav>
        <StudentProfilePlaceholder
          accountEmail={accountEmail}
          accountName={accountName}
        />
      </div>
    </dialog>
  );
}

export function AppShell({
  children,
  accountEmail,
  accountName,
}: AppShellProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-background">
      <DesktopSidebar
        pathname={pathname}
        accountEmail={accountEmail}
        accountName={accountName}
      />
      <div className="min-h-dvh lg:pl-64">
        <AppHeader
          pathname={pathname}
          drawerOpen={drawerOpen}
          onOpenNavigation={() => setDrawerOpen(true)}
        />
        <main
          id="application-main"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl px-4 py-6 pb-28 sm:px-6 sm:py-8 lg:px-10 lg:pb-10"
        >
          {children}
        </main>
      </div>
      <MobileBottomNavigation pathname={pathname} />
      <MobileNavigationDrawer
        pathname={pathname}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        accountEmail={accountEmail}
        accountName={accountName}
      />
    </div>
  );
}
