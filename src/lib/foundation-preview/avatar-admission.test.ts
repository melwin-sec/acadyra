import { describe, expect, it } from "vitest";
import { createAvatarAdmission } from "./avatar-admission";

describe("bounded avatar request admission", () => {
  it("rejects overlapping owner requests and excess work without queuing", () => {
    const acquire = createAvatarAdmission(2);
    const a = acquire("a");
    const b = acquire("b");
    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(acquire("a")).toBeNull();
    expect(acquire("c")).toBeNull();
    a?.();
    const c = acquire("c");
    expect(c).not.toBeNull();
    expect(acquire("a")).toBeNull();
    c?.();
    b?.();
    expect(acquire("a")).not.toBeNull();
  });
  it("does not release a newer lease when an earlier lease is called twice", () => {
    const acquire = createAvatarAdmission(1);
    const first = acquire("a");
    first?.();
    const second = acquire("a");
    first?.();
    expect(acquire("a")).toBeNull();
    expect(acquire("b")).toBeNull();
    second?.();
    expect(acquire("b")).not.toBeNull();
  });
});
