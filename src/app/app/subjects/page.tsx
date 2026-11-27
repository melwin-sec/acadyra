import type { Metadata } from "next";
import { SubjectCatalogue } from "@/components/app/subjects/subject-catalogue";

export const metadata: Metadata = {
  title: "Subjects",
};

export default function SubjectsPage() {
  return <SubjectCatalogue />;
}
