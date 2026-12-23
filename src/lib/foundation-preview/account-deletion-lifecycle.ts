import { DELETION_ENABLED, validDeletionEvidence, type DeletionIntent, type ReauthEvidence } from "./account-deletion-intent";

// Internal orchestration contract. No production adapter or route is registered.
// All operations must be idempotent and scoped to the durable authorized job.
export type DeletionStage = "fenced" | "sessions-revoked" | "records-purged" | "auth-removed" | "complete";
export type DeletionJob = Readonly<{ userId: string; stage: DeletionStage }>;
export interface DeletionBackend {
  // Verify current session and fresh provider evidence server-side, then
  // atomically consume the intent and establish the durable write fence.
  authorizeAndFence(intent: DeletionIntent, evidence: ReauthEvidence): Promise<DeletionJob>;
  // Hold an exclusive per-job lease across external calls and checkpoints.
  withJobLease(userId: string, work: (job: DeletionJob) => Promise<void>): Promise<void>;
  revokeSessions(job: DeletionJob): Promise<void>;
  purgeRecords(job: DeletionJob): Promise<void>;
  removeAuthUser(job: DeletionJob): Promise<void>;
  verifyRemoval(job: DeletionJob): Promise<boolean>;
  checkpoint(job: DeletionJob, next: DeletionStage): Promise<DeletionJob>;
}

export async function resumeAuthorizedJob(backend: DeletionBackend, initial: DeletionJob): Promise<void> {
  await backend.withJobLease(initial.userId, async current => {
    if (current.userId !== initial.userId) throw new Error("Deletion identity mismatch");
    let job = current;
    const advance = async (next: DeletionStage) => {
      const saved = await backend.checkpoint(job, next);
      if (saved.userId !== initial.userId || saved.stage !== next) throw new Error("Deletion checkpoint mismatch");
      job = saved;
    };
    if (job.stage === "fenced") {
      await backend.revokeSessions(job);
      await advance("sessions-revoked");
    }
    if (job.stage === "sessions-revoked") {
      await backend.purgeRecords(job);
      await advance("records-purged");
    }
    if (job.stage === "records-purged") {
      await backend.removeAuthUser(job);
      await advance("auth-removed");
    }
    if (job.stage === "auth-removed") {
      if (!await backend.verifyRemoval(job)) throw new Error("Deletion verification incomplete");
      await advance("complete");
    }
    if (job.stage !== "complete") throw new Error("Invalid deletion stage");
  });
}

// Deliberately disabled even if a caller supplies a backend. Do not expose
// resumeAuthorizedJob to request handlers; it is an internal testable contract.
export async function requestAccountDeletion(backend: DeletionBackend, intent: DeletionIntent, evidence: ReauthEvidence, confirmation: string): Promise<void> {
  if (!DELETION_ENABLED) throw new Error("Account deletion unavailable");
  if (!validDeletionEvidence(intent, evidence, Date.now(), confirmation)) throw new Error("Invalid deletion authorization");
  const job = await backend.authorizeAndFence(intent, evidence);
  if (job.userId !== intent.userId || job.stage !== "fenced") throw new Error("Deletion authorization mismatch");
  await resumeAuthorizedJob(backend, job);
}
