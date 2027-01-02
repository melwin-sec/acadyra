import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import styles from "./public.module.css";

const links = [["/", "Home"], ["/app", "Student workspace"], ["/help", "Help Center"], ["/contact", "Contact and Support"], ["/privacy", "Privacy Policy"], ["/terms", "Terms of Service"]] as const;

const landingLinks = [["/privacy", "Privacy Policy", "Privacy Policy"], ["/terms", "Terms", "Terms of Service"], ["/contact", "Contact", "Contact and Support"]] as const;

export function SiteFooter({ landing = false }: { landing?: boolean }) {
  if (landing) return <footer className={styles.footer}>
    <div className={`${styles.container} ${styles.landingFooter}`}>
      <p className={styles.landingCopyright}>© {new Date().getUTCFullYear()} Acadyra<span>Independent of KTU.</span></p>
      <nav aria-label="Footer navigation" className={styles.landingFooterNav}>
        {landingLinks.map(([href, text, label]) => <Link key={href} href={href} aria-label={label} title={label}>{text}</Link>)}
      </nav>
    </div>
  </footer>;

  return <footer className={styles.footer}>
    <div className={styles.container}>
      <div className={styles.compactFooter}>
        <BrandLogo width={146} height={30} />
        <nav aria-label="Footer navigation" className={styles.compactFooterNav}>
          {links.map(([href, label]) => <Link key={href} href={href} prefetch={href === "/app" ? false : null}>{label}</Link>)}
        </nav>
      </div>
      <p className={styles.legal}>© 2026 ACADYRA. An independent BitGL product. Not affiliated with or endorsed by KTU.</p>
    </div>
  </footer>;
}
