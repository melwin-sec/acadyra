"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { ProfileSettingsShortcut } from "./profile-settings-shortcut";

const accountTitles: Readonly<Record<string, string>> = {
  "/app/profile": "Profile",
  "/app/settings": "Settings",
  "/app/profile/edit": "Edit profile",
};
const workspacePaths = new Set(["/app", "/app/attendance", "/app/timetable", "/app/subjects", "/app/insights"]);

export function AccountRouteHeader({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const lastWorkspace = useRef("/app");

  useEffect(() => {
    if (workspacePaths.has(pathname)) lastWorkspace.current = pathname + window.location.search;
  }, [pathname]);

  const title = Object.hasOwn(accountTitles, pathname) ? accountTitles[pathname] : undefined;
  if (!title) return children;

  function goBack() {
    if (pathname === "/app/profile/edit" && Array.from(document.querySelectorAll('[data-account-dirty="true"]')).some(el => el.getClientRects().length > 0) && !window.confirm("Discard unsaved changes?")) return;
    // Never navigate to an external referrer or accept a return URL from the caller.
    router.push(pathname === "/app/profile" ? lastWorkspace.current : "/app/profile");
  }

  return (
    <header className="account-page-header" aria-label={title + " header"}>
      <div className="account-page-header-inner">
        <button type="button" className="account-header-action" aria-label="Back" onClick={goBack}>
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m12 5-7 7 7 7M5 12h14"/></svg>
        </button>
        <span className="account-header-title">{title}</span>
        {pathname === "/app/profile" ? <ProfileSettingsShortcut /> : <span aria-hidden="true" />}
      </div>
    </header>
  );
}
