"use client";

import Image from "next/image";
import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { loadPhoto } from "./profile/avatar-client";

type Registration = { ownerId: string };
type RegisterOwner = (ownerId: string) => () => void;
const RegisterContext = createContext<RegisterOwner | null>(null);
const OwnerContext = createContext<string | null>(null);

// Only a mounted, server-verified workspace route registers an owner.
// Registration identity prevents cleanup of a retained route from clearing
// a newer route. Neither context contains photo bytes or credentials.
export function WorkspaceProfileProvider({ children }: { children: ReactNode }) {
  const [registration, setRegistration] = useState<Registration | null>(null);
  const register = useCallback<RegisterOwner>((ownerId) => {
    const next = { ownerId };
    setRegistration(next);
    return () => setRegistration(current => current === next ? null : current);
  }, []);
  return <RegisterContext.Provider value={register}>
    <OwnerContext.Provider value={registration?.ownerId ?? null}>{children}</OwnerContext.Provider>
  </RegisterContext.Provider>;
}

export function WorkspaceProfileOwner({ ownerId }: { ownerId: string }) {
  const register = useContext(RegisterContext);
  // Next Activity hides retained routes. Layout-effect cleanup removes
  // their registration before a different active route is painted.
  useLayoutEffect(() => register?.(ownerId), [register, ownerId]);
  return null;
}

export function ProfileShortcutFace({ src, onError }: { src?: string; onError?: () => void }) {
  return (
    <span className="workspace-profile-photo-ring" data-profile-shortcut-frame data-profile-shortcut-photo={src ? "" : undefined} aria-hidden="true">
      {src
        ? <Image src={src} alt="" width={28} height={28} unoptimized onError={onError} />
        : <svg data-profile-shortcut-default width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false"><circle cx="12" cy="8.5" r="3.2"/><path d="M5.5 19c1-3 3.5-4.5 6.5-4.5s5.5 1.5 6.5 4.5"/></svg>}
    </span>
  );
}

function OwnerPhoto({ ownerId }: { ownerId: string }) {
  const [src, setSrc] = useState<string>();
  useLayoutEffect(() => {
    let controller: AbortController | undefined;
    const clear = () => {
      controller?.abort();
      setSrc(undefined);
    };
    const read = () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      void loadPhoto(ownerId, request.signal, "shortcut").then(result => {
        if (!request.signal.aborted) setSrc(result.kind === "ready" ? result.src : undefined);
      });
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") clear();
      else read();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted && document.visibilityState !== "hidden") read();
    };
    if (document.visibilityState !== "hidden") read();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", restore);
    return () => {
      controller?.abort();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", restore);
      setSrc(undefined);
    };
  }, [ownerId]);
  return <ProfileShortcutFace src={src} onError={() => setSrc(undefined)} />;
}

export function WorkspaceProfilePhoto() {
  const ownerId = useContext(OwnerContext);
  // A different owner or account-route unmount discards the previous image.
  return ownerId ? <OwnerPhoto key={ownerId} ownerId={ownerId} /> : <ProfileShortcutFace />;
}
