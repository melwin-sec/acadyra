import { BrandLogo } from "@/components/brand/brand-logo";
import Link from "next/link";
import { previewPath } from "@/lib/foundation-preview/config";
import { previewSignOut } from "./actions";
import { InsightsLink } from "./insights-link";

const sections = [
  { id: "dashboard", label: "Home", fullLabel: "Dashboard", suffix: "" },
  { id: "attendance", label: "Attendance", suffix: "/attendance" },
  { id: "timetable", label: "Timetable", suffix: "/timetable" },
  { id: "subjects", label: "Subjects", suffix: "/subjects" },
  { id: "insights", label: "Insights", suffix: "/attendance#insights" },
] as const;

type PrimarySection = (typeof sections)[number]["id"];
type CurrentSection = Exclude<PrimarySection, "insights"> | "settings";
type IconSection = PrimarySection | "settings";

function NavIcon({ section }: { section: IconSection }) {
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
      {section === "insights" && (
        <>
          <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
          <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" />
        </>
      )}
      {section === "settings" && (
        <>
          <circle cx="12" cy="8" r="3.25" />
          <path d="M5 20c.7-3.2 3.2-5 7-5s6.3 1.8 7 5" />
        </>
      )}
    </svg>
  );
}

function sectionHref(
  section: (typeof sections)[number],
  current: CurrentSection,
  history?: string,
) {
  if (section.id === "insights") {
    if (current === "attendance") return "#insights";
    return `${previewPath}/attendance${history ? `?history=${encodeURIComponent(history)}` : ""}#insights`;
  }

  const archive = history && section.id !== "dashboard"
    ? `?history=${encodeURIComponent(history)}`
    : "";
  return `${previewPath}${section.suffix}${archive}`;
}

export function WorkspaceNav({
  current,
  history,
}: {
  current: CurrentSection;
  history?: string;
}) {
  const settings = current === "settings" ? (
    <span
      aria-current="page"
      className="foundation-nav-item foundation-current"
      aria-label="Settings"
    >
      <NavIcon section="settings" />
      <span className="foundation-nav-label">Settings</span>
    </span>
  ) : (
    <Link
      href={`${previewPath}/settings`}
      className="foundation-nav-item foundation-nav-account-item"
    >
      <NavIcon section="settings" />
      <span className="foundation-nav-label">Settings</span>
    </Link>
  );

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
            const isCurrent = current === section.id;
            const classes = `foundation-nav-item${isCurrent ? " foundation-current" : ""}`;
            if (isCurrent) {
              return (
                <span
                  key={section.id}
                  aria-current="page"
                  className={classes}
                  aria-label={section.id === "dashboard" ? section.fullLabel : undefined}
                >
                  {content}
                </span>
              );
            }

            const href = sectionHref(section, current, history);
            const props = {
              className: classes,
              href,
              "aria-label": section.id === "dashboard" ? section.fullLabel : undefined,
            };
            return section.id === "insights" ? (
              <InsightsLink key={section.id} {...props}>{content}</InsightsLink>
            ) : (
              <Link key={section.id} {...props}>{content}</Link>
            );
          })}
        </div>
        <div className="foundation-nav-account">
          {settings}
          {current !== "dashboard" && (
            <form action={previewSignOut}>
              <button type="submit" className="foundation-signout">
                Sign out
              </button>
            </form>
          )}
        </div>
      </nav>
    </div>
  );
}
