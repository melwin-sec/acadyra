import Link from "next/link";
import { BrandSymbol } from "@/components/brand/brand-symbol";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="public-main" tabIndex={-1} className="ux-state-shell" data-system-state="not-found">
        <div className="ux-state-panel">
          <BrandSymbol alt="" />
          <p className="ux-state-kicker">404 · Page not found</p>
          <h1 className="ux-state-heading">This page is not available</h1>
          <p className="ux-description">The address may be incorrect or the page may have moved. Choose a destination below to continue.</p>
          <div className="ux-state-actions">
            <Link className="ux-state-link ux-state-primary" href="/">Return home</Link>
            <Link className="ux-state-link" href="/app">Open ACADYRA workspace</Link>
            <Link className="ux-state-link" href="/help">Help Center</Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
