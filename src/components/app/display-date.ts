/** Presentation only: never use these labels for storage, form values or date comparisons. */
export function formatDisplayDate(value: string): string {
  const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (date) return date[3] + "-" + date[2] + "-" + date[1];
  // Monthly trend buckets have no day; do not invent one.
  const month = /^(\d{4})-(\d{2})$/.exec(value);
  return month ? month[2] + "-" + month[1] : value;
}
