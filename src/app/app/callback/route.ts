import { connection, NextResponse, type NextRequest } from "next/server";
import { previewConfig, previewPath, hasPreviewSessionCookie } from "@/lib/foundation-preview/config";
import { authIntentEnabled, readCallback } from "@/lib/foundation-preview/lifecycle";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";

export async function GET(request: NextRequest) {
  // Evaluate runtime configuration and PKCE state only for an actual request.
  await connection();
  const config = previewConfig(process.env);
  if (!config || request.headers.get("host") !== new URL(config.origin).host) return new NextResponse(null,{status:404,headers:{"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
  const target = (suffix: string) => {
    const response = NextResponse.redirect(config.origin + previewPath + suffix,303);
    response.headers.set("Cache-Control","no-store");
    response.headers.set("Referrer-Policy","no-referrer");
    return response;
  };
  const parsed = readCallback(request.nextUrl.searchParams);
  if (!parsed) {
    const intents = request.nextUrl.searchParams.getAll("intent");
    return target(intents.length === 1 && intents[0] === "google" ? "?error=google" : "?error=callback");
  }
  if (!authIntentEnabled(parsed.intent, config, process.env)) return target(parsed.intent === "google" ? "?error=google" : "?error=google_only");
  // Don't call getUser before exchanging the code: an absent session may
  // cause the SDK to clear the pending PKCE verifier. Reject existing session
  // cookies without treating them as proof of identity.
  if (hasPreviewSessionCookie(request.cookies.getAll().map(c => c.name),config)) return target("?error=signout");
  const client = await previewClient(true);
  const { error } = await client.auth.exchangeCodeForSession(parsed.code);
  if (error) return target(parsed.intent === "google" ? "?error=google" : "?error=callback");
  const user = await verifiedPreviewUser(client);
  if (!user || (parsed.intent === "google" && !user.identities?.some(identity => identity.provider === "google"))) {
    await client.auth.signOut({ scope: "local" });
    return target(parsed.intent === "google" ? "?error=google" : "?error=callback");
  }
  return target(parsed.intent === "google" ? "?notice=google&setup=1" : parsed.intent === "recovery" ? "?mode=password" : "?notice=confirmed");
}
