import { BrandSymbol } from "@/components/brand/brand-symbol";

export function WorkspaceLoading({ message }: { message: string }) {
  return (
    <main id="foundation-main" tabIndex={-1} className="ux-state-shell">
      <div className="ux-state-panel">
        <BrandSymbol alt="" />
        <p className="ux-state-kicker">ACADYRA workspace</p>
        <p role="status" className="ux-state-heading">{message}</p>
        <div aria-busy="true" aria-hidden="true" className="ux-state-placeholder">
          <span /><span /><span />
        </div>
        <p className="ux-description">Preparing your screen.</p>
      </div>
    </main>
  );
}
