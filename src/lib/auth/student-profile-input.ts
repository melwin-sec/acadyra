import {
  isStudentGroup,
  isSupportedSemester,
  type StudentGroup,
} from "@/lib/institution";

export interface StudentProfileInput {
  fullName: string;
  group: StudentGroup;
  semester: number;
  admissionYear: number;
}

export type StudentProfileValidation =
  | { success: true; value: StudentProfileInput }
  | { success: false; message: string };

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function validateStudentProfileInput(
  formData: FormData,
): StudentProfileValidation {
  const fullName = readString(formData, "fullName");
  const group = readString(formData, "group");
  const semester = Number(readString(formData, "semester"));
  const admissionYear = Number(readString(formData, "admissionYear"));

  if (fullName.length === 0 || fullName.length > 120) {
    return { success: false, message: "Enter your full name." };
  }

  if (!isStudentGroup(group)) {
    return { success: false, message: "Select your CSE group (A or B)." };
  }

  if (!isSupportedSemester(semester)) {
    return { success: false, message: "Select a semester between 1 and 8." };
  }

  if (!Number.isInteger(admissionYear) || admissionYear < 2024 || admissionYear > 2100) {
    return { success: false, message: "Enter a valid admission year for the 2024 scheme." };
  }

  return { success: true, value: { fullName, group, semester, admissionYear } };
}
