import { Suspense, type ReactNode } from "react";
import { WorkspaceLoading } from "./workspace-loading";
import { EntryFooterIcon } from "./entry-icons";
import Link from "next/link";
import { WorkspaceLinkStatus } from "./workspace-link-status";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeSync } from "./theme-control";
import "./workspace.css";
import "./dashboard.css";

// The existing verified pages own authentication and navigation. The account
// shortcut carries no private data and is exposed only when they render navigation.
export default function FoundationLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<WorkspaceLoading message="Opening Acadyra…" />}>
    <div className="foundation-workspace">
      <ThemeSync />
      <a className="foundation-skip" href="#foundation-main">Skip to content</a>
      <header className="foundation-header">
        <div className="foundation-header-inner">
          <div className="foundation-header-lockup">
            <BrandLogo className="foundation-brand-mark" width={146} height={30} />
          </div>
          <span className="foundation-header-context">Student workspace</span>
          <div className="foundation-account-shortcuts">
          <Link href="/app/profile" prefetch={false} className="foundation-profile-link" aria-label="Profile">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="9" r="3"/><path d="M5.5 19c1-3 3.5-4.5 6.5-4.5s5.5 1.5 6.5 4.5"/></svg>
            <WorkspaceLinkStatus />
          </Link>
          <Link href="/app/settings" prefetch={false} className="foundation-profile-link" aria-label="Settings"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m10 3 4 0 .7 3 2 .9 2.7-1.5 2 3.5-2.2 2v2.2l2.2 2-2 3.5-2.7-1.5-2 .9-.7 3h-4l-.7-3-2-.9-2.7 1.5-2-3.5 2.2-2v-2.2l-2.2-2 2-3.5 2.7 1.5 2-.9Z"/><circle cx="12" cy="12" r="3"/></svg><WorkspaceLinkStatus /></Link>
          </div>
        </div>
      </header>
      {/* Reveal the actual destination with its shell; no intermediate visual page. */}
      {children}
      <nav className="foundation-entry-links" aria-label="Footer navigation">
        <Link href="/privacy" aria-label="Privacy Policy" title="Privacy Policy"><EntryFooterIcon href="/privacy" /></Link>
        <Link href="/terms" aria-label="Terms of Service" title="Terms of Service"><EntryFooterIcon href="/terms" /></Link>
        <Link href="/help" aria-label="Help Center" title="Help Center"><EntryFooterIcon href="/help" /></Link>
        <Link href="/contact" aria-label="Contact and Support" title="Contact and Support"><EntryFooterIcon href="/contact" /></Link>
      </nav>
    </div>
    </Suspense>
  );
}
