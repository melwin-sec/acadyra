"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { requireAuthenticatedAccount } from "@/lib/auth/dal";
import {
  SelectionSemesterLockedError,
  SelectionValidationError,
  StudentProfileRequiredError,
  saveStudentSubjectSelections,
} from "@/lib/academic/subject-selection";
import type { SelectionMap } from "@/lib/academic/selection-rules";
import { isSupportedSemester } from "@/lib/institution";

export type SubjectSelectionState = {
  error?: string;
  success?: boolean;
};

const groupFieldPrefix = "group:";

function readSelections(formData: FormData): SelectionMap {
  const selections: SelectionMap = {};

  for (const key of formData.keys()) {
    if (!key.startsWith(groupFieldPrefix)) continue;
    const groupId = key.slice(groupFieldPrefix.length);
    selections[groupId] = formData
      .getAll(key)
      .filter((value): value is string => typeof value === "string" && value.length > 0);
  }

  return selections;
}

async function persistSelections(
  formData: FormData,
): Promise<SubjectSelectionState> {
  const semester = Number(formData.get("semester"));
  if (!isSupportedSemester(semester)) {
    return { error: "Select a semester between 1 and 8." };
  }

  try {
    const account = await requireAuthenticatedAccount();
    await saveStudentSubjectSelections(account.id, semester, readSelections(formData));
    revalidatePath("/app/attendance");
    revalidatePath("/app/subjects");
    return { success: true };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof SelectionValidationError) {
      return { error: error.message };
    }
    if (error instanceof SelectionSemesterLockedError) {
      return { error: error.message };
    }
    if (error instanceof StudentProfileRequiredError) {
      return { error: error.message };
    }
    console.error("Subject selection failed.", {
      name: error instanceof Error ? error.name : typeof error,
    });
    return { error: "Your subject selection could not be saved. Please try again." };
  }
}

export async function saveOnboardingSelections(
  _previousState: SubjectSelectionState,
  formData: FormData,
): Promise<SubjectSelectionState> {
  const result = await persistSelections(formData);
  if (!result.success) return result;
  redirect("/app/attendance");
}

export async function updateSubjectSelections(
  _previousState: SubjectSelectionState,
  formData: FormData,
): Promise<SubjectSelectionState> {
  return persistSelections(formData);
}
