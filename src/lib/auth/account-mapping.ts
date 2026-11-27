export type VerifiedAuthIdentity = {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  user_metadata: Record<string, unknown>;
};

export type AcadyraAccount = {
  id: string;
  authId: string;
  email: string;
  name: string | null;
};

export type AccountMappingInput = {
  authId: string;
  email: string;
  name: string | null;
};

export type AccountMappingStore = {
  upsertByAuthId(input: AccountMappingInput): Promise<AcadyraAccount>;
};

export class AccountLinkConflictError extends Error {
  constructor() {
    super("This identity cannot be linked automatically.");
    this.name = "AccountLinkConflictError";
  }
}

export async function mapVerifiedAuthIdentity(
  authUser: VerifiedAuthIdentity,
  store: AccountMappingStore,
): Promise<AcadyraAccount> {
  const email = authUser.email?.trim().toLowerCase();

  if (!authUser.id || !email || !authUser.email_confirmed_at) {
    throw new Error("A verified Supabase identity is required.");
  }

  const nameValue = authUser.user_metadata.full_name;
  const name =
    typeof nameValue === "string" && nameValue.trim()
      ? nameValue.trim().slice(0, 80)
      : null;

  return store.upsertByAuthId({
    authId: authUser.id,
    email,
    name,
  });
}
