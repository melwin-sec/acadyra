import {attendanceRiskOverview,type RiskInput,type RiskPriority} from "@/lib/foundation-preview/risk-overview";
import {formatAttendancePercentage} from "@/lib/foundation-preview/attendance";

export default function RiskOverview({subjects}:{subjects:RiskInput[]}){
 const ordered=attendanceRiskOverview(subjects);
 if(ordered.length===0)return null;
 const label:Record<RiskPriority,string>={unreachable:"Cannot reach target by attending more classes alone",needs_recovery:"Below configured target",not_started:"Not assessed yet",on_target:"Target met"};
 return <section className="attendance-panel space-y-3" aria-label="Attendance risk overview">
  <h2 className="text-xl font-semibold">Attendance priorities</h2>
  <p className="text-sm">Active subjects, ordered by attention needed. Calculated from recorded attendance only; not an examination eligibility decision.</p>
  <ol className="space-y-3">{ordered.map(s=><li key={s.id} className="space-y-1 border-b pb-2 last:border-b-0">
   <p className="font-semibold">{s.name}</p>
   <p className="text-sm">{formatAttendancePercentage(s.counts)} · Target {s.target}% · {label[s.priority]}</p>
   {s.priority==="needs_recovery"&&<p className="text-sm">Attend {s.recovery} more counted units without misses to reach target.</p>}
   {s.priority==="on_target"&&<p className="text-sm">Up to {s.safe} additional counted units could be missed while staying at target.</p>}
  </li>)}</ol>
  <p className="text-xs">Review the subject-specific planners below for period/session counting and scenario details.</p>
 </section>;
}
