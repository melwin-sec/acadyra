"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { dashboardDemoData } from "@/lib/demo/dashboard-data";
import type { AttendanceSessionRecord } from "@/lib/attendance/model";

export type AppearanceTheme = "light" | "dark" | "system";
export type DashboardDensity = "comfortable" | "compact";
export type TimetableView = "week" | "day";

export interface AppPreferences {
  scheme: string;
  programme: string;
  branch: string;
  semester: string;
  displayName: string;
  studentReference: string;
  dashboardSections: {
    attendance: boolean;
    subjects: boolean;
    timetable: boolean;
    academicContext: boolean;
  };
  dashboardDensity: DashboardDensity;
  weekStartDay: "sunday" | "monday";
  timetableView: TimetableView;
  theme: AppearanceTheme;
  notifications: {
    attendance: boolean;
    timetable: boolean;
    academicUpdates: boolean;
  };
}

interface AppPreferencesContextValue {
  preferences: AppPreferences;
  updatePreferences: (next: AppPreferences) => void;
  attendanceSessions: readonly AttendanceSessionRecord[];
  updateAttendanceSessions: (
    next:
      | readonly AttendanceSessionRecord[]
      | ((current: readonly AttendanceSessionRecord[]) => readonly AttendanceSessionRecord[]),
  ) => void;
}

export const defaultAppPreferences: AppPreferences = {
  scheme: "Sample scheme",
  programme: "B.Tech (illustrative)",
  branch: "Computer Science (illustrative)",
  semester: "Semester 3 (illustrative)",
  displayName: "",
  studentReference: "",
  dashboardSections: {
    attendance: true,
    subjects: true,
    timetable: true,
    academicContext: true,
  },
  dashboardDensity: "comfortable",
  weekStartDay: "sunday",
  timetableView: "week",
  theme: "light",
  notifications: {
    attendance: false,
    timetable: false,
    academicUpdates: false,
  },
};

const AppPreferencesContext =
  createContext<AppPreferencesContextValue | null>(null);

export function AppPreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<AppPreferences>(() => {
    if (typeof window === "undefined") return defaultAppPreferences;
    try {
      const stored = window.sessionStorage.getItem(
        "acadyra-app-preferences",
      );
      return stored
        ? (JSON.parse(stored) as AppPreferences)
        : defaultAppPreferences;
    } catch {
      return defaultAppPreferences;
    }
  });
  const [attendanceSessions, setAttendanceSessions] = useState<
    readonly AttendanceSessionRecord[]
  >(() => {
    if (typeof window === "undefined") {
      return [...dashboardDemoData.attendanceSessions];
    }
    try {
      const stored = window.sessionStorage.getItem(
        "acadyra-attendance-sessions",
      );
      return stored
        ? (JSON.parse(stored) as AttendanceSessionRecord[])
        : [...dashboardDemoData.attendanceSessions];
    } catch {
      return [...dashboardDemoData.attendanceSessions];
    }
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(
        "acadyra-app-preferences",
        JSON.stringify(preferences),
      );
    } catch {
      // Continue with in-memory preferences if storage is unavailable.
    }
  }, [preferences]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        "acadyra-attendance-sessions",
        JSON.stringify(attendanceSessions),
      );
    } catch {
      // Continue with in-memory attendance state if storage is unavailable.
    }
  }, [attendanceSessions]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const resolvedTheme =
      preferences.theme === "system"
        ? media.matches
          ? "dark"
          : "light"
        : preferences.theme;

    document.documentElement.dataset.theme = resolvedTheme;

    const handleSystemThemeChange = () => {
      if (preferences.theme !== "system") return;
      document.documentElement.dataset.theme = media.matches ? "dark" : "light";
    };

    media.addEventListener("change", handleSystemThemeChange);
    return () => media.removeEventListener("change", handleSystemThemeChange);
  }, [preferences.theme]);

  useEffect(() => {
    document.documentElement.dataset.density =
      preferences.dashboardDensity;
  }, [preferences.dashboardDensity]);

  function updatePreferences(next: AppPreferences) {
    setPreferences(next);
  }

  function updateAttendanceSessions(
    next:
      | readonly AttendanceSessionRecord[]
      | ((
          current: readonly AttendanceSessionRecord[],
        ) => readonly AttendanceSessionRecord[]),
  ) {
    setAttendanceSessions((current) =>
      typeof next === "function"
        ? next(current)
        : next,
    );
  }

  return (
    <AppPreferencesContext.Provider
      value={{
        preferences,
        updatePreferences,
        attendanceSessions,
        updateAttendanceSessions,
      }}
    >
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const context = useContext(AppPreferencesContext);
  if (!context) {
    throw new Error(
      "useAppPreferences must be used within AppPreferencesProvider",
    );
  }
  return context;
}
