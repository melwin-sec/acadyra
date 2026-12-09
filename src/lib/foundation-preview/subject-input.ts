import { readSemester } from "./input";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function single(form: FormData, name: string) {
  const values = form.getAll(name);
  return values.length === 1 && typeof values[0] === "string" ? values[0] : null;
}
function id(form: FormData, name: string) {
  const value = single(form, name);
  return value && uuid.test(value) ? value : null;
}
export function readCustomSubject(form: FormData) {
  const semester_id = id(form, "semester_id");
  const name = single(form, "name")?.trim();
  const code = single(form, "code")?.trim();
  const type = single(form, "type");
  if (!semester_id || !name || name.length > 100 || code === undefined || code.length > 30 || !type || !["theory","practical","combined"].includes(type)) return null;
  return { semester_id, name, code: code || null, type };
}
export function readSubjectPreferences(form: FormData) {
  const semester_id = id(form, "semester_id"), subject_id = id(form, "subject_id");
  const raw = single(form,"target"), counting_mode = single(form,"counting_mode");
  if (!semester_id || !subject_id || !raw || !/^\d{2,3}(\.\d{1,2})?$/.test(raw) || !counting_mode || !["per_period","per_session"].includes(counting_mode)) return null;
  const target = Number(raw);
  if (target < 75 || target > 100) return null;
  return { semester_id, subject_id, target, counting_mode };
}
export function readReplacement(form: FormData) {
  const semester_id = id(form,"semester_id"), subject_id = id(form,"subject_id"), curriculum_id = id(form,"curriculum_id");
  if (!semester_id || !subject_id || !curriculum_id || single(form,"confirm_archive") !== "yes") return null;
  return { semester_id, subject_id, curriculum_id, confirm_archive: true };
}
export function readRollover(form: FormData) {
  const input = readSemester(form);
  const archive_semester_id = id(form,"archive_semester_id");
  if (!input || !archive_semester_id || single(form,"confirm_rollover") !== "yes") return null;
  return { ...input, archive_semester_id };
}
export function nextAvailableSemester(current: number, available: number[]) {
  return current >= 1 && current < 5 && available.includes(current+1) ? current+1 : null;
}
