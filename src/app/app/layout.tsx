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
            <p>Beyond the Classroom.</p>
          </div>
          <div className="foundation-header-trailing">
            <span className="foundation-header-context">Student workspace</span>
            <ThemeControl />
          </div>
        </div>
      </header>
      <div className="foundation-banner">Academic workspace · CSE · KTU 2024</div>
      {children}
      <SiteFooter />
    </div>
  );
}
