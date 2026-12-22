import {attendanceProvenance} from "@/lib/foundation-preview/attendance-provenance";
import type {AttendanceRow,Baseline} from "@/lib/foundation-preview/attendance";
export default function AttendanceProvenance({rows,baseline,unit}:{rows:AttendanceRow[];baseline:Baseline|null;unit:"periods"|"sessions"}){
 const data=attendanceProvenance(rows,baseline);
 return <details className="attendance-panel attendance-evidence space-y-2" aria-label="Attendance calculation sources">
  <summary className="cursor-pointer font-semibold">How this attendance is counted</summary>
  <div className="attendance-evidence-body space-y-2 pt-3 text-sm">
   <p>Recorded attendance: {data.recordedPresent} attended and {data.recordedAbsent} missed counted {unit} after the baseline cutoff.</p>
   <p>{data.hasBaseline?`Starting baseline: ${data.baselineAttended} attended of ${data.baselineTotal} counted ${unit}.`:"No starting attendance baseline is configured for this subject."}</p>
   <p>Total used for predictions: <strong>{data.counts.attended} attended / {data.counts.total} counted {unit}</strong>.</p>
   {data.ignoredRows>0&&<p>{data.ignoredRows} attendance record(s) excluded because they were voided or were on/before the baseline cutoff.</p>}
   <p className="text-xs">Future timetable entries are not treated as completed attendance. Scenario planners add only the hypothetical units you enter. This breakdown is informational, not an official eligibility statement.</p>
  </div>
 </details>;
}
