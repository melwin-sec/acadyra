# PSE-04F-02 — Account deletion authorization candidate

Status: disabled candidate; no hosted service or credentials have been provisioned.

## Application contract

The same-origin POST /app/settings/deletion/authorize bridge uses the verified cookie session. Send JSON with the X-Acadyra-Deletion-Owner consistency header (the current verified student's ID). The header is not a target selector. Requests are bounded to 20,000 bytes. No caller-provided Supabase token or deletion target is accepted.

* Start: {"action":"start"}. On success, the service returns a single-use raw UUID nonce, its SHA-256 lowercase hexadecimal digest as googleNonce, and the configured Google client ID.
* Reauthenticate with the configured Google client, request the essential auth_time claim, and send googleNonce as the OIDC nonce. A newly issued ID token or an account chooser alone is not proof of recent authentication.
* Authorize: {"action":"authorize","confirmation":"DELETE","nonce":"<raw nonce>","googleIdToken":"<signed ID token>"}. Use the same original browser session; do not switch the browser account.
* The authorizer checks Google signature, issuer, audience, authorized party, expiry, issue time, auth_time and nonce. A private SQL preflight checks the original session, linked provider subject, unconsumed challenge and exact intent time. It then exchanges the ID token with the raw nonce using a separate nonpersistent Supabase client. The fresh session must have the same user ID and a different verified session ID. The existing atomic SQL consumption creates the durable fence. HTTP 202 means authorization accepted, not deletion completed.

## Release gates

Google's security bundle for verified apps provides auth_time and amr. Confirm the configured client supports the claim and actual reauthentication, including account selection, cancellation, no claim, stale authentication, account mismatch, and replay. Do not downgrade to iat or remove nonce checks. Google token timestamps have second precision; if authentication predates the intent (including subsecond ambiguity), the request is rejected. No proof or fresh access/refresh tokens may be logged or persisted by the browser.

References: https://developers.google.com/identity/siwg/security-bundle and https://supabase.com/docs/guides/auth/social-sign-in/auth-google

The bridge, authorizer and worker retain their hard-coded disabled gates. No production release until the deletion UI, verified live provider proof in an isolated test environment, full worker/Storage concurrency rehearsal, worker scheduling/credentials, and hosted migration review are complete. Do not run destructive tests against the hosted student project.
