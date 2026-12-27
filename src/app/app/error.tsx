"use client";
import { BrandSymbol } from "@/components/brand/brand-symbol";
import Link from "next/link";

export default function FoundationError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="foundation-main" tabIndex={-1} className="ux-state-shell" data-system-state="error">
      <div className="ux-state-panel">
        <BrandSymbol alt="" />
        <p className="ux-state-kicker">Workspace recovery</p>
        <h1 className="ux-state-heading">Unable to load this screen</h1>
        <p role="alert" className="ux-message ux-message-error">The workspace encountered an unexpected error. If you submitted a change, check saved records before attempting it again.</p>
        <div className="ux-state-actions">
          <button type="button" className="ux-button ux-premium-primary" onClick={reset}>Try loading again</button>
          <Link className="ux-state-link" href="/app">Return to dashboard</Link>
        </div>
      </div>
    </main>
  );
}
