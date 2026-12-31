"use client";

import { useActionState, useEffect, useState, useRef } from "react";
import { savePersonalDetails } from "./actions";

type Props = { ownerId: string; name: string; college: string; admissionYear: string; maxYear: number; degree: string; branch: string; semester: string; email: string };

export function PersonalDetailsForm(p: Props) {
  const [name, setName] = useState(p.name);
  const [college, setCollege] = useState(p.college);
  const [year, setYear] = useState(p.admissionYear);
  const [state, action, pending] = useActionState(savePersonalDetails, { error: "" });
  const dirty = name !== p.name || college !== p.college || year !== p.admissionYear;
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!dirty || pending) return;
    const warnUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warnUnload);
    return () => window.removeEventListener("beforeunload", warnUnload);
  }, [dirty, pending]);

  return <form ref={form} action={action} className="edit-details-form settings-form" data-account-dirty={dirty && !pending ? "true" : undefined}>
    <input type="hidden" name="expected_owner" value={p.ownerId}/>
    <h2>Personal details</h2>
    <label>Full name<input className="settings-field" name="name" value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={100} disabled={pending}/></label>
    <label>College (optional)<input className="settings-field" name="college" value={college} onChange={e=>setCollege(e.target.value)} maxLength={150} disabled={pending}/></label>
    <label>Admission year (optional)<input className="settings-field" name="admission_year" type="number" value={year} onChange={e=>setYear(e.target.value)} min={2000} max={p.maxYear} step={1} disabled={pending}/></label>
    <h2>Academic information</h2>
    <dl className="edit-readonly">
      <div><dt>Degree</dt><dd>{p.degree}</dd></div>
      <div><dt>Branch</dt><dd>{p.branch}</dd></div>
      <div><dt>Current semester</dt><dd>{p.semester}</dd></div>
      <div><dt>Email address</dt><dd>{p.email}</dd></div>
    </dl>
    <p className="settings-muted">Academic information and sign-in email are managed separately.</p>
    {state.error && <p role="alert" className="settings-error">{state.error}</p>}
    <button type="submit" className="settings-primary" disabled={pending || !dirty} aria-busy={pending || undefined}>{pending ? "Saving changes…" : "Save changes"}</button>
  </form>;
}
