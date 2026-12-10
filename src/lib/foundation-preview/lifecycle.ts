import { previewPath, type NativeConfig } from "./config";
export type AuthIntent = "confirm" | "recovery" | "google";
export function readEmail(form: FormData) {
  const email = form.get("email");
  if (typeof email !== "string") return null;
  const value = email.trim();
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value : null;
}
export function readNewPassword(form: FormData) {
  const value = form.get("password");
  return typeof value === "string" && value.length >= 12 && value.length <= 128 && value === form.get("confirmation") ? value : null;
}
export function readCallback(search: URLSearchParams) {
  const intent = search.get("intent");
  const code = search.get("code");
  if ((intent !== "confirm" && intent !== "recovery" && intent !== "google") || !code || !/^[A-Za-z0-9_-]{1,512}$/.test(code) || search.getAll("code").length !== 1 || search.getAll("intent").length !== 1 || search.has("error") || search.has("error_code") || search.has("error_description")) return null;
  return { intent, code } as { intent: AuthIntent; code: string };
}
export function callbackUrl(origin: string, intent: AuthIntent) {
  return origin + previewPath + "/callback?intent=" + intent;
}

// Password-based auth is retained solely for the isolated loopback test stack.
export function emailAuthEnabled(config: NativeConfig | null) {
  return config?.mode === "local";
}
export function authIntentEnabled(intent: AuthIntent, config: NativeConfig | null, env: Record<string, string | undefined>) {
  return intent === "google" ? googleAuthEnabled(config, env) : emailAuthEnabled(config);
}

// Opt in only on a configured hosted runtime, never on a disposable test database.
export function googleAuthEnabled(config: NativeConfig | null, env: Record<string, string | undefined>) {
  return !!config && config.mode !== "local" && env.ACADYRA_GOOGLE_AUTH === "1";
}
// The server accepts only the configured Supabase authorization endpoint, not an arbitrary redirect.
export function googleAuthorizeUrl(value: string | null | undefined, config: NativeConfig): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.origin !== config.url || url.pathname !== "/auth/v1/authorize" ||
        url.username || url.password || url.hash ||
        url.searchParams.getAll("provider").length !== 1 ||
        url.searchParams.get("provider") !== "google" ||
        url.searchParams.getAll("redirect_to").length !== 1 ||
        url.searchParams.get("redirect_to") !== callbackUrl(config.origin, "google") ||
        url.searchParams.getAll("code_challenge_method").length !== 1 ||
        url.searchParams.get("code_challenge_method") !== "s256" ||
        url.searchParams.getAll("code_challenge").length !== 1 ||
        !/^[A-Za-z0-9_-]{43}$/.test(url.searchParams.get("code_challenge") ?? "")) return null;
    return url.toString();
  } catch { return null; }
}
