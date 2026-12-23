"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type TimetableView = "all" | "daily" | "weekly" | "edit" | "timings";

type DraftContextValue = {
  view: TimetableView;
  setView: (next: TimetableView) => void;
  weekDirty: boolean;
  setWeekDirty: (dirty: boolean) => void;
  timingsDirty: boolean;
  setTimingsDirty: (dirty: boolean) => void;
  hasUnsavedChanges: boolean;
  pendingView: TimetableView | null;
  requestView: (next: TimetableView) => void;
  cancelViewSwitch: () => void;
  confirmViewSwitch: () => void;
  focusEditor: () => void;
  focusTimings: () => void;
};

const noop = () => {};

const fallbackContext: DraftContextValue = {
  view: "edit",
  setView: noop,
  weekDirty: false,
  setWeekDirty: noop,
  timingsDirty: false,
  setTimingsDirty: noop,
  hasUnsavedChanges: false,
  pendingView: null,
  requestView: noop,
  cancelViewSwitch: noop,
  confirmViewSwitch: noop,
  focusEditor: noop,
  focusTimings: noop,
};

const TimetableViewContext = createContext<DraftContextValue>(fallbackContext);

export function useTimetableView() {
  return useContext(TimetableViewContext);
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function scrollAndFocus(containerId: string, focusSelector?: string) {
  if (typeof document === "undefined") return;
  window.requestAnimationFrame(() => {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.scrollIntoView({
      block: "start",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
    const target = focusSelector ? container.querySelector<HTMLElement>(focusSelector) : container;
    target?.focus({ preventScroll: true });
  });
}

export function TimetableViewProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<TimetableView>("all");
  const [weekDirty, setWeekDirtyState] = useState(false);
  const [timingsDirty, setTimingsDirtyState] = useState(false);
  const [pendingView, setPendingView] = useState<TimetableView | null>(null);

  const setWeekDirty = useCallback((dirty: boolean) => {
    setWeekDirtyState((prev) => (prev === dirty ? prev : dirty));
  }, []);

  const setTimingsDirty = useCallback((dirty: boolean) => {
    setTimingsDirtyState((prev) => (prev === dirty ? prev : dirty));
  }, []);

  const hasUnsavedChanges = weekDirty || timingsDirty;

  // Warn before browser refresh or tab close when unsaved draft edits exist.
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const requestView = useCallback(
    (next: TimetableView) => {
      if (next === view) {
        setPendingView(null);
        return;
      }
      const hidingWeek = next !== "edit" && weekDirty;
      const hidingTimings = next !== "timings" && timingsDirty;
      if (hidingWeek || hidingTimings) {
        setPendingView(next);
        return;
      }
      setPendingView(null);
      setView(next);
    },
    [view, weekDirty, timingsDirty],
  );

  const cancelViewSwitch = useCallback(() => {
    setPendingView(null);
  }, []);

  const confirmViewSwitch = useCallback(() => {
    if (!pendingView) return;
    setView(pendingView);
    setPendingView(null);
  }, [pendingView]);

  const focusEditor = useCallback(() => requestView("edit"), [requestView]);
  const focusTimings = useCallback(() => requestView("timings"), [requestView]);

  useEffect(() => {
    if (view === "edit") scrollAndFocus("tt-editor-form", 'select[aria-label="Weekly subject"]');
    if (view === "timings") scrollAndFocus("tt-period-timings", 'input[aria-label="Period 1 start"]');
  }, [view]);

  const value = useMemo(
    () => ({
      view,
      setView,
      weekDirty,
      setWeekDirty,
      timingsDirty,
      setTimingsDirty,
      hasUnsavedChanges,
      pendingView,
      requestView,
      cancelViewSwitch,
      confirmViewSwitch,
      focusEditor,
      focusTimings,
    }),
    [
      view,
      weekDirty,
      setWeekDirty,
      timingsDirty,
      setTimingsDirty,
      hasUnsavedChanges,
      pendingView,
      requestView,
      cancelViewSwitch,
      confirmViewSwitch,
      focusEditor,
      focusTimings,
    ],
  );

  return (
    <TimetableViewContext.Provider value={value}>
      {children}
    </TimetableViewContext.Provider>
  );
}

export function TimetableToolbar({ readonly }: { readonly: boolean }) {
  const {
    view,
    hasUnsavedChanges,
    pendingView,
    requestView,
    cancelViewSwitch,
    confirmViewSwitch,
    focusEditor,
    focusTimings,
  } = useTimetableView();
  const dialogTitleId = useId();
  const dialogDescId = useId();

  const options: { id: TimetableView; label: string }[] = [
    { id: "all", label: "Overview" },
    { id: "daily", label: "Daily" },
    { id: "weekly", label: "Weekly" },
  ];

  return (
    <div className="tt-toolbar-wrap">
      <div className="tt-toolbar">
        <div className="tt-view-switch" role="group" aria-label="Timetable view">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className="tt-view-option"
              aria-pressed={view === opt.id}
              onClick={() => requestView(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="tt-toolbar-actions">
          {hasUnsavedChanges && (
            <span className="tt-unsaved-badge" role="status">
              Unsaved changes
            </span>
          )}
          {!readonly && (
            <>
              <button
                type="button"
                className="tt-button tt-primary tt-edit-trigger"
                aria-expanded={view === "edit"}
                onClick={focusEditor}
              >
                Edit Timetable
              </button>
              <button
                type="button"
                className="tt-button tt-timings-trigger"
                aria-expanded={view === "timings"}
                onClick={focusTimings}
              >
                Period timings
              </button>
            </>
          )}
        </div>
      </div>

      {pendingView && (
        <div
          className="tt-draft-guard"
          role="alertdialog"
          aria-labelledby={dialogTitleId}
          aria-describedby={dialogDescId}
        >
          <p id={dialogTitleId} className="tt-draft-guard-title">
            Unsaved timetable changes
          </p>
          <p id={dialogDescId} className="tt-draft-guard-copy">
            Switching views will hide sections with unsaved edits. Your draft stays in this tab until saved or discarded.
          </p>
          <div className="tt-draft-guard-actions">
            <button
              type="button"
              className="tt-button tt-primary"
              onClick={cancelViewSwitch}
            >
              Keep editing
            </button>
            <button
              type="button"
              className="tt-button"
              onClick={confirmViewSwitch}
            >
              Switch view anyway
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TimetableSlot({
  mode,
  readonly = false,
  children,
}: {
  mode: "daily" | "weekly" | "timings";
  readonly?: boolean;
  children: ReactNode;
}) {
  const { view } = useTimetableView();
  const visible =
    (view === "all" && (mode !== "timings" || readonly)) ||
    (mode === "daily" && view === "daily") ||
    (mode === "weekly" && (view === "weekly" || view === "edit")) ||
    (mode === "timings" && view === "timings");

  return (
    <div className="tt-slot" hidden={!visible}>
      {children}
    </div>
  );
}

export function TimetableTimingsForm({
  action,
  className,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  className?: string;
  children: ReactNode;
}) {
  const { setTimingsDirty } = useTimetableView();

  useEffect(() => {
    return () => setTimingsDirty(false);
  }, [setTimingsDirty]);

  return (
    <form
      action={action}
      className={className}
      onChange={() => setTimingsDirty(true)}
      
    >
      {children}
    </form>
  );
}
