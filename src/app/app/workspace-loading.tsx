export function WorkspaceLoading({ message }: { message: string }) {
  return (
    <main id="foundation-main" tabIndex={-1} className="ux-state-shell" data-system-state="loading">
      <p role="status" className="ux-state-loading-label">{message}</p>
      <div className="workspace-placeholder" aria-hidden="true">
        <div className="workspace-placeholder-heading" />
        <div className="workspace-placeholder-grid">
          <div /><div /><div />
        </div>
        <div className="workspace-placeholder-panel" />
      </div>
    </main>
  );
}
