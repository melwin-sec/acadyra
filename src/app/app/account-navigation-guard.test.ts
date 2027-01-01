import { describe, expect, it, vi } from "vitest";
import { allowAccountNavigation, visibleAccountChange } from "./account-navigation-guard";
function setup(dirty: boolean, saving: boolean, answer = true) {
  const confirm = vi.fn(() => answer), alert = vi.fn();
  const querySelectorAll = vi.fn((selector: string) => [
    { getClientRects: () => [] },
    { getClientRects: () => (selector.includes("saving") ? saving : dirty) ? [1] : [] },
  ]);
  vi.stubGlobal("document", { querySelectorAll });
  vi.stubGlobal("window", { confirm, alert });
  return { confirm, alert };
}
describe("account editor navigation", () => {
  it("ignores hidden changes", () => {
    const f = setup(false, false);
    try { expect(visibleAccountChange("[data-account-dirty]")).toBe(false); expect(allowAccountNavigation()).toBe(true); expect(f.confirm).not.toHaveBeenCalled(); } finally { vi.unstubAllGlobals(); }
  });
  it("respects the discard decision", () => {
    for (const answer of [true, false]) {
      const f = setup(true, false, answer);
      try { expect(allowAccountNavigation()).toBe(answer); expect(f.confirm).toHaveBeenCalledOnce(); } finally { vi.unstubAllGlobals(); }
    }
  });
  it("blocks navigation while an account mutation is pending", () => {
    const f = setup(true, true);
    try { expect(allowAccountNavigation()).toBe(false); expect(f.alert).toHaveBeenCalledOnce(); expect(f.confirm).not.toHaveBeenCalled(); } finally { vi.unstubAllGlobals(); }
  });
});
