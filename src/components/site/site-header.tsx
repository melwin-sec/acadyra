import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { BrandSymbol } from "@/components/brand/brand-symbol";
import styles from "./public.module.css";
import { ReloadButton } from "./reload-button";

export function SiteHeader({ landing = false }: { landing?: boolean }) {
  return <>
    <a href="#public-main" className={styles.skip}>Skip to content</a>
    <header className={styles.header}>
      <div className={`${styles.container} ${styles.headerInner}`}>
        <div className={styles.brand}>
          <Link href="/" aria-label="ACADYRA home">
            {landing ? <span className={styles.landingWordmark} aria-hidden="true"><BrandSymbol variant="inverse" alt="" width={40} height={36}/><span>CADYRA</span></span> : <BrandLogo />}
          </Link>
          {!landing && <span className={styles.tagline}>Beyond the Classroom.</span>}
        </div>
        {landing && <ReloadButton />}
        {!landing && <nav className={styles.nav} aria-label="Public navigation">
          <ReloadButton />
          <Link href="/help" className={styles.link}>Help Center</Link>
          <Link href="/app" prefetch={null} className={styles.action}>Open ACADYRA</Link>
        </nav>}
      </div>
    </header>
  </>;
}
