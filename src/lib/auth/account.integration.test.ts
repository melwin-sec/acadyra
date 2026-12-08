import { randomUUID } from "node:crypto";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe.skipIf(process.env.ACADYRA_RUN_DISPOSABLE_TESTS !== "1")("account synchronization on disposable PostgreSQL", () => {
  it("upserts one verified identity and rejects an email owned by another identity", async () => {
    const target = new URL(process.env.DATABASE_URL ?? "");
    if (target.hostname !== "127.0.0.1" || target.port !== "55432" || target.pathname !== "/acadyra_test") {
      throw new Error("Integration test requires the dedicated disposable loopback database");
    }
    const { prisma } = await import("@/lib/prisma");
    const { syncAcadyraAccount } = await import("./account");
    const { AccountLinkConflictError } = await import("./account-mapping");
    try {
      const server = await prisma.$queryRaw<{ address: string; db: string }[]>`SELECT inet_server_addr()::text AS address, current_database() AS db`;
      expect(server[0]).toEqual({ address: "127.0.0.1/32", db: "acadyra_test" });
      const authId = randomUUID();
      const email = `${authId}@example.invalid`;
      const identity = {
        id: authId,
        email,
        email_confirmed_at: "2026-01-01T00:00:00.000Z",
        user_metadata: { full_name: "Synthetic student" },
        app_metadata: { provider: "email", providers: ["email"] },
        aud: "authenticated",
        created_at: "2026-01-01T00:00:00.000Z",
      } satisfies SupabaseUser;

      const first = await syncAcadyraAccount(identity);
      await prisma.user.update({ where: { id: first.id }, data: { name: "Student-edited name" } });
      const updatedIdentity = { ...identity, email: `updated-${email}` };
      const second = await syncAcadyraAccount(updatedIdentity);
      expect(second.id).toBe(first.id);
      expect(second.name).toBe("Student-edited name");
      expect(second.email).toBe(updatedIdentity.email);
      expect(await prisma.user.count({ where: { authId } })).toBe(1);
      await expect(syncAcadyraAccount({ ...updatedIdentity, id: randomUUID() })).rejects.toBeInstanceOf(AccountLinkConflictError);
      expect(await prisma.user.count({ where: { email: updatedIdentity.email } })).toBe(1);
      await expect(syncAcadyraAccount({ ...updatedIdentity, id: randomUUID(), email_confirmed_at: undefined })).rejects.toThrow("A verified Supabase identity is required.");
    } finally {
      await prisma.$disconnect();
    }
  }, 30000);
});
