export function WorkspaceLoading({ message }: { message: string }) {
  return (
    <main id="foundation-main" tabIndex={-1} className="ux-state-shell">
      <p role="status" className="ux-caption">{message}</p>
    </main>
  );
}
