"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type DraftState = {
  dirtyCount: number;
  hasUnsavedDraft: boolean;
  setDirtyCount: (count: number) => void;
};

const fallbackState: DraftState = {
  dirtyCount: 0,
  hasUnsavedDraft: false,
  setDirtyCount: () => {},
};

const AttendanceDraftContext = createContext<DraftState>(fallbackState);

export function AttendanceDraftProvider({ children }: { children: ReactNode }) {
  const [dirtyCount, setDirtyCountState] = useState(0);
  const setDirtyCount = useCallback((count: number) => {
    setDirtyCountState((prev) => (prev === count ? prev : Math.max(0, count)));
  }, []);

  const hasUnsavedDraft = dirtyCount > 0;

  // Warn before browser reload/close only while unsaved attendance outcomes exist.
  // Effect cleanup also runs when Next.js <Activity> hides this route.
  useEffect(() => {
    if (!hasUnsavedDraft) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedDraft]);

  const value = useMemo(
    () => ({ dirtyCount, hasUnsavedDraft, setDirtyCount }),
    [dirtyCount, hasUnsavedDraft, setDirtyCount],
  );

  return (
    <AttendanceDraftContext.Provider value={value}>
      {children}
    </AttendanceDraftContext.Provider>
  );
}

export function useAttendanceDraft() {
  return useContext(AttendanceDraftContext);
}
