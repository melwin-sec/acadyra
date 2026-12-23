import { attendanceInsights, type InsightInput } from "@/lib/foundation-preview/attendance-insights";

const kindLabels: Record<string, string> = {
  unreachable: "Unattainable",
  recover: "Recover",
  caution: "Caution",
  stable: "On target",
  unassessed: "Unassessed",
};

export default function AttendanceInsights({ subjects }: { subjects: InsightInput[] }) {
  const insights = attendanceInsights(subjects);
  if (!insights.length) return null;
  return (
    <section className="attendance-panel attendance-advisory space-y-3" aria-label="Attendance insights and recommendations">
      <div className="attendance-section-heading">
        <div>
          <p className="attendance-eyebrow">Actionable guidance</p>
          <h3 className="attendance-section-title">Attendance recommendations</h3>
        </div>
        <span className="attendance-count-pill">Advisory</span>
      </div>
      <p className="attendance-compact-note">
        Recommendations based on recorded counted attendance and your configured subject targets.
      </p>
      <ul className="attendance-advisory-list">
        {insights.map((s) => (
          <li key={s.id} className="attendance-advisory-card" data-kind={s.kind}>
            <div className="advisory-card-head">
              <p className="advisory-card-title">{s.name}</p>
              <span className="advisory-risk-pill" data-kind={s.kind}>
                {kindLabels[s.kind] ?? "Advisory"}
              </span>
            </div>
            <p className="attendance-advisory-note">
              Configured target: {s.target}% · {s.counts.attended}/{s.counts.total} counted{" "}
              {s.countingMode === "per_session" ? "sessions" : "periods"}
            </p>
            <p className="advisory-action-line">{s.message}</p>
          </li>
        ))}
      </ul>
      <p className="text-xs">
        Advisory only. Future timetable changes, condonation and official examination eligibility are not determined here.
      </p>
    </section>
  );
}
