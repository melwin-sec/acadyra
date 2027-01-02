import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { AVATAR_BODY_TIMEOUT_MS, AVATAR_INPUT_MAX_BYTES, AVATAR_MAX_BYTES, AVATAR_SIDE, AVATAR_SHORTCUT_SIDE, avatarContentType, normalizeAvatar, readAvatarBody } from "./avatar-image";

describe("avatar image pipeline", () => {
  it("decodes, crops and strips metadata from uploaded images", async () => {
    const input = await sharp({ create: { width: 96, height: 48, channels: 3, background: "#8955cc" } })
      .jpeg().withMetadata({ orientation: 6 }).toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const output = await normalizeAvatar(input, "image/jpeg");
    const metadata = await sharp(output).metadata();
    expect(metadata).toMatchObject({ format: "jpeg", width: AVATAR_SIDE, height: AVATAR_SIDE });
    expect(metadata.exif).toBeUndefined();
    expect(metadata.icc).toBeUndefined();
    expect(output.length).toBeLessThanOrEqual(AVATAR_MAX_BYTES);
  });
  it("renders a smaller fixed shortcut from the same sanitized source", async () => {
    const pixels = Buffer.from(Array.from({ length: 512 * 512 * 3 }, (_, i) => ((i * 17) ^ (i >> 7)) & 255));
    const input = await sharp(pixels, { raw: { width: 512, height: 512, channels: 3 } }).jpeg().withMetadata().toBuffer();
    const full = await normalizeAvatar(input, "image/jpeg");
    const shortcut = await normalizeAvatar(input, "image/jpeg", "shortcut");
    const metadata = await sharp(shortcut).metadata();
    expect(metadata).toMatchObject({ format: "jpeg", width: AVATAR_SHORTCUT_SIDE, height: AVATAR_SHORTCUT_SIDE });
    expect(metadata.exif).toBeUndefined();
    expect(metadata.icc).toBeUndefined();
    expect(shortcut.length).toBeLessThan(full.length);
    expect((await sharp(full).metadata()).width).toBe(AVATAR_SIDE);
    await expect(normalizeAvatar(Buffer.from([255,216,255,0]), "image/jpeg", "shortcut")).rejects.toMatchObject({ status: 415 });
  });
  it("accepts decoded PNG and WebP and rejects spoofed or corrupt bytes", async () => {
    for (const format of ["png", "webp"] as const) {
      const input = await sharp({ create: { width: 4, height: 4, channels: 4, background: "#abcdef00" } }).toFormat(format).toBuffer();
      expect((await sharp(await normalizeAvatar(input, "image/" + format)).metadata()).format).toBe("jpeg");
      await expect(normalizeAvatar(input, "image/jpeg")).rejects.toMatchObject({ status: 415 });
    }
    await expect(normalizeAvatar(Buffer.from([255,216,255,0]), "image/jpeg")).rejects.toMatchObject({ status: 415 });
    expect(avatarContentType("image/svg+xml")).toBeNull();
    expect(avatarContentType("image/gif")).toBeNull();
  });
  it("rejects excessive decoded pixels and input bytes", async () => {
    const input = await sharp({ create: { width: 4000, height: 3100, channels: 3, background: "#000000" } }).png().toBuffer();
    await expect(normalizeAvatar(input, "image/png")).rejects.toMatchObject({ status: 415 });
    await expect(normalizeAvatar(Buffer.alloc(AVATAR_INPUT_MAX_BYTES + 1), "image/jpeg")).rejects.toMatchObject({ status: 413 });
  });
  it("cancels a stalled upload at the absolute body deadline", async () => {
    vi.useFakeTimers();
    try {
      const cancel = vi.fn();
      const body = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array([1])); }, cancel });
      const request = new Request("http://localhost:3000/app/profile/avatar", {
        method: "POST", body, duplex: "half",
      } as RequestInit & { duplex: "half" });
      const result = expect(readAvatarBody(request)).rejects.toMatchObject({ status: 408 });
      await vi.advanceTimersByTimeAsync(AVATAR_BODY_TIMEOUT_MS);
      await result;
      expect(cancel).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
  it("bounds streaming reads regardless of the declared length", async () => {
    const url = "http://localhost:3000/app/profile/avatar";
    await expect(readAvatarBody(new Request(url, { method: "POST", body: new Uint8Array(AVATAR_INPUT_MAX_BYTES + 1), headers: { "content-length": "1" } }))).rejects.toMatchObject({ status: 413 });
    await expect(readAvatarBody(new Request(url, { method: "POST", body: "a", headers: { "content-length": String(AVATAR_INPUT_MAX_BYTES + 1) } }))).rejects.toMatchObject({ status: 413 });
    await expect(readAvatarBody(new Request(url, { method: "POST" }))).rejects.toMatchObject({ status: 400 });
    expect(await readAvatarBody(new Request(url, { method: "POST", body: new Uint8Array([1,2,3]) }))).toEqual(Buffer.from([1,2,3]));
  });
});
