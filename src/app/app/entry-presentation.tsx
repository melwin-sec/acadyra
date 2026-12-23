interface EntryIntroProps {
  authenticated: boolean;
  environmentSummary: string;
}

export function EntryIntro({ authenticated, environmentSummary }: EntryIntroProps) {
  return (
    <header className="entry-intro">
      <p className="entry-kicker">{authenticated ? "Student setup" : "Account access"}</p>
      <h1 className="entry-page-title">
        {authenticated ? "Complete your student setup" : "Continue to ACADYRA"}
      </h1>
      <p className="entry-lede">
        {authenticated
          ? "Review your programme details and choose the required subjects to start."
          : "Sign in to manage attendance, timetable and subjects."}
      </p>
      <p className="entry-environment">{environmentSummary}</p>
    </header>
  );
}
