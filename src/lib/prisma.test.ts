import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ adapter: vi.fn(), client: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@prisma/adapter-pg", () => ({ PrismaPg: mocks.adapter }));
vi.mock("@prisma/client", () => ({ PrismaClient: mocks.client }));

describe("Prisma serverless connection pool", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("limits the pg pool to one connection per client", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgresql://test:test@127.0.0.1:5432/test");
    await import("./prisma");
    expect(mocks.adapter).toHaveBeenCalledWith({
      connectionString: "postgresql://test:test@127.0.0.1:5432/test",
      max: 1,
    });
  });
});
