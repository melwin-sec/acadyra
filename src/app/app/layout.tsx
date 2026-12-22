import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/brand-logo";
import ThemeControl from "./theme-control";
import { SiteFooter } from "@/components/site/site-footer";
import "./workspace.css";
import "./dashboard.css";

// Presentation-only shell. Authentication and student navigation remain inside
// the existing protected pages, not in this shared layout.
export default function FoundationLayout({ children }: { children: ReactNode }) {
  return (
    <div className="foundation-workspace">
      <a className="foundation-skip" href="#foundation-main">Skip to content</a>
      <header className="foundation-header">
        <div className="foundation-header-inner">
          <div className="foundation-header-lockup">
            <BrandLogo className="foundation-brand-mark" width={146} height={30} />
            
          </div>
          <div className="foundation-header-trailing">
            
            <ThemeControl />
          </div>
        </div>
      </header>
      {children}
      <div className="foundation-entry-footer"><SiteFooter /></div>
      <nav className="foundation-legal-links" aria-label="Footer navigation">
        <a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Service</a><a href="/help">Help Center</a>
      </nav>
    </div>
  );
}
