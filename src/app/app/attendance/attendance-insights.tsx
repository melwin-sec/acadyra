import {attendanceInsights,type InsightInput} from "@/lib/foundation-preview/attendance-insights";
export default function AttendanceInsights({subjects}:{subjects:InsightInput[]}){
 const insights=attendanceInsights(subjects);
 if(!insights.length)return null;
 return <section className="attendance-panel space-y-3" aria-label="Attendance insights and recommendations">
  <h3 className="text-xl font-semibold">Attendance recommendations</h3>
  <p className="text-sm">Recommendations based on recorded counted attendance and your configured subject targets.</p>
  <ul className="space-y-3">{insights.map(s=><li key={s.id} className="space-y-1 border-b pb-2 last:border-b-0">
   <p className="font-semibold">{s.name}</p>
   <p className="text-sm">{s.message}</p>
  </li>)}</ul>
  <p className="text-xs">Advisory only. Future timetable changes, condonation and official examination eligibility are not determined here.</p>
 </section>;
}
