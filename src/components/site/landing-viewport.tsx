"use client";

import { useEffect } from "react";

/** Keep an installed shortcut's landing shell within its visible viewport.
 * Do not resize the layout to compensate for accessibility/browser zoom. */
export function LandingViewport() {
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>('[data-landing="single-screen"]');
    if (!shell) return;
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
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      visual?.removeEventListener("resize", schedule);
      shell.style.removeProperty("--landing-visible-height");
    };
  }, []);
  return null;
}
