import Link from "next/link";
import type { Viewport } from "next";
import { LandingViewport } from "@/components/site/landing-viewport";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import styles from "@/components/site/public.module.css";

// Preserve the installed shortcut and native mobile viewport contract.
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover", themeColor: "#000000" };

const features = [
  { icon: "chart", title: "Attendance intelligence", description: "See your attendance and recovery estimates." },
  { icon: "calendar", title: "Leave planning", description: "Check the impact of missing future classes." },
  { icon: "book", title: "Academic management", description: "Organize subjects, timetables and semesters." },
] as const;

function FeatureIcon({ icon }: { icon: "chart" | "calendar" | "book" | "clock" | "layout" | "arrow" }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {icon === "chart" && <path d="M3 3v17h18M7 15l5-5 4 3 5-7m-5 0h5v5"/>}
    {icon === "calendar" && <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-5"/></>}
    {icon === "book" && <path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14"/>}
    {icon === "clock" && <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-9 3v4l3 1"/></>}
    {icon === "layout" && <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/></>}
    {icon === "arrow" && <path d="M5 12h14m-7-7 7 7-7 7"/>}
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
            <p className={styles.eyebrow}>For KTU CSE students</p>
            <h1 className={styles.title}>Know your attendance. <span>Plan your next leave.</span></h1>
            <p className={styles.description}>Track your classes, see how future absences could affect your attendance, and plan leaves based on your own records.</p>
            <p className={styles.landingDisclosure} id="landing-sign-in-disclosure" data-landing-disclosure>Continue with Google. Sign-in uses your email and basic profile to identify your account.</p>
            <div className={styles.actions}>
              <Link href="/app" prefetch={null} aria-describedby="landing-sign-in-disclosure" className={styles.action}>Get started <FeatureIcon icon="arrow"/></Link>
            </div>
          </div>
          <figure className={styles.productPreview} aria-labelledby="preview-caption">
            <figcaption id="preview-caption" className={styles.landingPreviewTop}>
              <div><h2 className={styles.previewHeading}>Your academic workspace</h2><p>What you can do in Acadyra</p></div>
              <FeatureIcon icon="layout"/>
            </figcaption>
            <ul className={styles.previewList}>
              {features.map(feature => <li key={feature.title} className={styles.previewRow}>
                <span className={styles.previewIcon}><FeatureIcon icon={feature.icon}/></span>
                <div><strong className={styles.previewLabel}>{feature.title}</strong><p>{feature.description}</p></div>
              </li>)}
            </ul>
            <p className={styles.landingJoin}><FeatureIcon icon="clock"/><span><strong>Already mid-semester?</strong> Start with your verified attendance counts.</span></p>
          </figure>
        </div>
      </main>
      <SiteFooter landing />
    </div>
  );
}
