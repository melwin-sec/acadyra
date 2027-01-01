type Props = { degree: string | null; branch: string | null; college: string | null; admissionYear: number | null; semester: string | null; unavailable: boolean };

export function ProfileFacts(p: Props) {
  const rows = [
    { label: "Degree", value: p.degree, path: "M3 9l9-5 9 5-9 5-9-5Zm4 3v5c3 3 7 3 10 0v-5" },
    { label: "Branch", value: p.branch, path: "M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1v14" },
    { label: "College", value: p.college, path: "M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6M9 10h6" },
    { label: "Admission year", value: p.admissionYear?.toString(), path: "M5 5h14v16H5zM8 3v4m8-4v4M5 10h14" },
    { label: "Semester", value: p.semester, path: "m3 7 9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4" },
  ].filter(row => row.value?.trim());
  return <section className="minimal-profile-academic" aria-labelledby="profile-academic">
    <h2 id="profile-academic">Academic overview</h2>
    {rows.length > 0 && <dl className="minimal-profile-facts">
      {rows.map(row => <div key={row.label} className="minimal-profile-fact">
        <dt><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={row.path}/></svg><span>{row.label}</span></dt>
        <dd>{row.value}</dd>
      </div>)}
    </dl>}
    {p.unavailable ? <p className="settings-muted" role="status">Some academic information is unavailable.</p> : !p.semester && <p className="settings-muted">Academic setup not configured.</p>}
  </section>;
}
