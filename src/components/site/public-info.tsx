import type { ReactNode } from "react";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import styles from "./public.module.css";

export const supportEmail = "acadyra.support@gmail.com";

export function SupportEmail() {
  return <a className="break-all ux-link" href={"mailto:" + supportEmail}>{supportEmail}</a>;
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className={styles.section}><h2>{title}</h2>{children}</section>;
}

export function PublicInfo({ title, intro, children }: { title: string; intro: string; children?: ReactNode }) {
  return <div className={styles.shell}>
    <SiteHeader />
    <main id="public-main" tabIndex={-1} className={styles.reading}>
      <article className={styles.article}>
        <header>
          <p className={styles.eyebrow}>ACADYRA · Information</p>
          <h1 className="ux-page-title">{title}</h1>
          <p className="ux-description">{intro}</p>
        </header>
        {children}
      </article>
    </main>
    <SiteFooter />
  </div>;
}
