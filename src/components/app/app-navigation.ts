export const primaryNavigation = [
  { href: "/app", label: "Overview" },
  { href: "/app/attendance", label: "Attendance" },
  { href: "/app/subjects", label: "Subjects" },
] as const;

export const secondaryNavigation = [
  { href: "/app/timetable", label: "Timetable" },
  { href: "/app/progress", label: "Academic progress" },
  { href: "/app/settings", label: "Settings" },
] as const;

export const appNavigation = [
  ...primaryNavigation,
  ...secondaryNavigation,
] as const;
