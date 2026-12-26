"use client";

import styles from "./reload-button.module.css";

/** Explicit document reload for browser and standalone app windows.
 * The browser retains its normal session and unsaved-change handling. */
export function ReloadButton() {
  return (
    <button type="button" className={styles.reloadButton} aria-label="Reload page" title="Reload page" onClick={() => window.location.reload()}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M20 11a8 8 0 1 0-2.3 6.1M20 4v7h-7"/>
      </svg>
    </button>
  );
}
