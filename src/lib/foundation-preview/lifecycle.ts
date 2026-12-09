import { previewPath } from "./config";
export type AuthIntent = "confirm" | "recovery";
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
  if ((intent !== "confirm" && intent !== "recovery") || !code || !/^[A-Za-z0-9_-]{1,512}$/.test(code) || search.getAll("code").length !== 1 || search.getAll("intent").length !== 1 || search.has("error")) return null;
  return { intent, code } as { intent: AuthIntent; code: string };
}
export function callbackUrl(origin: string, intent: AuthIntent) {
  return origin + previewPath + "/callback?intent=" + intent;
}
