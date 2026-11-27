export type StudentProfileAccount = {
  id: string;
};

export type StudentProfileRecord = {
  id: string;
  userId: string;
};

export type StudentProfileStore = {
  findAccountByAuthId(authId: string): Promise<StudentProfileAccount | null>;
  upsertProfileByUserId(userId: string): Promise<StudentProfileRecord>;
};

export async function createStudentProfileForAuthIdentity(
  verifiedAuthId: string,
  store: StudentProfileStore,
): Promise<StudentProfileRecord> {
  const account = await store.findAccountByAuthId(verifiedAuthId);

  if (!account) {
    throw new Error("The authenticated ACADYRA account was not found.");
  }

  return store.upsertProfileByUserId(account.id);
}
