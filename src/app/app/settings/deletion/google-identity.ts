type GoogleIdentity = {
  initialize(config: { client_id: string; nonce: string; essential_claims: string; ux_mode: "popup"; auto_select: false; button_auto_select: false; callback: (value: { credential?: string }) => void }): void;
  renderButton(parent: HTMLElement, config: { type: "standard"; size: "large"; text: "signin_with"; width: number }): void;
  cancel(): void;
};
function identity() {
  return (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;
}
let loading: Promise<GoogleIdentity> | null = null;
export function loadGoogleIdentity(): Promise<GoogleIdentity> {
  const existing = identity();
  if (existing) return Promise.resolve(existing);
  if (loading) return loading;
  loading = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    const timer = window.setTimeout(fail, 12000);
    function fail() { window.clearTimeout(timer); script.remove(); reject(new Error("Google unavailable")); }
    script.onerror = fail;
    script.onload = () => {
      window.clearTimeout(timer);
      const api = identity();
      if (api) resolve(api); else fail();
    };
    document.head.append(script);
  }).catch(error => { loading = null; throw error; });
  return loading;
}
