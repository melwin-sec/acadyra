import type { Metadata } from "next";
import { SubjectCatalogue } from "@/components/app/subjects/subject-catalogue";
import { academicCatalogue } from "@/lib/academic/catalogue";
import { dashboardDemoData } from "@/lib/demo/dashboard-data";

export const metadata: Metadata = {
  title: "Subjects",
};

export default function SubjectsPage() {
  return (
    <SubjectCatalogue
      catalogue={academicCatalogue}
      context={dashboardDemoData.academicContext}
    />
  );
}
