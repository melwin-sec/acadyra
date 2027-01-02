import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  config: vi.fn(), client: vi.fn(), user: vi.fn(), profile: vi.fn(),
  eq: vi.fn(), select: vi.fn(), from: vi.fn(), bucket: vi.fn(),
  upload: vi.fn(), download: vi.fn(), list: vi.fn(), remove: vi.fn(),
}));
vi.mock("next/server", () => ({ connection: async () => undefined }));
vi.mock("@/lib/foundation-preview/config", () => ({ previewConfig: mocks.config }));
vi.mock("@/lib/foundation-preview/server", () => ({ previewClient: mocks.client, verifiedPreviewUser: mocks.user }));
import { DELETE, GET, POST } from "./route";

const origin = "http://localhost:3000";
const uid = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
const key = uid + "/avatar.jpg";
function request(method: string, body?: Uint8Array<ArrayBuffer>, source = origin, query = "") {
  return new Request(origin + "/app/profile/avatar" + query, {
    method, body, headers: { host: "localhost:3000", origin: source, "content-type": "image/png" },
  });
}
async function fixture() {
  return new Uint8Array(await sharp({ create: { width: 4, height: 4, channels: 3, background: "#ffffff" } }).png().toBuffer());
}

describe("private avatar endpoint", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("ACADYRA_AVATARS_ENABLED", "");
    mocks.config.mockReturnValue({ mode: "local", origin });
    mocks.user.mockResolvedValue({ id: uid });
    const query = { select: mocks.select, eq: mocks.eq, maybeSingle: mocks.profile };
    mocks.from.mockReturnValue(query); mocks.select.mockReturnValue(query); mocks.eq.mockReturnValue(query);
    mocks.profile.mockResolvedValue({ data: { id: uid }, error: null });
    mocks.bucket.mockReturnValue({ upload: mocks.upload, download: mocks.download, list: mocks.list, remove: mocks.remove });
    mocks.client.mockResolvedValue({ from: mocks.from, storage: { from: mocks.bucket } });
    mocks.upload.mockResolvedValue({ error: null });
    mocks.remove.mockResolvedValue({ error: null });
    mocks.download.mockResolvedValue({ data: null, error: {} });
    mocks.list.mockResolvedValue({ data: [], error: null });
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("blocks disabled hosted environments, anonymous users and missing profiles", async () => {
    mocks.config.mockReturnValueOnce({ mode: "hosted", origin });
    expect((await GET(request("GET"))).status).toBe(404);
    mocks.user.mockResolvedValueOnce(null);
    expect((await GET(request("GET"))).status).toBe(401);
    mocks.profile.mockResolvedValueOnce({ data: null, error: null });
    expect((await POST(request("POST", await fixture()))).status).toBe(403);
    expect(mocks.bucket).not.toHaveBeenCalled();
  });
  it("rejects a stale editor identity without selecting a profile or object", async () => {
    for (const method of ["GET", "POST", "DELETE"] as const) {
      const headers = { host: "localhost:3000", origin, "X-Acadyra-Avatar-Owner": "other", "content-type": "image/png" };
      const req = new Request(origin + "/app/profile/avatar", { method, headers, body: method === "POST" ? await fixture() : undefined });
      const response = await ({ GET, POST, DELETE })[method](req);
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: "session_changed" });
    }
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.bucket).not.toHaveBeenCalled();
  });
  it("rejects cross-origin mutations before access to storage", async () => {
    expect((await POST(request("POST", await fixture(), "https://foreign.invalid"))).status).toBe(403);
    expect((await DELETE(request("DELETE", undefined, "https://foreign.invalid"))).status).toBe(403);
    expect(mocks.client).not.toHaveBeenCalled();
  });
  it("normalizes before storing at the verified user's fixed key", async () => {
    const result = await POST(request("POST", await fixture(), origin, "?user_id=other&path=foreign"));
    expect(result.status).toBe(204);
    expect(mocks.eq).toHaveBeenCalledWith("id", uid);
    expect(mocks.bucket).toHaveBeenCalledWith("student-avatars");
    expect(mocks.upload).toHaveBeenCalledWith(key, expect.any(Buffer), { upsert: true, contentType: "image/jpeg", cacheControl: "0" });
    expect((await sharp(mocks.upload.mock.calls[0][1]).metadata()).width).toBe(512);
    expect(result.headers.get("cache-control")).toContain("no-store");
  });
  it("rejects corrupt uploads without overwriting a photo", async () => {
    expect((await POST(request("POST", new Uint8Array([1,2,3])))).status).toBe(415);
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it("distinguishes missing images and storage failure; never serves raw stored bytes", async () => {
    expect((await GET(request("GET"))).status).toBe(404);
    mocks.list.mockResolvedValueOnce({ data: null, error: {} });
    expect((await GET(request("GET"))).status).toBe(503);
    const raw = await sharp(await fixture()).jpeg().withMetadata().toBuffer();
    mocks.download.mockResolvedValueOnce({ data: new Blob([new Uint8Array(raw)]), error: null });
    const result = await GET(request("GET", undefined, origin, "?user_id=other"));
    expect(mocks.download).toHaveBeenLastCalledWith(key, {}, { cache: "no-store" });
    expect(result.status).toBe(200);
    expect(result.headers.get("content-type")).toBe("image/jpeg");
    expect(result.headers.get("cache-control")).toContain("no-store");
    expect(result.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    expect((await sharp(Buffer.from(await result.arrayBuffer())).metadata()).exif).toBeUndefined();
    mocks.download.mockResolvedValueOnce({ data: new Blob(["bad"]), error: null });
    expect((await GET(request("GET"))).status).toBe(422);
  });
  it("serves the fixed private thumbnail without relaxing owner checks or changing the stored image", async () => {
    const query = "?size=shortcut&user_id=other";
    mocks.user.mockResolvedValueOnce(null);
    expect((await GET(request("GET", undefined, origin, query))).status).toBe(401);
    const stale = new Request(origin + "/app/profile/avatar" + query, { headers: { host: "localhost:3000", "X-Acadyra-Avatar-Owner": "other" } });
    expect((await GET(stale)).status).toBe(409);
    expect(mocks.download).not.toHaveBeenCalled();
    const raw = await sharp({ create: { width: 512, height: 512, channels: 3, background: "#8955cc" } }).jpeg().withMetadata().toBuffer();
    mocks.download.mockResolvedValue({ data: new Blob([new Uint8Array(raw)], { type: "image/jpeg" }), error: null });
    const small = await GET(request("GET", undefined, origin, query));
    expect(small.status).toBe(200);
    expect(small.headers.get("cache-control")).toContain("no-store");
    expect(small.headers.get("cross-origin-resource-policy")).toBe("same-origin");
    const bytes = Buffer.from(await small.arrayBuffer());
    expect(await sharp(bytes).metadata()).toMatchObject({ width: 112, height: 112, format: "jpeg" });
    expect((await sharp(bytes).metadata()).exif).toBeUndefined();
    const full = await GET(request("GET"));
    const fullBytes = Buffer.from(await full.arrayBuffer());
    expect(await sharp(fullBytes).metadata()).toMatchObject({ width: 512, height: 512 });
    expect(bytes.length).toBeLessThan(fullBytes.length);
    expect(mocks.download).toHaveBeenLastCalledWith(key, {}, { cache: "no-store" });
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("rejects overlapping owner requests and releases the lease on error", async () => {
    let settle!: (result: { data: null; error: object }) => void;
    mocks.download.mockImplementationOnce(() => new Promise(resolve => { settle = resolve; }));
    const first = GET(request("GET"));
    await vi.waitFor(() => expect(mocks.download).toHaveBeenCalledTimes(1));
    try {
      const blocked = await DELETE(request("DELETE"));
      expect(blocked.status).toBe(429);
      expect(blocked.headers.get("retry-after")).toBe("1");
      expect(blocked.headers.get("cache-control")).toContain("no-store");
      expect(mocks.remove).not.toHaveBeenCalled();
    } finally {
      settle({ data: null, error: {} });
      await first;
    }
    mocks.remove.mockRejectedValueOnce(new Error("provider unavailable"));
    expect((await DELETE(request("DELETE"))).status).toBe(503);
    expect((await DELETE(request("DELETE"))).status).toBe(204);
  });
  it("removes only the verified student's object and hides provider errors", async () => {
    expect((await DELETE(request("DELETE", undefined, origin, "?path=other"))).status).toBe(204);
    expect(mocks.remove).toHaveBeenCalledWith([key]);
    mocks.remove.mockResolvedValueOnce({ error: { message: "private provider details" } });
    const response = await DELETE(request("DELETE"));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
  });
});
