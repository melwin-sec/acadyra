import { Suspense, type ReactNode } from "react";
import { WorkspaceLoading } from "./workspace-loading";
import { EntryFooterIcon } from "./entry-icons";
import Link from "next/link";
import { WorkspaceLinkStatus } from "./workspace-link-status";
import { WorkspaceProfilePhoto, WorkspaceProfileProvider } from "./workspace-profile-photo";
import { AccountRouteHeader } from "./account-route-header";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeSync } from "./theme-control";
import "./workspace.css";
import "./dashboard.css";
import "./account-shell.css";

// The existing verified pages own authentication and navigation. The account
// shortcut is exposed only when they render navigation; its photo is loaded
// by the existing owner-checked endpoint after an active route registers.
export default function FoundationLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<WorkspaceLoading message="Opening Acadyra…" />}>
    <WorkspaceProfileProvider>
    <div className="foundation-workspace">
      <ThemeSync />
      <a className="foundation-skip" href="#foundation-main">Skip to content</a>
      <AccountRouteHeader>
      <header className="foundation-header">
        <div className="foundation-header-inner">
          <div className="foundation-header-lockup">
            <BrandLogo className="foundation-brand-mark" width={146} height={30} />
          </div>
          <span className="foundation-header-context">Student workspace</span>
          <div className="foundation-account-shortcuts">
          <Link href="/app/profile" prefetch={false} className="foundation-profile-link" aria-label="Profile">
            <WorkspaceProfilePhoto />
            <WorkspaceLinkStatus />
          </Link>
          </div>
        </div>
      </header>
      </AccountRouteHeader>
      {/* Reveal the actual destination with its shell; no intermediate visual page. */}
      {children}
      <nav className="foundation-entry-links" aria-label="Footer navigation">
        <Link href="/privacy" aria-label="Privacy Policy" title="Privacy Policy"><EntryFooterIcon href="/privacy" /></Link>
        <Link href="/terms" aria-label="Terms of Service" title="Terms of Service"><EntryFooterIcon href="/terms" /></Link>
        <Link href="/help" aria-label="Help Center" title="Help Center"><EntryFooterIcon href="/help" /></Link>
        <Link href="/contact" aria-label="Contact and Support" title="Contact and Support"><EntryFooterIcon href="/contact" /></Link>
      </nav>
    </div>
    </WorkspaceProfileProvider>
    </Suspense>
  );
}
