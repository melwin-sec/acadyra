"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type InsightsLinkProps = Omit<ComponentProps<typeof Link>, "children"> & {
  children: ReactNode;
};

export function InsightsLink({ children, href, ...props }: InsightsLinkProps) {
  return (
    <Link
      href={href}
      {...props}
      onClick={(event) => {
        props.onClick?.(event);
        if (typeof href === "string" && href === "#insights") {
          document.getElementById("insights")?.focus({ preventScroll: true });
        }
      }}
    >
      {children}
    </Link>
  );
}
