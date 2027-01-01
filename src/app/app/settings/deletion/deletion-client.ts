import type { DeletionAuthorizationRequest } from "@/lib/foundation-preview/deletion-authorization-request";

export type Challenge = { nonce: string; googleNonce: string; clientId: string };
export type AuthorizationOutcome = "accepted" | "rejected" | "unknown";

export function readChallenge(value: unknown): Challenge | null {
  if (!value || typeof value !== "object") return null;
  const c = value as Record<string, unknown>;
  if (typeof c.nonce !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(c.nonce) ||
      typeof c.googleNonce !== "string" || !/^[0-9a-f]{64}$/.test(c.googleNonce) ||
      typeof c.clientId !== "string" || !/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(c.clientId)) return null;
  return { nonce: c.nonce, googleNonce: c.googleNonce, clientId: c.clientId };
}

export function authorizationOutcome(status: number): AuthorizationOutcome {
  if (status === 202) return "accepted";
  if ([400, 401, 403, 409].includes(status)) return "rejected";
  return "unknown";
}

export function canConfirm(confirmation: string, credential: string | null, deadline: number, now: number): boolean {
  return confirmation === "DELETE" && !!credential && Number.isFinite(deadline) && now < deadline;
}

export async function deletionRequest(owner: string, body: DeletionAuthorizationRequest, signal: AbortSignal) {
  return fetch("/app/settings/deletion/authorize", {
    method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal,
    headers: { "Content-Type": "application/json", "X-Acadyra-Deletion-Owner": owner },
    body: JSON.stringify(body),
  });
}
