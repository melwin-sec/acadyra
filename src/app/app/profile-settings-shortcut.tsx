"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WorkspaceLinkStatus } from "./workspace-link-status";

// Settings is reached through Profile, not the global workspace header.
// The persistent shell follows the active route, not retained hidden page DOM.
export function ProfileSettingsShortcut() {
  const pathname = usePathname();
  if (pathname !== "/app/profile") return null;
  return (
    <Link href="/app/settings" prefetch={false} className="foundation-profile-link" aria-label="Settings"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m10 3 4 0 .7 3 2 .9 2.7-1.5 2 3.5-2.2 2v2.2l2.2 2-2 3.5-2.7-1.5-2 .9-.7 3h-4l-.7-3-2-.9-2.7 1.5-2-3.5 2.2-2v-2.2l-2.2-2 2-3.5 2.7 1.5 2-.9Z"/><circle cx="12" cy="12" r="3"/></svg><WorkspaceLinkStatus /></Link>
  );
}
