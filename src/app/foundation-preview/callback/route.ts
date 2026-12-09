import { NextResponse, type NextRequest } from "next/server";
import { previewConfig, previewPath } from "@/lib/foundation-preview/config";
import { readCallback } from "@/lib/foundation-preview/lifecycle";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";

export async function GET(request: NextRequest) {
  const config = previewConfig(process.env);
  if (!config) return new NextResponse(null,{status:404});
  const target = (suffix: string) => {
    const response = NextResponse.redirect(config.origin + previewPath + suffix,303);
    response.headers.set("Cache-Control","no-store");
    response.headers.set("Referrer-Policy","no-referrer");
    return response;
  };
  const parsed = readCallback(request.nextUrl.searchParams);
  if (!parsed) return target("?error=callback");
  const client = await previewClient(true);
  // PKCE binds the one-time code to the verifier cookie from this browser.
  // Do not switch an already signed-in user's account through a callback.
  if (await verifiedPreviewUser(client)) return target("?error=signout");
  const { error } = await client.auth.exchangeCodeForSession(parsed.code);
  if (error || !await verifiedPreviewUser(client)) return target("?error=callback");
  return target(parsed.intent === "recovery" ? "?mode=password" : "?notice=confirmed");
}
