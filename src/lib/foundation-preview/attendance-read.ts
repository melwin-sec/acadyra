import "server-only";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import type { Database } from "@/lib/foundation-preview/database.types";
import { collectAttendanceBaselines } from "./attendance-baseline-read";
type Row = Database["public"]["Tables"]["attendance"]["Row"];
export async function readAttendanceSemester(client: Awaited<ReturnType<typeof previewClient>>, history?: string) {
  const user = await verifiedPreviewUser(client);
  if (!user) redirect(previewPath);
  const semesters = await client
    .from("student_semesters")
    .select("id,semester,status,start_date,end_date,created_at", { count: "exact" })
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (semesters.error || semesters.count !== semesters.data.length) return { kind: "unavailable" } as const;
  const active = semesters.data.find((s) => s.status === "active");
  if (!active) redirect(previewPath);
  const archives = semesters.data.filter((s) => s.status === "archived");
  const viewing = history ? archives.find((s) => s.id === history) : active;
  if (!viewing) return { kind: "missing" } as const;
  const readonly = viewing.status === "archived";
  const readRows = async () => {
    // PostgREST may cap results at 1000. Fetch deterministic pages, never calculate
    // from a silently truncated result. Count and page limits fail closed.
    const rows: Row[] = [];
    let expectedCount: number | null = null;
    for (let offset = 0; ; offset += 500) {
      const page = await client
        .from("attendance")
        .select("*", { count: "exact" })
        .eq("user_id", user.id)
        .eq("student_semester_id", viewing.id)
        .order("id")
        .range(offset, offset + 499);
      if (page.error || page.count === null || page.count > 20000) return null;
      if (expectedCount !== null && page.count !== expectedCount) return null;
      expectedCount = page.count;
      rows.push(...page.data);
      if (rows.length >= page.count) {
        if (rows.length !== page.count) return null;
        break;
      }
      if (page.data.length !== 500) return null;
    }
    if (new Set(rows.map((e) => e.id)).size !== rows.length) return null;
    return rows;
  };
  const [subjects, rows] = await Promise.all([
    client
      .from("student_subjects")
      .select("id,name,code,status,attendance_target,counting_mode,baselines:attendance_baselines!attendance_baselines_student_subject_id_user_id_fkey(id,student_subject_id,cutoff_date,total_classes,attended_classes)", { count: "exact" })
      .eq("user_id", user.id)
      .eq("student_semester_id", viewing.id)
      .eq("baselines.user_id", user.id)
      .order("name"),
    readRows(),
  ]);
  if (rows === null || subjects.error || subjects.count !== subjects.data.length) {
    return { kind: "unavailable" } as const;
  }
  // The owner-scoped left relationship retains subjects without a baseline.
  // Reject malformed or duplicate embedded baselines instead of assuming zero.
  const baselines = collectAttendanceBaselines(subjects.data);
  if (baselines === null) return { kind: "unavailable" } as const;
  const subjectRows = subjects.data.map(({ id, name, code, status, attendance_target, counting_mode }) =>
    ({ id, name, code, status, attendance_target, counting_mode }));
  const baselinesBySubject = new Map(baselines.map((b) => [b.student_subject_id, b]));

  return { kind: "ready", user, archives, viewing, readonly, subjects: subjectRows, rows, baselines, baselinesBySubject } as const;
}
