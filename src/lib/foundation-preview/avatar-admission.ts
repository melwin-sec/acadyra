// Bounded process-local admission, not a distributed rate limiter.
// Never queue image jobs or retain a history of student IDs.
export function createAvatarAdmission(limit = 4) {
  const active = new Set<string>();
  return function acquire(owner: string): (() => void) | null {
    if (active.size >= limit || active.has(owner)) return null;
    active.add(owner);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      active.delete(owner);
    };
  };
}
export const acquireAvatarRequest = createAvatarAdmission();
