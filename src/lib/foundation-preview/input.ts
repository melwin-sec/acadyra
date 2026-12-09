const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function readProfile(form: FormData) {
  const name = form.get("name");
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) return null;
  return { full_name: name.trim() };
}
export function readSemester(form: FormData) {
  const branch = form.get("branch");
  const semester = form.get("semester");
  const choices = form.getAll("choice");
  if (typeof branch !== "string" || !uuid.test(branch) || typeof semester !== "string" || !/^[1-5]$/.test(semester)) return null;
  if (choices.length > 32 || choices.some(x => typeof x !== "string" || !uuid.test(x)) || new Set(choices).size !== choices.length) return null;
  return { branch_id: branch, semester: Number(semester), choices: choices as string[] };
}
export type Course = { id: string; semester: number; allocation_type: string; selection_slot: string | null; minimum_selections: number; maximum_selections: number; subjects: { code: string; name: string } | null };
export function groupCourses(rows: Course[]) {
  const fixed: Course[] = [];
  const groups = new Map<string, Course[]>();
  if (!rows.length) return null;
  for (const row of rows) {
    if (!row.subjects) return null;
    if (row.allocation_type === "fixed" && row.selection_slot === null) fixed.push(row);
    else if (["rotational", "elective"].includes(row.allocation_type) && row.selection_slot && row.minimum_selections === 1 && row.maximum_selections === 1) {
      const group = groups.get(row.selection_slot) ?? [];
      group.push(row);
      groups.set(row.selection_slot, group);
    } else return null;
  }
  return { fixed, groups: [...groups].map(([slot, courses]) => ({ slot, courses })) };
}
