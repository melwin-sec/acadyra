import Link from "next/link";
import { AcadyraLogo } from "@/components/brand/acadyra-logo";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import styles from "@/components/site/public.module.css";

const features = [
  ["Attendance", "Record class outcomes and review subject-wise attendance."],
  ["Timetable", "Organize weekly classes, period timings and schedule exceptions."],
  ["Subjects", "Manage your assigned subjects and attendance preferences."],
];

export default function Home() {
  return (
    <div className={styles.shell}>
      <SiteHeader landing />
      <main id="public-main" tabIndex={-1} className={styles.container}>
        <div className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>Academic intelligence · KTU attendance tracker</p>
            <h1 className={styles.title}>Keep attendance <span>simple.</span></h1>
            <p className={styles.description}>
              Mark each class, then see a clear record of your attendance by
              subject. ACADYRA only counts classes you have recorded.
            </p>
            <div className={styles.actions}>
              <Link href="/app" className={styles.action}>Open ACADYRA <span aria-hidden="true">→</span></Link>
              <Link href="/help" className={`${styles.action} ${styles.secondary}`}>Explore the Help Center</Link>
            </div>
            <p className={styles.disclaimer}>
              ACADYRA is an independent product and is not affiliated with or
              endorsed by KTU.
            </p>
          </div>
          <div className={styles.visual} aria-hidden="true">
            <AcadyraLogo />
            <p className={styles.visualTitle}>Your academic workspace</p>
            <div className={styles.steps}>
              {features.map(([title], index) => <div key={title} className={styles.step}>
                <span className={styles.number}>0{index + 1}</span><span>{title}</span>
              </div>)}
            </div>
          </div>
        </div>
        <section aria-labelledby="features-title" className={styles.features}>
          <p className={styles.eyebrow}>YOUR ACADEMIC WORKSPACE</p>
          <h2 id="features-title" className="ux-section-title mt-3">Attendance, timetable and subjects</h2>
          <div className={styles.featureGrid}>
            {features.map(([title, description], index) => <div key={title} className={styles.feature}>
              <span aria-hidden="true" className={styles.number}>0{index + 1}</span>
              <h3>{title}</h3><p>{description}</p>
            </div>)}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
