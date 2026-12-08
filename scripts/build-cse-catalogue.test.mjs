import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

describe("checked-in CSE catalogue", () => {
  it("matches its source transcription and generator", () => {
    const script = fileURLToPath(new URL("./build-cse-catalogue.mjs", import.meta.url));
    const result = spawnSync(process.execPath, [script, "--check"], { encoding: "utf8" });
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });
});
