import Link from "next/link";
import { AcadyraLogo } from "@/components/brand/acadyra-logo";
import styles from "./public.module.css";

const groups = [
  { title: "Product", links: [["/", "Home"], ["/app", "Student workspace"]] },
  { title: "Support", links: [["/help", "Help Center"], ["/contact", "Contact and Support"]] },
  { title: "Information", links: [["/privacy", "Privacy Policy"], ["/terms", "Terms of Service"]] },
];

export function SiteFooter() {
  return <footer className={styles.footer}>
    <div className={styles.container}>
      <div className={styles.footerGrid}>
        <div><AcadyraLogo showTagline /><p className="ux-description mt-4">Academic Intelligence Platform</p></div>
        <nav aria-label="Footer navigation" className={styles.footerNav}>
          {groups.map(group => <div key={group.title}>
            <h2>{group.title}</h2>
            <ul>{group.links.map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
          </div>)}
        </nav>
      </div>
      <p className={styles.legal}>© 2026 ACADYRA. An independent BitGL product. Not affiliated with or endorsed by KTU.</p>
    </div>
  </footer>;
}
