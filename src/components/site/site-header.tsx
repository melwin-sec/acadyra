import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { BrandSymbol } from "@/components/brand/brand-symbol";
import styles from "./public.module.css";
import { LandingAppearanceToggle } from "@/app/app/theme-control";

export function SiteHeader({ landing = false }: { landing?: boolean }) {
  return <>
    <a href="#public-main" className={styles.skip}>Skip to content</a>
    <header className={styles.header}>
      <div className={`${styles.container} ${styles.headerInner}`}>
        <div className={styles.brand}>
          <Link href="/" aria-label="ACADYRA home">
            {landing ? <span className={styles.landingWordmark} aria-hidden="true"><BrandSymbol variant="auto" alt="" width={34} height={31}/><span>Acadyra</span></span> : <BrandLogo />}
          </Link>
          {!landing && <span className={styles.tagline}>Attendance and leave planning.</span>}
        </div>
        {landing && <nav className={styles.landingHeaderNav} aria-label="Public navigation">
          <Link href="/help">Help</Link>
          <LandingAppearanceToggle className={styles.landingTheme}/>
        </nav>}
        {!landing && <nav className={styles.nav} aria-label="Public navigation">
          <Link href="/help" className={styles.link}>Help Center</Link>
          <Link href="/app" prefetch={null} className={styles.action}>Open ACADYRA</Link>
        </nav>}
      </div>
    </header>
  </>;
}
