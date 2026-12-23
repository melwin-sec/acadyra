import { describe, expect, it, vi } from "vitest";
import { requestAccountDeletion, resumeAuthorizedJob, type DeletionBackend, type DeletionJob } from "./account-deletion-lifecycle";

function fixture() {
  let job: DeletionJob = { userId: "synthetic-a", stage: "fenced" };
  const backend: DeletionBackend = {
    authorizeAndFence: vi.fn(async () => job),
    withJobLease: async (_id, work) => work(job),
    revokeSessions: vi.fn(async () => {}),
    purgeRecords: vi.fn(async () => {}),
    removeAuthUser: vi.fn(async () => {}),
    verifyRemoval: vi.fn(async () => true),
    checkpoint: async (current, next) => (job = { userId: current.userId, stage: next }),
  };
  return { backend, getJob: () => job };
}

describe("disabled account deletion lifecycle contract", () => {
  it("rejects all requests before touching a backend", async () => {
    const { backend } = fixture();
    await expect(requestAccountDeletion(backend,
      { userId: "synthetic-a", sessionId: "old", createdAt: Date.now(), consumed: false },
      { userId: "synthetic-a", sessionId: "new", provider: "google", authenticatedAt: Date.now() },
      "DELETE")).rejects.toThrow("unavailable");
    expect(backend.authorizeAndFence).not.toHaveBeenCalled();
  });
  it("resumes after an Auth failure without repeating checkpointed steps", async () => {
    const { backend, getJob } = fixture();
    vi.mocked(backend.removeAuthUser).mockRejectedValueOnce(new Error("synthetic failure"));
    await expect(resumeAuthorizedJob(backend, getJob())).rejects.toThrow("synthetic failure");
    expect(getJob().stage).toBe("records-purged");
    await resumeAuthorizedJob(backend, getJob());
    expect(getJob().stage).toBe("complete");
    expect(backend.revokeSessions).toHaveBeenCalledTimes(1);
    expect(backend.purgeRecords).toHaveBeenCalledTimes(1);
    expect(backend.removeAuthUser).toHaveBeenCalledTimes(2);
  });
  it("does not claim completion when removal cannot be verified", async () => {
    const { backend, getJob } = fixture();
    vi.mocked(backend.verifyRemoval).mockResolvedValueOnce(false);
    await expect(resumeAuthorizedJob(backend, getJob())).rejects.toThrow("verification incomplete");
    expect(getJob().stage).toBe("auth-removed");
    await resumeAuthorizedJob(backend, getJob());
    expect(getJob().stage).toBe("complete");
    expect(backend.removeAuthUser).toHaveBeenCalledTimes(1);
  });
  it("rejects a foreign job before any deletion operation", async () => {
    const { backend } = fixture();
    await expect(resumeAuthorizedJob(backend, { userId: "synthetic-b", stage: "fenced" })).rejects.toThrow("identity mismatch");
    expect(backend.revokeSessions).not.toHaveBeenCalled();
  });
});
