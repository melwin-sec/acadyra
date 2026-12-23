// Pure validation contract only. No route or action invokes deletion.
// Evidence must come from a verified provider exchange and a server-owned,
// atomically consumed intent store, never from request fields.
export const DELETION_ENABLED = false;
export const INTENT_TTL_MS = 5 * 60 * 1000;
export type DeletionIntent = {
  userId: string; sessionId: string; createdAt: number; consumed: boolean;
};
export type ReauthEvidence = {
  userId: string; sessionId: string; provider: string; authenticatedAt: number;
};
export function validDeletionEvidence(intent: DeletionIntent, evidence: ReauthEvidence, now: number, confirmation: string): boolean {
  return confirmation === "DELETE" && !intent.consumed &&
    !!intent.userId && !!intent.sessionId && !!evidence.sessionId &&
    intent.userId === evidence.userId && intent.sessionId !== evidence.sessionId &&
    evidence.provider === "google" &&
    Number.isFinite(now) && Number.isFinite(intent.createdAt) && Number.isFinite(evidence.authenticatedAt) &&
    intent.createdAt <= evidence.authenticatedAt && evidence.authenticatedAt <= now &&
    now - intent.createdAt <= INTENT_TTL_MS;
}
