"use client";

import { useState } from "react";
import {
  formatAttendancePercentage,
  type AttendanceLevel,
  type Counts,
} from "@/lib/foundation-preview/attendance";
import type { RiskPriority } from "@/lib/foundation-preview/risk-overview";
import Prediction from "../attendance/prediction";
import LeavePlanner from "../attendance/leave-planner";
import RecoveryPlanner from "../attendance/recovery-planner";
import GoalSimulator from "../attendance/goal-simulator";

export type PlannerSubject = {
  id: string;
  name: string;
  code: string | null;
  counts: Counts;
  target: number;
  countingMode: "per_period" | "per_session";
  level: AttendanceLevel;
  priority: RiskPriority;
  meets: boolean | null;
  safe: number;
  recovery: number | null;
};

const tools = [
  { id: "prediction", label: "What if?", description: "Compare future attended and missed classes" },
  { id: "leave", label: "Miss classes", description: "Check a planned absence" },
  { id: "recovery", label: "Recover", description: "Find how many classes you need to attend" },
  { id: "goal", label: "Compare goals", description: "Compare different attendance scenarios" },
] as const;
type Tool = (typeof tools)[number]["id"];

const priorityLabels: Record<RiskPriority, string> = {
  unreachable: "Unattainable",
  needs_recovery: "Below target",
  not_started: "Not started",
  on_target: "On target",
};

function pickInitialSubject(subjects: PlannerSubject[]): string {
  // Default to the active subject with the most recorded units (preserving risk order on ties).
  // Falls back cleanly to the highest-priority subject when nothing is recorded yet.
  let chosen = subjects[0];
  for (const subject of subjects) {
    if (subject.counts.total > chosen.counts.total) {
      chosen = subject;
    }
  }
  return chosen?.id ?? "";
}

export default function SmartPlanner({ subjects }: { subjects: PlannerSubject[] }) {
  const [selectedId, setSelectedId] = useState<string>(() => pickInitialSubject(subjects));
  const [tool, setTool] = useState<Tool>("prediction");

  if (subjects.length === 0) return null;

  const selected = subjects.find((s) => s.id === selectedId) ?? subjects[0];
  const unit = selected.countingMode === "per_session" ? "sessions" : "periods";

  return (
    <section aria-label="Subject planning tools" className="insights-planner-section">
      <div className="insights-selector-card">
        <div className="insights-selector-header">
          <div>
            <h2 className="attendance-section-title">Plan by subject</h2>
            <p className="attendance-compact-note">Choose a subject and a planning tool.</p>
          </div>
          <span className="attendance-count-pill">
            {subjects.length} {subjects.length === 1 ? "subject" : "subjects"}
          </span>
        </div>

        <label className="insights-selector-label">
          <span>Select subject for planning</span>
          <select
            aria-label="Select subject for planning"
            className="attendance-field"
            value={selected.id}
            onChange={(event) => setSelectedId(event.target.value)}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.code ? ` (${s.code})` : ""} · {formatAttendancePercentage(s.counts)}
              </option>
            ))}
          </select>
        </label>


      </div>

      <article
        aria-label={`${selected.name} attendance summary`}
        className="attendance-panel insights-planner-panel"
      >
        <div className="insights-recorded-card">
          <div className="insights-recorded-head">
            <div>
              <p className="insights-recorded-eyebrow">Recorded attendance</p>
              <h3 className="insights-recorded-title">
                {selected.name}
                {selected.code && <small className="attendance-subject-code"> ({selected.code})</small>}
              </h3>
            </div>
            <div className="insights-recorded-score">
              <p className="insights-recorded-pct">{formatAttendancePercentage(selected.counts)}</p>
              <span className="advisory-risk-pill" data-priority={selected.priority}>
                {priorityLabels[selected.priority]}
              </span>
            </div>
          </div>

          <p className="insights-recorded-meta">
            <span>
              <strong>
                {selected.counts.attended}/{selected.counts.total}
              </strong>{" "}
              counted {unit}
            </span>
            <span>
              Target: <strong>{selected.target}%</strong>
            </span>
            <span>
              Counting: <strong>{selected.countingMode === "per_session" ? "Per session" : "Per period"}</strong>
            </span>

          </p>

          <p className="insights-recorded-action">
            {selected.meets === null
              ? "No recorded attendance to assess yet."
              : selected.meets
                ? `Up to ${selected.safe} additional counted ${unit} could be missed while staying at ${selected.target}%.`
                : selected.recovery === null
                  ? `The ${selected.target}% target cannot be reached by attending more ${unit} alone.`
                  : `Attend at least ${selected.recovery} more counted ${unit} without misses to reach ${selected.target}%.`}
          </p>
        </div>

        <div className="insights-projection-divider">
          <span className="insights-projection-badge">Hypothetical projections</span>
          <p className="attendance-compact-note">
            Read-only estimates only. Saved attendance is never modified.
          </p>
        </div>

        <fieldset className="insights-tool-picker">
          <legend>Choose planning tool</legend>
          <div className="insights-tool-grid">
            {tools.map(item => <button key={item.id} type="button" className="insights-tool-choice" aria-pressed={tool===item.id} onClick={()=>setTool(item.id)}>
              <strong>{item.label}</strong><span>{item.description}</span>
            </button>)}
          </div>
          <p className="attendance-compact-note">Switching tools or subjects resets the current scenario.</p>
        </fieldset>

        <div className="attendance-planners">
          {tool === "prediction" && <Prediction
            key={`prediction-${selected.id}`}
            counts={selected.counts}
            target={selected.target}
            countingMode={selected.countingMode}
          />}
          {tool === "leave" && <LeavePlanner
            key={`leave-${selected.id}`}
            embedded
            counts={selected.counts}
            target={selected.target}
            countingMode={selected.countingMode}
          />}
          {tool === "recovery" && <RecoveryPlanner
            key={`recovery-${selected.id}`}
            embedded
            counts={selected.counts}
            target={selected.target}
            countingMode={selected.countingMode}
          />}
          {tool === "goal" && <GoalSimulator
            key={`goal-${selected.id}`}
            embedded
            counts={selected.counts}
            target={selected.target}
            countingMode={selected.countingMode}
          />}
        </div>
      </article>
    </section>
  );
}
