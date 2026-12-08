"use client";

import { useActionState } from "react";
import { signUp, type AuthActionState } from "@/app/actions/auth";

const initialState: AuthActionState = {};

export function SignupForm() {
  const [state, action, pending] = useActionState(signUp, initialState);

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="signup-name" className="mb-1.5 block text-sm font-medium">
          Display name <span className="text-muted">(optional)</span>
        </label>
        <input
          id="signup-name"
          name="displayName"
          type="text"
          autoComplete="name"
          maxLength={80}
          className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-background px-3 text-sm"
        />
      </div>
      <div>
        <label htmlFor="signup-email" className="mb-1.5 block text-sm font-medium">
          Email
        </label>
        <input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={320}
          className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-background px-3 text-sm"
        />
      </div>
      <div>
        <label htmlFor="signup-password" className="mb-1.5 block text-sm font-medium">
          Password
        </label>
        <input
          id="signup-password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={1024}
          className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-background px-3 text-sm"
        />
        <p className="mt-1 text-xs text-muted">Use at least 12 characters.</p>
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-red-700">{state.error}</p>
      ) : null}
      {state.message ? (
        <p role="status" className="text-sm text-brand-navy">{state.message}</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full rounded-[var(--radius-button)] bg-brand-navy px-4 py-2 text-sm font-medium text-on-brand disabled:opacity-60"
      >
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
