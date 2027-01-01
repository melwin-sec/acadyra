import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
const action = readFileSync(new URL("./actions.ts", import.meta.url), "utf8");
const form = readFileSync(new URL("./personal-details-form.tsx", import.meta.url), "utf8");
describe("dedicated personal editor", () => {
  it("reads only verified student data and catalogue identity", () => {
    expect(page).toContain("verifiedPreviewUser(client)");
    expect(page).toContain('.eq("id", user.id)');
    expect(page).toContain('.eq("user_id", user.id)');
    expect(page).toContain("catalogue_metadata->>programme");
    expect(page).toContain('if (!user) redirect("/app")');
  });
  it("updates personal fields only with a verified owner and revalidates profile", () => {
    expect(action).toContain('form.get("expected_owner") !== user.id');
    expect(action).toContain("readPersonalDetails(form)");
    expect(action).toContain('.eq("id", user.id)');
    expect(action).toContain('redirect("/app/profile")');
    expect(action).not.toContain("default_attendance_target");
    expect(form).not.toMatch(/name="(degree|branch|semester|email|target)"/);
  });
  it("retains unsaved input on error and protects document navigation", () => {
    expect(form).toContain("useActionState");
    expect(form).toContain('data-account-dirty');
    expect(form).toContain('window.addEventListener("beforeunload"');
    expect(form).toContain("allowAccountNavigation()");
    expect(form).toContain("useLayoutEffect(() => () =>");
    expect(form).toContain("setCollege(p.college)");
    expect(form).toContain("data-account-saving");
    expect(form).toContain('role="alert"');
  });
});
