import Link from "next/link";
import type { ReactNode } from "react";
import { AcadyraLogo } from "@/components/brand/acadyra-logo";
import { SiteFooter } from "./site-footer";

export const supportEmail = "acadyra.support@gmail.com";

export function SupportEmail() {
  return <a className="break-all text-brand-blue underline underline-offset-4" href={"mailto:" + supportEmail}>{supportEmail}</a>;
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="space-y-3 border-t border-border pt-5">
    <h2 className="text-xl font-semibold text-foreground">{title}</h2>
    {children}
  </section>;
}

export function PublicInfo({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col bg-background text-foreground">
    <a href="#public-main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-surface focus:p-3">Skip to content</a>
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-8">
        <Link href="/" aria-label="ACADYRA home"><AcadyraLogo showTagline /></Link>
        <Link href="/app" className="inline-flex min-h-11 items-center rounded-lg bg-brand-indigo px-4 py-3 text-sm font-medium text-on-brand">Open ACADYRA</Link>
      </div>
    </header>
    <main id="public-main" tabIndex={-1} className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-8 sm:py-12">
      <article className="min-w-0 space-y-7 rounded-[var(--radius-panel)] border border-border bg-surface p-4 leading-7 break-words sm:p-8">
        <header className="space-y-3">
          <p className="text-xs font-semibold tracking-widest text-brand-indigo uppercase">ACADYRA · Information</p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{title}</h1>
          <p className="text-muted">{intro}</p>
        </header>
        {children}
      </article>
    </main>
    <SiteFooter />
  </div>;
}
