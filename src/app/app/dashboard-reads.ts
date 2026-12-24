import type { DashboardBaseline } from "@/lib/foundation-preview/dashboard";

const PAGE_SIZE = 500;
const MAX_ROWS = 20_000;
const CONCURRENCY = 4;

type Page<T> = {data: T[]; count: number | null};

// First obtain the exact count; overlap only independent remaining ranges.
// Keep the original stable ordering, caps, count checks and duplicate rejection.
export async function readDashboardPages<T extends {id:string}>(
  fetchPage: (offset:number) => Promise<Page<T> | null>,
): Promise<T[] | null> {
  const first = await fetchPage(0);
  if (!first || first.count === null) return null;
  const count = first.count;
  if (!Number.isSafeInteger(count) || count < 0 || count > MAX_ROWS) return null;
  const rows:T[] = [];
  const seen = new Set<string>();
  const accept = (page:Page<T> | null, offset:number) => {
    if (!page || page.count !== count || page.data.length !== Math.min(PAGE_SIZE, count-offset)) return false;
    for (const row of page.data) {
      if (seen.has(row.id)) return false;
      seen.add(row.id);
      rows.push(row);
    }
    return true;
  };
  if (!accept(first, 0)) return null;
  for (let offset = PAGE_SIZE; offset < count; offset += PAGE_SIZE * CONCURRENCY) {
    const offsets = Array.from({length:CONCURRENCY}, (_, i) => offset + i*PAGE_SIZE).filter(n => n < count);
    const pages = await Promise.all(offsets.map(fetchPage));
    for (let i=0; i<pages.length; i++) {
      if (!accept(pages[i], offsets[i])) return null;
    }
  }
  return rows.length === count ? rows : null;
}

function isBaseline(value:unknown):value is DashboardBaseline {
  return typeof value === "object" && value !== null &&
    "student_subject_id" in value && typeof value.student_subject_id === "string" &&
    "cutoff_date" in value && typeof value.cutoff_date === "string" &&
    "total_classes" in value && typeof value.total_classes === "number" &&
    Number.isSafeInteger(value.total_classes) && value.total_classes >= 0 &&
    "attended_classes" in value && typeof value.attended_classes === "number" &&
    Number.isSafeInteger(value.attended_classes) && value.attended_classes >= 0 &&
    value.attended_classes <= value.total_classes;
}

// PostgREST can represent a reverse relationship as an array or a to-one
// object. Normalize either representation, but never accept another subject's
// baseline or a duplicate. Null/empty means no saved baseline, not zero counts.
export function collectDashboardBaselines(
  subjects:readonly {id:string; baselines:unknown}[],
): DashboardBaseline[] | null {
  const baselines:DashboardBaseline[] = [];
  const seen = new Set<string>();
  for (const subject of subjects) {
    if (seen.has(subject.id)) return null;
    seen.add(subject.id);
    const related = subject.baselines;
    const values = related === null ? [] : Array.isArray(related) ? related : [related];
    if (values.length > 1) return null;
    for (const value of values) {
      if (!isBaseline(value) || value.student_subject_id !== subject.id) return null;
      baselines.push(value);
    }
  }
  return baselines;
}
