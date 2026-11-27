import type { CookieMethodsServer, CookieOptions } from "@supabase/ssr";

export type CookieWriteMode = "read-only" | "mutable";

type CookieStore = {
  getAll: CookieMethodsServer["getAll"];
  set(name: string, value: string, options?: CookieOptions): unknown;
};

type WritableCookieMethods = CookieMethodsServer & {
  setAll: NonNullable<CookieMethodsServer["setAll"]>;
};

export function createServerCookieMethods(
  cookieStore: CookieStore,
  mode: CookieWriteMode,
): WritableCookieMethods {
  return {
    getAll() {
      return cookieStore.getAll();
    },
    setAll(cookiesToSet) {
      if (mode !== "mutable") {
        return;
      }

      for (const { name, value, options } of cookiesToSet) {
        cookieStore.set(name, value, options);
      }
    },
  };
}
