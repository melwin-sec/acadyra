import { BrandLogo } from "@/components/brand/brand-logo";
import Link from "next/link";
import { previewPath } from "@/lib/foundation-preview/config";
import { previewSignOut } from "./actions";

// UI-02: presentation-only navigation. Keep the existing destinations and
// history query behavior; no auth or data-access logic belongs in this file.
const sections = [
  { id: "dashboard", label: "Home", fullLabel: "Dashboard", suffix: "" },
  { id: "attendance", label: "Attendance", fullLabel: "Attendance", suffix: "/attendance" },
  { id: "timetable", label: "Timetable", fullLabel: "Timetable", suffix: "/timetable" },
  { id: "subjects", label: "Subjects", fullLabel: "Subjects", suffix: "/subjects" },
  { id: "settings", label: "Settings", fullLabel: "Settings", suffix: "/settings" },
] as const;

type Section = (typeof sections)[number]["id"];

function NavIcon({ section }: { section: Section }) {
  return (
    <svg
      className="foundation-nav-icon"
      viewBox="0 0 24 24"
      width="21"
      height="21"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {section === "dashboard" && (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1.4" />
          <rect x="14" y="3" width="7" height="7" rx="1.4" />
          <rect x="3" y="14" width="7" height="7" rx="1.4" />
          <rect x="14" y="14" width="7" height="7" rx="1.4" />
        </>
      )}
      {section === "attendance" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M7 3v4M17 3v4M3 10h18m-12 6 2.5 2.5L16 14" />
        </>
      )}
      {section === "timetable" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M7 3v4M17 3v4M3 10h18M8 14h3M8 18h3M15 14h2M15 18h2" />
        </>
      )}
      {section === "subjects" && (
        <>
          <path d="M12 6.5c-2.1-1.5-4.8-1.7-8-1v13c3.2-.7 5.9-.5 8 1 2.1-1.5 4.8-1.7 8-1v-13c-3.2-.7-5.9-.5-8 1Z" />
          <path d="M12 6.5v13" />
        </>
      )}
      {section === "settings" && (
        <>
          <path d="M10.5 2.8h3l.5 2.2 1.8.8 1.9-1.1 2.1 2.1-1.1 1.9.8 1.8 2.2.5v3l-2.2.5-.8 1.8 1.1 1.9-2.1 2.1-1.9-1.1-1.8.8-.5 2.2h-3l-.5-2.2-1.8-.8-1.9 1.1-2.1-2.1 1.1-1.9-.8-1.8-2.2-.5v-3l2.2-.5.8-1.8-1.1-1.9 2.1-2.1 1.9 1.1 1.8-.8.5-2.2Z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

export function WorkspaceNav({
  current,
  history,
}: {
  current: Section;
  history?: string;
}) {
  return (
    <div className="foundation-navigation">
      <nav aria-label="Student workspace" className="foundation-nav">
        <div className="foundation-nav-brand" aria-hidden="true">
          <BrandLogo alt="" width={165} height={34} />
          <span>Beyond the Classroom.</span>
        </div>
        <div className="foundation-nav-items">
          {sections.map((section) => {
            const content = (
              <>
                <NavIcon section={section.id} />
                <span className="foundation-nav-label">{section.label}</span>
              </>
            );
            const classes = `foundation-nav-item${section.id === current ? " foundation-current" : ""}`;
            return section.id === current ? (
              <span key={section.id} aria-current="page" className={classes} aria-label={section.fullLabel}>
                {content}
              </span>
            ) : (
              <Link
                key={section.id}
                className={classes}
                href={
                  previewPath +
                  section.suffix +
                  (history && section.id !== "dashboard" && section.id !== "settings"
                    ? "?history=" + encodeURIComponent(history)
                    : "")
                }
                aria-label={section.fullLabel}
              >
                {content}
              </Link>
            );
          })}
        </div>
      </nav>
      {current !== "dashboard" && (
        <div className="foundation-nav-account">
          <form action={previewSignOut}>
            <button type="submit" className="foundation-signout">
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
