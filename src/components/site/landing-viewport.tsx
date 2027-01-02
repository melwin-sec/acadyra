"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Keep an installed shortcut's landing shell within its visible viewport.
 * Do not resize the layout to compensate for accessibility/browser zoom. */
export function LandingViewport() {
  const marker = useRef<HTMLSpanElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== "/") return;
    // Previously installed standalone shortcuts may retain the old root URL.
    // Only redirect a document launched at root, not a deliberate in-app Link
    // to the public homepage. No cookie or client-side identity is trusted.
    const navigation = performance.getEntriesByType("navigation")[0];
    const installed = window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (installed && navigation && new URL(navigation.name).pathname === "/" &&
        !window.location.search && !window.location.hash) {
      window.location.replace("/app");
      return;
    }
    // One compatibility probe for old sessions without the root navigation
    // hint. No token, identity or academic data is exposed to the page.
    const controller = new AbortController();
    function resume() {
      void fetch("/app/session-status", {credentials:"same-origin", cache:"no-store", signal:controller.signal, redirect:"error"})
        .then(response => {
          if (!controller.signal.aborted && response.status === 204 && window.location.pathname === "/")
            window.location.replace("/app");
        }).catch(() => { /* A failed probe must leave the public page usable. */ });
    }
    const restore = (event: PageTransitionEvent) => { if (event.persisted) resume(); };
    resume();
    window.addEventListener("pageshow", restore);
    const shell = marker.current?.closest<HTMLElement>('[data-landing="single-screen"]');
    if (!shell) return () => { controller.abort(); window.removeEventListener("pageshow", restore); };
    const root = document.documentElement;
    // Cache Components may retain hidden route DOM. Only the mounted, active
    // landing effect owns document-wide viewport and gesture styling.
    root.dataset.landingActive = "true";
    const visual = window.visualViewport;
    let frame = 0;

    function sync() {
      if (!shell || !shell.isConnected) return;
      if (visual && Math.abs(visual.scale - 1) > .01) return;
      const height = Math.floor(visual?.height ?? window.innerHeight);
      if (height > 0) shell.style.setProperty("--landing-visible-height", height + "px");
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(sync);
    }

    sync();
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    visual?.addEventListener("resize", schedule);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", restore);
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      visual?.removeEventListener("resize", schedule);
      shell.style.removeProperty("--landing-visible-height");
      delete root.dataset.landingActive;
    };
  }, [pathname]);
  return <span ref={marker} hidden aria-hidden="true" />;
}
