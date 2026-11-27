import type { Metadata } from "next";
import { TimetableView } from "@/components/app/timetable/timetable-view";

export const metadata: Metadata = {
  title: "Timetable",
};

export default function TimetablePage() {
  return <TimetableView />;
}
