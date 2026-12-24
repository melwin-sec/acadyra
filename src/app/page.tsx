import Link from "next/link";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import styles from "@/components/site/public.module.css";

const features = [
  ["Attendance", "Mark classes and review your records."],
  ["Timetable", "Plan your week and manage schedule changes."],
  ["Subjects", "Organize your semester and attendance targets."],
  ["Insights", "Explore safe absences and recovery plans."],
] as const;

type Feature = (typeof features)[number][0];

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
      <SiteHeader landing />
      <main id="public-main" tabIndex={-1} className={`${styles.container} ${styles.landingMain}`}>
        <div className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Academic intelligence for KTU CSE</p>
            <h1 className={styles.title}>Stay on track. <span>Study smarter.</span></h1>
            <p className={styles.description}>Your attendance, timetable and subjects in one place. Plan ahead with attendance intelligence.</p>
            <div className={styles.actions}>
              <Link href="/app" prefetch={null} className={styles.action}>Get started <span aria-hidden="true">→</span></Link>
            </div>
            <p className={styles.disclaimer}>Only recorded classes count toward attendance.</p>
          </div>
          <figure className={styles.productPreview} aria-labelledby="preview-caption">
            <div className={styles.previewTop}>
              <span>ACADYRA</span>
              <span className={styles.previewDot} aria-hidden="true" />
            </div>
            <figcaption id="preview-caption" className={styles.previewCaption}>Workspace preview</figcaption>
            <div className={styles.previewHeading}>Your academic day</div>
            <ul className={styles.previewList}>
              {features.map(([title, description]) => <li key={title} className={styles.previewRow}>
                <span className={styles.previewIcon}><FeatureIcon feature={title}/></span>
                <div><h2>{title}</h2><p>{description}</p></div>
              </li>)}
            </ul>
          </figure>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
