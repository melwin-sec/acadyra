/** Entry footer icons mirror the landing's privacy, terms and contact artwork. */
export function EntryFooterIcon({href}:{href:"/privacy"|"/terms"|"/help"|"/contact"}) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {href === "/privacy" && <><path d="M12 3l8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z"/><path d="m9 12 2 2 4-4"/></>}
    {href === "/terms" && <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>}
    {href === "/help" && <><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-2.9 2.1-2.9 4M12 17h.01"/></>}
    {href === "/contact" && <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>}
  </svg>;
}

/** Standard multicolor Google G, decorative alongside the named provider button. */
export function GoogleSignInIcon() {
  return <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
    <path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.67-.35-3.93H24v7.43h11a9.4 9.4 0 0 1-4.08 6.17v5.13h6.61c3.87-3.57 6.08-8.83 6.08-14.8Z"/>
    <path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.51-4.74l-6.61-5.13c-1.83 1.23-4.17 1.96-6.9 1.96-5.32 0-9.83-3.59-11.44-8.41H5.74v5.29A20 20 0 0 0 24 44Z"/>
    <path fill="#FBBC05" d="M12.56 27.68a12 12 0 0 1 0-7.36v-5.29H5.74a20 20 0 0 0 0 17.94l6.82-5.29Z"/>
    <path fill="#EA4335" d="M24 11.91c3 0 5.69 1.03 7.81 3.05l5.85-5.85C34.11 5.81 29.51 4 24 4A20 20 0 0 0 5.74 15.03l6.82 5.29c1.61-4.82 6.12-8.41 11.44-8.41Z"/>
  </svg>;
}
