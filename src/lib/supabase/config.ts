export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are required",
    );
  }

  return { url, publishableKey };
}

export function getSiteOrigin() {
  const value = process.env.NEXT_PUBLIC_SITE_URL;

  if (!value) {
    throw new Error("NEXT_PUBLIC_SITE_URL is required");
  }

  const url = new URL(value);
  const isLocalhost =
    url.hostname === "localhost" || url.hostname === "127.0.0.1";

  if (
    (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalhost)) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be a trusted HTTP(S) origin");
  }

  return url.origin;
}
