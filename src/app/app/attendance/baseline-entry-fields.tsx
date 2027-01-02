"use client";

import { useState } from "react";
import { baselinePercentageRange, matchesBaselinePercentage } from "@/lib/foundation-preview/baseline-percentage";
import { formatAttendancePercentage } from "@/lib/foundation-preview/attendance";

type Props = { initialTotal?: number; initialAttended?: number; unit: "sessions" | "periods" };

export function BaselineEntryFields({ initialTotal, initialAttended, unit }: Props) {
  const [percentage,setPercentage] = useState("");
  const [total,setTotal] = useState(initialTotal === undefined ? "" : String(initialTotal));
  const [attended,setAttended] = useState(initialAttended === undefined ? "" : String(initialAttended));
  const range = percentage.trim() ? baselinePercentageRange(percentage,total) : null;
  const unique = range !== null && range.min === range.max ? range.min : null;
  const countsValid = /^\d{1,7}$/.test(total) && /^\d{1,7}$/.test(attended) &&
    Number(total) <= 1000000 && Number(attended) <= Number(total);
  const matches = countsValid && matchesBaselinePercentage(percentage,Number(total),Number(attended));

  return <div className="space-y-2">
    <label className="block">
      Ezygo attendance percentage (optional)
      <input className="attendance-field" name="official_percentage" type="text" inputMode="decimal" maxLength={8}
        placeholder="e.g. 83.33" value={percentage} onChange={event=>setPercentage(event.target.value)} />
    </label>
    <p className="attendance-compact-note">Copy the percentage as displayed, without the % sign. Enter the total conducted {unit} from the same report and date. If you know both counts, you can leave the percentage blank.</p>
    <div className="grid grid-cols-2 gap-2">
      <label>
        Total counted units
        <input className="attendance-field" name="total" type="number" min="0" max="1000000" step="1" required
          value={total} onChange={event=>setTotal(event.target.value)} />
      </label>
      <label>
        Attended units
        <input className="attendance-field" name="attended" type="number" min="0" max="1000000" step="1" required
          value={attended} onChange={event=>setAttended(event.target.value)} />
      </label>
    </div>
    {percentage.trim() && <div className="attendance-compact-note" aria-live="polite">
      {!range ? <p>Enter a percentage from 0 to 100 (up to four decimal places) and a positive whole conducted count.</p>
        : range.min > range.max ? <p>No whole attended count matches this percentage and total. Check the report or enter verified counts without a percentage.</p>
        : unique !== null ? <p>Suggested attended count: <strong>{unique}</strong>. Verify it with the official report before saving.</p>
        : <p>This displayed percentage can represent {range.min}–{range.max} attended units. Enter the actual attended count from the report.</p>}
      {countsValid && !matches && <p>These counts do not match the entered percentage. Check them before saving, or clear the optional percentage if the counts are verified.</p>}
    </div>}
    {unique !== null && <button type="button" className="attendance-button" onClick={()=>setAttended(String(unique))}>Use suggested count</button>}
    {countsValid && <p className="attendance-compact-note" aria-live="polite">Acadyra starting attendance: <strong>{formatAttendancePercentage({attended:Number(attended),total:Number(total)})}</strong>. Display precision may differ from Ezygo; predictions use the confirmed whole counts.</p>}
  </div>;
}
