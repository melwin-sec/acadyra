import { describe, expect, it } from "vitest";
import { newestPage, rowsBySubject } from "./presentation-data";

describe("Insights presentation performance", () => {
  it("groups every row once without modifying order or identity", () => {
    const rows = Array.from({ length: 20_000 }, (_, index) => ({
      student_subject_id: "subject-" + (index % 12), index,
    }));
    const before = rows.slice();
    const grouped = rowsBySubject(rows);
    expect(grouped.size).toBe(12);
    for (let subject = 0; subject < 12; subject++) {
      const id = "subject-" + subject;
      const expected = rows.filter(row => row.student_subject_id === id);
      expect(grouped.get(id)).toEqual(expected);
      expect(grouped.get(id)?.[0]).toBe(expected[0]);
    }
    expect(rows).toEqual(before);
    expect(rowsBySubject([]).size).toBe(0);
  });

  it.each([0, 1, 12, 13, 25, 20_000])("preserves previous chart ordering for %i points", length => {
    const points = Array.from({ length }, (_, index) => index);
    const pageSize = 12;
    const pages = Math.max(1, Math.ceil(length / pageSize));
    for (const page of new Set([0, Math.floor(pages / 2), pages - 1])) {
      expect(newestPage(points, page, pageSize)).toEqual(
        [...points].reverse().slice(page * pageSize, (page + 1) * pageSize).reverse(),
      );
    }
    expect(points).toEqual(Array.from({ length }, (_, index) => index));
  });
});
