import type { Metadata } from "next";
import { TimetableView } from "@/components/app/timetable/timetable-view";
import { dashboardDemoData } from "@/lib/demo/dashboard-data";
import { timetableEntries } from "@/lib/timetable/data";

export const metadata: Metadata = {
  title: "Timetable",
};

export default function TimetablePage() {
  return (
    <TimetableView
      entries={timetableEntries}
      subjects={dashboardDemoData.subjects}
    />
  );
}
