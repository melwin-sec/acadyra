"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function InsightsTarget({ children }: { children: ReactNode }) {
  const targetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const focusFragment = () => {
      if (window.location.hash !== "#insights") return;
      const target = targetRef.current;
      if (!target) return;

      target.focus({ preventScroll: true });
      target.scrollIntoView({
        block: "start",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
    };

    focusFragment();
    window.addEventListener("hashchange", focusFragment);
    window.addEventListener("popstate", focusFragment);
    return () => {
      window.removeEventListener("hashchange", focusFragment);
      window.removeEventListener("popstate", focusFragment);
    };
  }, []);

  return (
    <section
      ref={targetRef}
      id="insights"
      tabIndex={-1}
      aria-labelledby="insights-heading"
      className="attendance-insights-target"
    >
      <h2 id="insights-heading" className="text-xl font-semibold">Attendance insights</h2>
      {children}
    </section>
  );
}
