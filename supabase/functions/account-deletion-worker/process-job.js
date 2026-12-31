export async function processJob(sql, admin) {
  // One worker at a time. Session lock is separate from personal write locks.
  const connection = await sql.reserve();
  try {
    const [lock] = await connection`select pg_try_advisory_lock(52705, 15) as acquired`;
    if (!lock.acquired) return;
    try {
      const [job] = await connection`
        select * from foundation_private.next_deletion_job()`;
      if (!job) return;
      const u = job.user_id;
      let stage = job.stage;
      const advance = async (next) => {
        await connection`select foundation_private.worker_checkpoint(${u}::uuid,${stage},${next})`;
        stage = next;
      };
      if (stage === "fenced") {
        // Ban new sign-ins before revoking sessions. A ban alone is insufficient.
        const { error } = await admin.auth.admin.updateUserById(u, { ban_duration: "876000h" });
        if (error) throw new Error("Auth restriction failed");
        await connection`select foundation_private.worker_revoke_sessions(${u}::uuid)`;
        stage = "sessions-revoked";
      }
      if (stage === "sessions-revoked") {
        // The target comes only from the durable authorized job. Storage API
        // removal is retryable; SQL verifies absence before advancing the job.
        const { error: storageError } = await admin.storage.from("student-avatars").remove([`${u}/avatar.jpg`]);
        if (storageError) throw new Error("Avatar cleanup failed");
        await connection`select foundation_private.worker_purge(${u}::uuid)`;
        stage = "records-purged";
      }
      if (stage === "records-purged") {
        const { error } = await admin.auth.admin.deleteUser(u, false);
        // A previous attempt may have succeeded before its checkpoint.
        if (error && error.code !== "user_not_found") throw new Error("Auth removal failed");
        await advance("auth-removed");
      }
      if (stage === "auth-removed") {
        await connection`select foundation_private.worker_verify_complete(${u}::uuid)`;
      }
    } finally {
      await connection`select pg_advisory_unlock(52705,15)`;
    }
  } finally {
    connection.release();
  }
}
