import type { TimetableEntry } from "@/lib/timetable/model";
import { dashboardDemoData } from "@/lib/demo/dashboard-data";

export const timetableEntries: readonly TimetableEntry[] =
  dashboardDemoData.upcomingClasses.map((entry) => {
    const weekdays: Record<string, number> = {
      Sunday: 0,
      Monday: 1,
      Tuesday: 2,
      Wednesday: 3,
      Thursday: 4,
      Friday: 5,
      Saturday: 6,
    };

    return {
      id: entry.id,
      subjectId: entry.subjectId,
      weekday: weekdays[entry.day],
      startTime: entry.time,
      endTime: entry.endTime ?? null,
      location: entry.location ?? null,
      origin: "illustrative-demo",
      verificationStatus: "illustrative",
    };
  });
