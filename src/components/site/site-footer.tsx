import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import styles from "./public.module.css";

const links = [["/", "Home"], ["/app", "Student workspace"], ["/help", "Help Center"], ["/contact", "Contact and Support"], ["/privacy", "Privacy Policy"], ["/terms", "Terms of Service"]] as const;

const landingLinks = [["/privacy", "Privacy Policy"], ["/terms", "Terms of Service"], ["/contact", "Contact and Support"]] as const;

function FooterIcon({ href }: { href: (typeof landingLinks)[number][0] }) {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {href === "/privacy" && <><path d="M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z"/><path d="m9 12 2 2 4-4"/></>}
    {href === "/terms" && <><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/></>}
    {href === "/contact" && <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>}
  </svg>;
}

export function SiteFooter({ landing = false }: { landing?: boolean }) {
  if (landing) return <footer className={styles.footer}>
    <div className={`${styles.container} ${styles.landingFooter}`}>
      <p className={styles.landingCopyright}>© 2026 ACADYRA</p>
      <nav aria-label="Footer navigation" className={styles.landingFooterNav}>
        {landingLinks.map(([href, label]) => <Link key={href} href={href} aria-label={label} title={label}><FooterIcon href={href}/><span className={styles.landingFooterLabel}>{label}</span></Link>)}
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
