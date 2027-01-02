import { BrandLogo } from "@/components/brand/brand-logo";
import Link from "next/link";
import { WorkspaceLinkStatus } from "./workspace-link-status";
import { previewPath, previewConfig } from "@/lib/foundation-preview/config";
import { avatarFeatureEnabled } from "./profile/avatar-contract";
import { WorkspaceProfileOwner } from "./workspace-profile-photo";

const sections = [
  { id: "dashboard", label: "Home", suffix: "" },
  { id: "attendance", label: "Attendance", suffix: "/attendance" },
  { id: "timetable", label: "Timetable", suffix: "/timetable" },
  { id: "subjects", label: "Subjects", suffix: "/subjects" },
  { id: "insights", label: "Insights", suffix: "/insights" },
] as const;

type PrimarySection = (typeof sections)[number]["id"];
type CurrentSection = PrimarySection | "settings" | "profile";
type IconSection = PrimarySection;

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
          <path d="M3 10 12 2.8 21 10v10a1 1 0 0 1-1 1h-5.5v-7h-5v7H4a1 1 0 0 1-1-1Z" />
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
          <path d="M9 17v-1c0-1.2-3-2.5-3-6a6 6 0 0 1 12 0c0 3.5-3 4.8-3 6v1M9 19h6m-5 2.5h4M9.5 10l1.8 1.8 3.4-3.6" />
          <path d="M12 1v1M4.2 3.5l1.2 1.2M1 10h2m18 0h2m-4.4-5.3 1.2-1.2M3 16l1.5-1M19.5 15l1.5 1" />
        </>
      )}
    </svg>
  );
}

function sectionHref(
  section: (typeof sections)[number],
  history?: string,
) {

  const archive = history && section.id !== "dashboard"
    ? `?history=${encodeURIComponent(history)}`
    : "";
  return `${previewPath}${section.suffix}${archive}`;
}

export function WorkspaceNav({
  current,
  history,
  profileOwnerId,
}: {
  current: CurrentSection;
  history?: string;
  profileOwnerId?: string;
}) {
  return (
    <div className="foundation-navigation">
      {profileOwnerId && avatarFeatureEnabled(previewConfig(process.env), process.env) && <WorkspaceProfileOwner ownerId={profileOwnerId} />}
      <nav aria-label="Student workspace" className="foundation-nav">
        <div className="foundation-nav-brand" aria-hidden="true">
          <BrandLogo alt="" width={165} height={34} />
          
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
                  aria-label={section.label}
                >
                  {content}
                </span>
              );
            }

            const href = sectionHref(section, history);
            const props = {
              className: classes,
              href,
              "aria-label": section.label,
            };
            return <Link key={section.id} {...props} prefetch={history ? false : "auto"}>{content}<WorkspaceLinkStatus /></Link>;
          })}
        </div>
      </nav>
    </div>
  );
}
