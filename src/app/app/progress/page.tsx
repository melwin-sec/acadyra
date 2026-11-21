import type { Metadata } from "next";
import { AcademicProgress } from "@/components/app/progress/academic-progress";
import { dashboardDemoData } from "@/lib/demo/dashboard-data";

export const metadata: Metadata = {
  title: "Academic progress",
};

export default function ProgressPage() {
  return (
    <AcademicProgress
      subjects={dashboardDemoData.subjects}
      context={dashboardDemoData.academicContext}
    />
  );
}
