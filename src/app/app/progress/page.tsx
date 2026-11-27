import type { Metadata } from "next";
import { AcademicProgress } from "@/components/app/progress/academic-progress";

export const metadata: Metadata = {
  title: "Academic progress",
};

export default function ProgressPage() {
  return <AcademicProgress />;
}
