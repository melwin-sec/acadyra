import Link from "next/link";
import type { Viewport } from "next";
import { LandingViewport } from "@/components/site/landing-viewport";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import styles from "@/components/site/public.module.css";

// Route-specific viewport: use the device width and expose safe-area insets.
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover", themeColor: "#000000" };

const features = ["Attendance", "Timetable", "Subjects", "Insights"] as const;

type Feature = (typeof features)[number];

function FeatureIcon({ feature }: { feature: Feature }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {feature === "Attendance" && <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18m5 5 3 3 5-5"/></>}
    {feature === "Timetable" && <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 17h3M15 14h2M15 17h2"/></>}
    {feature === "Subjects" && <><path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Z"/><path d="M12 6v14"/></>}
    {feature === "Insights" && <><path d="M4 3v17h17M8 15l4-4 3 2 5-7M16 6h4v4"/></>}
  </svg>;
}

export default function Home() {
  return (
    <div className={`${styles.shell} ${styles.landingShell}`} data-landing="single-screen">
      <LandingViewport />
      <SiteHeader landing />
      <main id="public-main" tabIndex={-1} className={`${styles.container} ${styles.landingMain}`}>
        <div className={styles.hero}>
          <div>
            <h1 className={styles.title}>Stay on track. <span>Study smarter.</span></h1>
            <p className={styles.landingDisclosure} data-landing-disclosure>{"Manage KTU CSE attendance and timetables. Google Sign-In uses your email and basic profile to identify your account."}</p>
            <div className={styles.actions}>
              <Link href="/app" prefetch={null} className={styles.action}>Get started <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <figure className={styles.productPreview} aria-labelledby="preview-caption">
            <figcaption id="preview-caption" className={styles.previewHeading}>Your academic day</figcaption>
            <ul className={styles.previewList}>
              {features.map(title => <li key={title} className={styles.previewRow}>
                <span className={styles.previewIcon}><FeatureIcon feature={title}/></span>
                <span className={styles.previewLabel}>{title}</span>
              </li>)}
            </ul>
          </figure>
        </div>
      </main>
      <SiteFooter landing />
    </div>
  );
}
