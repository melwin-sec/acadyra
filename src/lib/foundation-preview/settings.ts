export function readPersonalDetails(form: FormData) {
  const name = form.get("name"), college = form.get("college"), admission = form.get("admission_year");
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100 ||
      typeof college !== "string" || college.trim().length > 150 ||
      typeof admission !== "string" || (admission !== "" && !/^20\d{2}$/.test(admission))) return null;
  const year = admission === "" ? null : Number(admission);
  if (year !== null && (year < 2000 || year > new Date().getUTCFullYear() + 1)) return null;
  return { full_name: name.trim(), college_name: college.trim() || null, admission_year: year };
}

export function readAttendancePreference(form: FormData) {
  const target = form.get("target");
  if (typeof target !== "string" || !/^\d{2,3}(?:\.\d{1,2})?$/.test(target)) return null;
  const n = Number(target);
  return n >= 75 && n <= 100 ? { default_attendance_target: n } : null;
}

// Retain the legacy combined parser contract until the Settings redesign is complete.
export function readSettings(form: FormData) {
  const personal = readPersonalDetails(form), preference = readAttendancePreference(form);
  return personal && preference ? { ...personal, ...preference } : null;
}
