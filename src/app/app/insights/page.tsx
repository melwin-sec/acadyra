import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { WorkspaceLoading } from "../workspace-loading";
import { WorkspaceNav } from "../workspace-nav";
import { previewClient } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { readAttendanceSemester } from "@/lib/foundation-preview/attendance-read";
import { countsFor } from "@/lib/foundation-preview/attendance";
import "../attendance/attendance.css";
import Prediction from "../attendance/prediction";
import LeavePlanner from "../attendance/leave-planner";
import RecoveryPlanner from "../attendance/recovery-planner";
import RiskOverview from "../attendance/risk-overview";
import AttendanceInsights from "../attendance/attendance-insights";
import GoalSimulator from "../attendance/goal-simulator";
import { InsightsTarget } from "../attendance/insights-target";

const path = previewPath + "/insights";
async function InsightsContent({ searchParams }: { searchParams: Promise<{history?: string}> }) {
  await connection();
  const q = await searchParams;
  const data = await readAttendanceSemester(await previewClient(), q.history);
  if (data.kind !== "ready") return <main id="foundation-main" tabIndex={-1} className="attendance-workspace p-6"><p role="alert">Unable to load complete attendance insights.</p><Link href={path}>Back to active insights</Link></main>;
  const { viewing, readonly, archives, subjects, rows, baselinesBySubject } = data;
  const eligible = subjects.filter(s => s.status === "active");
  return <main id="foundation-main" tabIndex={-1} className="attendance-workspace mx-auto max-w-6xl space-y-6 px-4 py-8">
    <WorkspaceNav current="insights" history={readonly ? viewing.id : undefined}/>
    <header className="attendance-page-header"><p className="attendance-eyebrow">Academic intelligence</p><h1 className="attendance-heading">My insights — S{viewing.semester}</h1><p className="attendance-page-description">{readonly ? "Archived semester — read only." : "Understand your recorded attendance and explore read-only future scenarios."}</p></header>
    {archives.length > 0 && <nav aria-label="Insights history" className="flex flex-wrap gap-2"><Link className="attendance-history-link" href={path} aria-current={!readonly ? "page" : undefined}>Active insights</Link>{archives.map(s => <Link key={s.id} className="attendance-history-link" href={path+"?history="+s.id} aria-current={readonly && s.id===viewing.id ? "page" : undefined}>Archived S{s.semester} ({s.created_at.slice(0,10)})</Link>)}</nav>}
      <InsightsTarget>
        {eligible.length === 0 ? (
          <p className="ux-message ux-message-empty">No active subjects are available for attendance insights.</p>
        ) : (
          <>
            <RiskOverview
              subjects={eligible.map((s) => ({
                id: s.id,
                name: s.name,
                counts: countsFor(
                  rows.filter((e) => e.student_subject_id === s.id),
                  baselinesBySubject.get(s.id) ?? null,
                ),
                target: s.attendance_target,
              }))}
            />
            <AttendanceInsights
              subjects={eligible.map((s) => ({
                id: s.id,
                name: s.name,
                counts: countsFor(
                  rows.filter((e) => e.student_subject_id === s.id),
                  baselinesBySubject.get(s.id) ?? null,
                ),
                target: s.attendance_target,
                countingMode: s.counting_mode === "per_session" ? ("per_session" as const) : ("per_period" as const),
              }))}
            />
          </>
        )}
      </InsightsTarget>


    {!readonly && <section aria-label="Subject planning tools" className="attendance-subject-grid">{eligible.map(s => {
      const c = countsFor(rows.filter(e => e.student_subject_id === s.id), baselinesBySubject.get(s.id) ?? null);
      return <article key={s.id} aria-label={s.name+" attendance summary"} className="attendance-panel space-y-3"><h2 className="font-semibold">{s.name}</h2>
                  <div className="attendance-planners">
                    <p className="attendance-compact-note">
                      Planning tools: simulate a future result, estimate leave impact, calculate recovery, or compare goal scenarios. Expand each planner for its inputs. All estimates are read-only.
                    </p>
                    <Prediction
                      counts={c}
                      target={s.attendance_target}
                      countingMode={s.counting_mode === "per_session" ? "per_session" : "per_period"}
                    />
                    <LeavePlanner
                      counts={c}
                      target={s.attendance_target}
                      countingMode={s.counting_mode === "per_session" ? "per_session" : "per_period"}
                    />
                    <RecoveryPlanner
                      counts={c}
                      target={s.attendance_target}
                      countingMode={s.counting_mode === "per_session" ? "per_session" : "per_period"}
                    />
                    <GoalSimulator
                      counts={c}
                      target={s.attendance_target}
                      countingMode={s.counting_mode === "per_session" ? "per_session" : "per_period"}
                    />
                  </div>

      </article>;
    })}</section>}
    <Link className="ux-link" href={previewPath+"/attendance"+(readonly?"?history="+viewing.id:"")}>Back to attendance records</Link>
  </main>;
}
export default function InsightsPage({searchParams}: {searchParams: Promise<{history?: string}>}) {
  return <Suspense fallback={<WorkspaceLoading message="Loading insights…"/>}><InsightsContent searchParams={searchParams}/></Suspense>;
}
