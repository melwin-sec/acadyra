// Keep independent ID filters concurrent without flooding the database.
type AuditColumn = "attendance_id" | "baseline_id";
type Batch = { column: AuditColumn; ids: string[] };
type Page<T> = { data: T[]; count: number | null };
const MAX_ROWS = 20_000;
const PAGE_SIZE = 500;
const BATCH_SIZE = 100;
const CONCURRENCY = 4;

export async function readAuditBatches<T>(
  attendanceIds: string[],
  baselineIds: string[],
  fetchPage: (column: AuditColumn, ids: string[], offset: number) => Promise<Page<T> | null>,
): Promise<T[] | null> {
  const batches: Batch[] = [];
  for (const [column, ids] of [
    ["attendance_id", attendanceIds], ["baseline_id", baselineIds],
  ] as const) {
    for (let i = 0; i < ids.length; i += BATCH_SIZE) {
      batches.push({ column, ids: ids.slice(i, i + BATCH_SIZE) });
    }
  }
  const readBatch = async ({ column, ids }: Batch): Promise<T[] | null> => {
    const rows: T[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const result = await fetchPage(column, ids, offset);
      if (!result || result.count === null || result.count > MAX_ROWS ||
          rows.length + result.data.length > MAX_ROWS) return null;
      rows.push(...result.data);
      if (offset + result.data.length >= result.count) return rows;
      if (result.data.length !== PAGE_SIZE) return null;
    }
  };
  const audit: T[] = [];
  for (let i = 0; i < batches.length; i += CONCURRENCY) {
    const results = await Promise.all(batches.slice(i, i + CONCURRENCY).map(readBatch));
    for (const rows of results) {
      if (!rows || audit.length + rows.length > MAX_ROWS) return null;
      audit.push(...rows);
    }
  }
  return audit;
}
