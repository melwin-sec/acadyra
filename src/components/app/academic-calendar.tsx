import { formatDisplayDate } from "@/components/app/display-date";
import Link from "next/link";
import { KTU_S2_2027, KTU_S2_CLASS_DATES, KTU_S2_EVENTS, KTU_S2_HOLIDAYS, ktuS2Day } from "@/lib/foundation-preview/ktu-s2-calendar";

export function AcademicCalendarDay({date,link=false}:{date:string;link?:boolean}) {
  const day=ktuS2Day(date);
  return <div className="ux-card ux-card-advisory space-y-2 text-sm">
    <p className="font-semibold">KTU S2 · AY 2026–27</p>
    <p>{day ? day.label : "Selected date is outside the published Jan–Jun 2027 calendar."}</p>
    {day?.events.map(e=><p key={e.date}>{e.label}</p>)}
    <p className="break-words">University plan only. Your saved timetable and actual attendance remain separate.</p>
    {link && <Link className="ux-link" href={"/app/timetable?date="+date+"#ktu-s2-calendar"}>View academic calendar</Link>}
  </div>;
}
export function AcademicCalendar({date}:{date:string}) {
  return <section id="ktu-s2-calendar" className="ux-card space-y-3" aria-label="KTU S2 academic calendar 2026–27">
    <h2 className="ux-card-title">KTU S2 academic calendar · 2026–27</h2>
    <p>Revised circular · 29-12-2026 · {KTU_S2_CLASS_DATES.length} numbered instructional days.</p>
    <p>Classes: <time dateTime={KTU_S2_2027.classStart}>{formatDisplayDate(KTU_S2_2027.classStart)}</time> – <time dateTime={KTU_S2_2027.classEnd}>{formatDisplayDate(KTU_S2_2027.classEnd)}</time>.</p>
    <AcademicCalendarDay date={date}/>
    <details className="space-y-2"><summary className="ux-link cursor-pointer">Academic milestones (22)</summary>
      <ul className="space-y-2">{KTU_S2_EVENTS.map(e=><li key={e.date} className="break-words"><time dateTime={e.date}>{formatDisplayDate(e.date)}</time>{e.end && <> – <time dateTime={e.end}>{formatDisplayDate(e.end)}</time></>} · {e.label}</li>)}</ul>
    </details>
    <details className="space-y-2"><summary className="ux-link cursor-pointer">Numbered instructional dates (72)</summary>
      <ol className="grid grid-cols-1 gap-1 sm:grid-cols-2">{KTU_S2_CLASS_DATES.map((d,i)=><li key={d}>Day {i+1} · <time dateTime={d}>{formatDisplayDate(d)}</time></li>)}</ol>
    </details>
    <details className="space-y-2"><summary className="ux-link cursor-pointer">Published holidays (11)</summary>
      <ul className="space-y-1">{KTU_S2_HOLIDAYS.map(h=><li key={h.date}><time dateTime={h.date}>{formatDisplayDate(h.date)}</time> · {h.label}{h.tentative?" (tentative)":""}</li>)}</ul>
    </details>
    <p className="text-sm">The 05-05-2027 row also mentions exams; 19-05-2027 is listed separately and in the event summary. Confirm with the university examination notification.</p>
    <p className="text-sm">College make-up classes, local holidays and updated notices may differ. The circular requires rescheduling lost instructional days, including Saturdays. No attendance or timetable entries are changed automatically.</p>
    <p className="text-sm break-words">Source: supplied APJAKTU circular, {KTU_S2_2027.reference}, dated 29-12-2026, pp. 3–5. Official online copy not independently verified.</p>
  </section>;
}
