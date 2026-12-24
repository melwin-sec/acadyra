// Preserve source order and record identity; only organize already-owned rows.
export function rowsBySubject<T extends { student_subject_id: string }>(rows: readonly T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(row.student_subject_id);
    if (group) group.push(row);
    else groups.set(row.student_subject_id, [row]);
  }
  return groups;
}

// The input is chronological. Newest page first, chronological within each page.
export function newestPage<T>(points: readonly T[], page: number, pageSize: number): T[] {
  const end = Math.max(0, points.length - page * pageSize);
  return points.slice(Math.max(0, end - pageSize), end);
}
