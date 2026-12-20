import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const approved = JSON.parse(readFileSync("docs/branding/asset-integrity.json", "utf8")) as Record<string, string>;

describe("approved brand artwork", () => {
  it("preserves all 17 approved Git blob identities", () => {
    expect(Object.keys(approved)).toHaveLength(17);
    for (const [path, sha] of Object.entries(approved)) {
      const bytes = readFileSync(path);
      const actual = createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex");
      expect(actual, path).toBe(sha);
    }
  });
});
