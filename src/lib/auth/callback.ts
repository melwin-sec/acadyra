import { safeLocalRedirect } from "./redirect";

export type AuthCallbackParams = {
  code: string;
  nextPath: string;
};

export function validateAuthCallbackParams(
  code: unknown,
  next: unknown,
): AuthCallbackParams | null {
  if (
    typeof code !== "string" ||
    code.length === 0 ||
    code.length > 4096 ||
    /\s/.test(code)
  ) {
    return null;
  }

  return {
    code,
    nextPath: safeLocalRedirect(next, "/onboarding/student"),
  };
}
