import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { createServerCookieMethods } from "@/lib/supabase/cookies";
import { previewConfig, previewPath } from "./config";

export async function previewClient(mutable = false) {
  const config = previewConfig(process.env);
  if (!config) notFound();
  const store = await cookies();
  return createServerClient(config.url, config.key, {
    auth: { flowType: "pkce" },
    cookieOptions: { name: "acadyra-foundation-preview", path: previewPath, httpOnly: true, sameSite: "lax", secure: false },
    cookies: createServerCookieMethods(store, mutable ? "mutable" : "read-only"),
  });
}
export async function verifiedPreviewUser(client: Awaited<ReturnType<typeof previewClient>>) {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user?.email_confirmed_at || data.user.is_anonymous) return null;
  return data.user;
}
