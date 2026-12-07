const redirectOrigin = "https://acadyra.invalid";
const allowedExactPaths = new Set(["/app", "/onboarding/student"]);

export function safeLocalRedirect(
  value: unknown,
  fallback = "/app/attendance",
): string {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  ) {
    return fallback;
  }

  try {
    const rawPath = value.split(/[?#]/, 1)[0];
    let decodedPath = rawPath;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const nextPath = decodeURIComponent(decodedPath);
      if (nextPath === decodedPath) {
        break;
      }
      decodedPath = nextPath;
    }

    if (
      /%(?:2f|5c)/i.test(rawPath) ||
      /%[0-9a-f]{2}/i.test(decodedPath) ||
      decodedPath.includes("\\") ||
      decodedPath.startsWith("//") ||
      decodedPath.split("/").some((segment) => segment === "." || segment === "..")
    ) {
      return fallback;
    }

    const url = new URL(value, redirectOrigin);
    const decodedUrl = new URL(decodedPath, redirectOrigin);
    const isAllowedPath = (pathname: string) =>
      allowedExactPaths.has(pathname) || pathname.startsWith("/app/");

    if (
      url.origin !== redirectOrigin ||
      decodedUrl.origin !== redirectOrigin ||
      !isAllowedPath(url.pathname) ||
      !isAllowedPath(decodedUrl.pathname)
    ) {
      return fallback;
    }

    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}
