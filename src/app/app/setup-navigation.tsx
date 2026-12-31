"use client";

import { useEffect } from "react";
import { useFormStatus } from "react-dom";

export function SetupBackArrow() {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="m12 5-7 7 7 7M5 12h14"/></svg>;
}
export function SetupBackButton() {
  const { pending } = useFormStatus();
  return <button type="submit" className="entry-setup-back" aria-label="Back to sign-in" title="Back to sign-in" disabled={pending} aria-busy={pending || undefined}><SetupBackArrow /></button>;
}

// This is a tab-continuity UX guard, not authentication. The page and setup
// mutations independently check the verified OAuth deadline on the server.
export function SetupJourneyGuard({ expiresAt, fromGoogle }: { expiresAt: number; fromGoogle: boolean }) {
  useEffect(() => {
    const key = "acadyra-setup-journey";
    const marker = String(expiresAt);
    const restart = () => window.location.replace("/app");
    // A browser reload or history restoration is a new setup visit, not
    // an ordinary client navigation between the two steps.
    const navigation = window.performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    if (navigation?.type === "reload" || navigation?.type === "back_forward") {
      restart();
      return;
    }
    try {
      if (fromGoogle) {
        sessionStorage.setItem(key, marker);
        // Consume the callback's visual notice on the current history entry.
        // Subsequent continuation URLs need the tab's existing marker.
        const url = new URL(window.location.href);
        url.searchParams.delete("notice");
        window.history.replaceState(window.history.state, "", url);
      } else if (sessionStorage.getItem(key) !== marker) {
        restart();
        return;
      }
    } catch { /* Unavailable tab storage: the server deadline still applies. */ }
    if (Date.now() >= expiresAt) {
      restart();
      return;
    }
    const check = () => { if (Date.now() >= expiresAt) restart(); };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) restart(); else check(); };
    const timer = window.setTimeout(restart, Math.max(0, expiresAt - Date.now()));
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", check);
    };
  }, [expiresAt, fromGoogle]);
  return null;
}
