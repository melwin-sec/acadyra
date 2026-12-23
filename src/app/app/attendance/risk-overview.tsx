import { attendanceRiskOverview, type RiskInput, type RiskPriority } from "@/lib/foundation-preview/risk-overview";
import { formatAttendancePercentage } from "@/lib/foundation-preview/attendance";

export default function RiskOverview({ subjects }: { subjects: RiskInput[] }) {
  const ordered = attendanceRiskOverview(subjects);
  if (ordered.length === 0) return null;
  const label: Record<RiskPriority, string> = {
    unreachable: "Cannot reach target by attending more classes alone",
    needs_recovery: "Below configured target",
    not_started: "Not assessed yet",
    on_target: "Target met",
  };
  const badge: Record<RiskPriority, string> = {
    unreachable: "Unattainable",
    needs_recovery: "Needs recovery",
    not_started: "Not started",
    on_target: "On target",
  };
  return (
    <section className="attendance-panel attendance-advisory space-y-3" aria-label="Attendance risk overview">
      <div className="attendance-section-heading">
        <div>
          <p className="attendance-eyebrow">Recorded risk triage</p>
          <h3 className="attendance-section-title">Attendance priorities</h3>
        </div>
        <span className="attendance-count-pill">
          {ordered.length} {ordered.length === 1 ? "subject" : "subjects"}
        </span>
      </div>
      <p className="attendance-compact-note">
        Active subjects, ordered by attention needed. Calculated from recorded attendance only; not an examination eligibility decision.
      </p>
      <ol className="attendance-advisory-list">
        {ordered.map((s) => (
          <li key={s.id} className="attendance-advisory-card" data-priority={s.priority}>
            <div className="advisory-card-head">
              <p className="advisory-card-title">{s.name}</p>
              <span className="advisory-risk-pill" data-priority={s.priority}>
                {badge[s.priority]}
              </span>
            </div>
            <p className="attendance-advisory-evidence">
              <strong>{formatAttendancePercentage(s.counts)}</strong> · Target {s.target}% · {label[s.priority]}
            </p>
            <p className="attendance-advisory-note">
              Recorded evidence: {s.counts.attended}/{s.counts.total} counted units
            </p>
            {s.priority === "needs_recovery" && (
              <p className="advisory-action-line">
                Attend {s.recovery} more counted units without misses to reach target.
              </p>
            )}
            {s.priority === "on_target" && (
              <p className="advisory-action-line">
                Up to {s.safe} additional counted units could be missed while staying at target.
              </p>
            )}
          </li>
        ))}
      </ol>
      <p className="text-xs">
        Review the smart planner below for period/session counting and scenario details.
      </p>
    </section>
  );
}
