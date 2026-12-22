import {attendanceInsights,type InsightInput} from "@/lib/foundation-preview/attendance-insights";
export default function AttendanceInsights({subjects}:{subjects:InsightInput[]}){
 const insights=attendanceInsights(subjects);
 if(!insights.length)return null;
 return <section className="attendance-panel attendance-advisory space-y-3" aria-label="Attendance insights and recommendations">
  <h3 className="text-xl font-semibold">Attendance recommendations</h3>
  <p className="text-sm">Recommendations based on recorded counted attendance and your configured subject targets.</p>
  <ul className="attendance-advisory-list">{insights.map(s=><li key={s.id} className="attendance-advisory-card" data-kind={s.kind}>
   <p className="font-semibold">{s.name}</p>
   <p className="attendance-advisory-note">Configured target: {s.target}% · {s.counts.attended}/{s.counts.total} counted {s.countingMode==="per_session"?"sessions":"periods"}</p>
   <p className="text-sm">{s.message}</p>
  </li>)}</ul>
  <p className="text-xs">Advisory only. Future timetable changes, condonation and official examination eligibility are not determined here.</p>
 </section>;
}
