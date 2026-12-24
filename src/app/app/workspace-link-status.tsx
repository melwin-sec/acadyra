"use client";

import { useLinkStatus } from "next/link";

export function WorkspaceLinkStatus() {
  const { pending } = useLinkStatus();
  return <span className="foundation-link-status" data-pending={pending ? "true" : "false"} role={pending ? "status" : undefined} aria-hidden={pending ? undefined : true}>
    <span className="sr-only">{pending ? "Opening page…" : ""}</span>
  </span>;
}
