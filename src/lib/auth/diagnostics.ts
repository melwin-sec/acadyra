/** Log only known error categories; provider messages can contain user data. */
const knownCodes = new Set([
  "signup_disabled", "email_provider_disabled", "provider_disabled",
  "over_email_send_rate_limit", "over_request_rate_limit", "email_address_not_authorized",
  "email_exists", "user_already_exists", "weak_password", "unexpected_failure",
  "bad_code_verifier", "pkce_code_verifier_not_found", "flow_state_expired", "flow_state_not_found", "otp_expired",
  "email_not_confirmed", "invalid_credentials", "P2002", "P2021", "P2022",
]);
const knownNames = new Set([
  "AuthApiError", "AuthRetryableFetchError", "AuthUnknownError",
  "AuthSessionMissingError", "AuthPKCEGrantCodeExchangeError", "AuthPKCECodeVerifierMissingError",
  "PrismaClientKnownRequestError", "PrismaClientInitializationError", "TypeError",
]);

export function authErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "string" && knownCodes.has(error.code) ? error.code : undefined;
}

export function logAuthFailure(operation: string, error: unknown): void {
  const name = error instanceof Error && knownNames.has(error.name) ? error.name : "unknown";
  const code = authErrorCode(error);
  const status = typeof error === "object" && error !== null && "status" in error &&
    typeof error.status === "number" && Number.isInteger(error.status) && error.status >= 400 && error.status <= 599
    ? error.status : undefined;
  console.warn(`Authentication ${operation} failed. name=${name} code=${code ?? "unknown"} status=${status ?? "unknown"}`);
}
