"use client";

import { useActionState, useEffect, useLayoutEffect, useState } from "react";
import { allowAccountNavigation, visibleAccountChange } from "../../account-navigation-guard";
import { savePersonalDetails } from "./actions";

type Props = { ownerId: string; name: string; college: string; admissionYear: string; maxYear: number; degree: string; branch: string; semester: string; email: string };

export function PersonalDetailsForm(p: Props) {
  const [name, setName] = useState(p.name);
  const [college, setCollege] = useState(p.college);
  const [year, setYear] = useState(p.admissionYear);
  const [state, action, pending] = useActionState(savePersonalDetails, { error: "" });
  const [showError, setShowError] = useState(false);
  // React Activity retains hidden routes. Discard local values on hide, not
  // just on unmount; saved values are supplied by the keyed server boundary.
  useLayoutEffect(() => () => {
    setName(p.name);
    setCollege(p.college);
    setYear(p.admissionYear);
    setShowError(false);
  }, [p.name, p.college, p.admissionYear]);
  const dirty = name !== p.name || college !== p.college || year !== p.admissionYear;
  useEffect(() => {
    function warnUnload(event: BeforeUnloadEvent) {
      if (visibleAccountChange('[data-account-dirty="true"],[data-account-saving="true"]')) { event.preventDefault(); event.returnValue = ""; }
    }
    function warnLink(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!link || link.hasAttribute("download") || (link.getAttribute("target") && link.getAttribute("target") !== "_self")) return;
      const destination = new URL(link.getAttribute("href")!, window.location.href);
      if (destination.origin === location.origin && destination.pathname === location.pathname && destination.search === location.search) return;
      if (!allowAccountNavigation()) { event.preventDefault(); event.stopPropagation(); }
    }
    window.addEventListener("beforeunload", warnUnload);
    document.addEventListener("click", warnLink, true);
    return () => {
      window.removeEventListener("beforeunload", warnUnload);
      document.removeEventListener("click", warnLink, true);
    };
  }, []);

  return <form action={action} className="edit-details-form settings-form" data-account-dirty={dirty && !pending ? "true" : undefined} data-account-saving={pending ? "true" : undefined} onSubmit={() => setShowError(true)}>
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
    {showError && state.error && <p role="alert" className="settings-error">{state.error}</p>}
    <button type="submit" className="settings-primary" disabled={pending || !dirty} aria-busy={pending || undefined}>{pending ? "Saving changes…" : "Save changes"}</button>
  </form>;
}
