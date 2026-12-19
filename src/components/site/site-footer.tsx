import Link from "next/link";
import { AcadyraLogo } from "@/components/brand/acadyra-logo";

const links = [
  { href: "/", label: "Home" },
  { href: "/app", label: "Student workspace" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/help", label: "Help Center" },
  { href: "/contact", label: "Contact and Support" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface text-muted">
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <AcadyraLogo variant="compact" showTagline />
            <p className="mt-2 text-sm">Academic Intelligence Platform</p>
          </div>
          <nav aria-label="Footer navigation" className="flex max-w-xl flex-wrap gap-x-5 gap-y-1 text-sm">
            {links.map(link => <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-brand-indigo">{link.label}</Link>)}
          </nav>
        </div>
        <p className="text-xs leading-6">© 2026 ACADYRA. An independent BitGL product. Not affiliated with or endorsed by KTU.</p>
      </div>
    </footer>
  );
}
