import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import styles from "./public.module.css";

export function SiteHeader({ landing = false }: { landing?: boolean }) {
  return <>
    <a href="#public-main" className={styles.skip}>Skip to content</a>
    <header className={styles.header}>
      <div className={`${styles.container} ${styles.headerInner}`}>
        <div className={styles.brand}>
          <Link href="/" aria-label="ACADYRA home"><BrandLogo variant={landing ? "inverse" : "auto"} /></Link>
          {!landing && <span className={styles.tagline}>Beyond the Classroom.</span>}
        </div>
        {!landing && <nav className={styles.nav} aria-label="Public navigation">
          <Link href="/help" className={styles.link}>Help Center</Link>
          <Link href="/app" prefetch={null} className={styles.action}>Open ACADYRA</Link>
        </nav>}
      </div>
    </header>
  </>;
}
