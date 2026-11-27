import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicConfig } from "./config";
import {
  createServerCookieMethods,
  type CookieWriteMode,
} from "./cookies";

export async function createSupabaseServerClient(
  cookieWriteMode: CookieWriteMode = "read-only",
) {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabasePublicConfig();

  return createServerClient(url, publishableKey, {
    auth: { flowType: "pkce" },
    cookies: createServerCookieMethods(cookieStore, cookieWriteMode),
  });
}
