import { Children, isValidElement, type ReactNode } from "react";
import Link from "next/link";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import shellStyles from "./public.module.css";
import styles from "./public-info.module.css";

export const supportEmail = "acadyra.support@gmail.com";

export function SupportEmail() {
  return <a className="break-all ux-link" href={"mailto:" + supportEmail}>{supportEmail}</a>;
}

function sectionId(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  const id = sectionId(title);
  return <section className={styles.section} aria-labelledby={id}><h2 id={id} tabIndex={-1}>{title}</h2>{children}</section>;
}

type InfoKind = "help" | "contact" | "legal" | "general";

export function PublicInfo({ title, intro, children, kind = "general" }: { title: string; intro: string; children?: ReactNode; kind?: InfoKind }) {
  const sections = Children.toArray(children).flatMap(child =>
    isValidElement<{ title?: string }>(child) && child.type === InfoSection && typeof child.props.title === "string"
      ? [child.props.title] : []
  );
  return <div className={shellStyles.shell}>
    <SiteHeader />
    <main id="public-main" tabIndex={-1} className={styles.reading} data-info-page={kind}>
      <article className={styles.article}>
        <header className={styles.heading}>
          <p className={styles.eyebrow}>ACADYRA · Information</p>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.intro}>{intro}</p>
        </header>
        {sections.length > 0 && <nav className={styles.contents} aria-label="On this page">
          <p className={styles.contentsTitle}>On this page</p>
          <ul>{sections.map(section => <li key={section}><a href={"#" + sectionId(section)}>{section}</a></li>)}</ul>
        </nav>}
        <div className={styles.body}>
        {children}
        <nav className={styles.infoLinks} aria-label="Related information">
          {title !== "Help Center" && <Link href="/help">Help Center</Link>}
          {title !== "Contact and Support" && <Link href="/contact">Contact and Support</Link>}
          {title !== "Privacy Policy" && <Link href="/privacy">Privacy Policy</Link>}
          {title !== "Terms of Service" && <Link href="/terms">Terms of Service</Link>}
        </nav>
        </div>
      </article>
    </main>
    <SiteFooter />
  </div>;
}
